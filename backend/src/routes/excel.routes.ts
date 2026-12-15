import { Router, Request, Response, NextFunction } from 'express';
import multer from 'multer';
import ExcelJS from 'exceljs';
import { Readable } from 'stream';
import { MovementType, ProductStatus, Role } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { AppError } from '../lib/errors';
import { authenticateUser, requireRole } from '../middleware/auth';

const router = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB
});

export interface ParsedInventoryRow {
  rowNumber: number;
  name: string;
  sku: string;
  brand: string;
  category: string;
  description: string;
  price: number;
  costPrice: number;
  availableQuantity: number;
  reorderLevel: number;
  status: ProductStatus;
  action?: 'CREATE' | 'UPDATE';
}

export interface RowValidationError {
  rowNumber: number;
  sku?: string;
  errors: string[];
}

function normalizeHeader(header: string): string {
  return header.trim().toLowerCase().replace(/[\s_-]+/g, '');
}

function cellToString(val: ExcelJS.CellValue): string {
  if (val === null || val === undefined) return '';
  if (typeof val === 'object' && 'text' in val) return String(val.text ?? '').trim();
  if (typeof val === 'object' && 'result' in val) return String(val.result ?? '').trim();
  return String(val).trim();
}

export async function parseSpreadsheetBuffer(
  buffer: Buffer,
  filename: string
): Promise<{
  validRows: ParsedInventoryRow[];
  errors: RowValidationError[];
  totalRows: number;
}> {
  const lower = filename.toLowerCase();
  if (!lower.endsWith('.xlsx') && !lower.endsWith('.csv')) {
    throw new AppError('Unsupported file format. Please upload a .xlsx or .csv file.', 400);
  }

  if (buffer.length === 0) {
    throw new AppError('The uploaded file is empty.', 400);
  }

  const workbook = new ExcelJS.Workbook();
  if (lower.endsWith('.xlsx')) {
    await workbook.xlsx.load(buffer as unknown as ArrayBuffer);
  } else {
    const stream = Readable.from(buffer);
    await workbook.csv.read(stream);
  }

  const worksheet = workbook.worksheets[0];
  if (!worksheet || worksheet.rowCount < 2) {
    throw new AppError('The uploaded file has no data rows.', 400);
  }

  const headerRow = worksheet.getRow(1);
  const columnMap = new Map<string, number>();
  headerRow.eachCell((cell, colNumber) => {
    const key = normalizeHeader(cellToString(cell.value));
    if (key) columnMap.set(key, colNumber);
  });

  const getCol = (...aliases: string[]): number | undefined => {
    for (const alias of aliases) {
      const col = columnMap.get(normalizeHeader(alias));
      if (col) return col;
    }
    return undefined;
  };

  const colName = getCol('name', 'productname', 'title');
  const colSku = getCol('sku', 'productsku', 'code');
  const colCategory = getCol('category', 'productcategory');
  const colPrice = getCol('price', 'sellingprice', 'unitprice');
  const colQty = getCol('availablequantity', 'quantity', 'stock', 'qty');

  const missingCols: string[] = [];
  if (!colName) missingCols.push('name');
  if (!colSku) missingCols.push('sku');
  if (!colCategory) missingCols.push('category');
  if (!colPrice) missingCols.push('price');
  if (!colQty) missingCols.push('availableQuantity');

  if (missingCols.length > 0) {
    throw new AppError(
      `Missing required column(s): ${missingCols.join(', ')}. Expected columns: name, sku, category, price, availableQuantity (optional: brand, description, costPrice, reorderLevel, status).`,
      400
    );
  }

  const colBrand = getCol('brand');
  const colDescription = getCol('description', 'desc');
  const colCostPrice = getCol('costprice', 'cost');
  const colReorder = getCol('reorderlevel', 'reorder');
  const colStatus = getCol('status');

  const validRows: ParsedInventoryRow[] = [];
  const errors: RowValidationError[] = [];
  const seenSkus = new Set<string>();
  let totalRows = 0;

  for (let r = 2; r <= worksheet.rowCount; r++) {
    const row = worksheet.getRow(r);
    const name = cellToString(row.getCell(colName!).value);
    const sku = cellToString(row.getCell(colSku!).value).toUpperCase();
    const category = cellToString(row.getCell(colCategory!).value);
    const priceRaw = cellToString(row.getCell(colPrice!).value);
    const qtyRaw = cellToString(row.getCell(colQty!).value);

    // Skip completely blank trailing rows
    if (!name && !sku && !category && !priceRaw && !qtyRaw) {
      continue;
    }

    totalRows++;
    const rowErrors: string[] = [];

    if (!name || name.length < 2) rowErrors.push('Product name must be at least 2 characters.');
    if (!sku || sku.length < 2) rowErrors.push('SKU is required.');
    if (sku && seenSkus.has(sku)) rowErrors.push(`Duplicate SKU "${sku}" found inside the file.`);
    if (!category) rowErrors.push('Category is required.');

    const price = Number(priceRaw);
    if (Number.isNaN(price) || price <= 0) rowErrors.push('Price must be a valid number greater than 0.');

    const availableQuantity = Number(qtyRaw);
    if (
      Number.isNaN(availableQuantity) ||
      !Number.isInteger(availableQuantity) ||
      availableQuantity < 0
    ) {
      rowErrors.push('availableQuantity must be a non-negative whole number.');
    }

    const costPriceRaw = colCostPrice ? cellToString(row.getCell(colCostPrice).value) : '';
    const costPrice = costPriceRaw ? Number(costPriceRaw) : 0;
    if (costPriceRaw && (Number.isNaN(costPrice) || costPrice < 0)) {
      rowErrors.push('costPrice must be a non-negative number.');
    }

    const reorderRaw = colReorder ? cellToString(row.getCell(colReorder).value) : '';
    const reorderLevel = reorderRaw ? Number(reorderRaw) : 10;
    if (reorderRaw && (Number.isNaN(reorderLevel) || !Number.isInteger(reorderLevel) || reorderLevel < 0)) {
      rowErrors.push('reorderLevel must be a non-negative whole number.');
    }

    const statusRaw = (colStatus ? cellToString(row.getCell(colStatus).value) : 'ACTIVE').toUpperCase();
    const status = Object.values(ProductStatus).includes(statusRaw as ProductStatus)
      ? (statusRaw as ProductStatus)
      : ProductStatus.ACTIVE;

    if (sku) seenSkus.add(sku);

    if (rowErrors.length > 0) {
      errors.push({ rowNumber: r, sku: sku || undefined, errors: rowErrors });
    } else {
      validRows.push({
        rowNumber: r,
        name,
        sku,
        brand: (colBrand ? cellToString(row.getCell(colBrand).value) : '') || 'Veloce Athletics',
        category,
        description: colDescription ? cellToString(row.getCell(colDescription).value) : '',
        price,
        costPrice,
        availableQuantity,
        reorderLevel,
        status,
      });
    }
  }

  if (totalRows === 0) {
    throw new AppError('No non-empty data rows found in the uploaded file.', 400);
  }

  return { validRows, errors, totalRows };
}

router.use(authenticateUser);

router.post(
  '/preview',
  requireRole(Role.ADMIN, Role.INVENTORY_MANAGER),
  upload.single('file'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.file) {
        throw new AppError('Please attach an Excel (.xlsx) or CSV (.csv) file.', 400);
      }

      const parsed = await parseSpreadsheetBuffer(req.file.buffer, req.file.originalname);

      const skus = parsed.validRows.map((r) => r.sku);
      const existingProducts = await prisma.product.findMany({
        where: { sku: { in: skus } },
        select: { sku: true },
      });
      const existingSet = new Set(existingProducts.map((p) => p.sku));

      const enrichedValidRows = parsed.validRows.map((row) => ({
        ...row,
        action: existingSet.has(row.sku) ? ('UPDATE' as const) : ('CREATE' as const),
      }));

      res.json({
        success: true,
        filename: req.file.originalname,
        totalRows: parsed.totalRows,
        validCount: enrichedValidRows.length,
        errorCount: parsed.errors.length,
        validRows: enrichedValidRows,
        errors: parsed.errors,
      });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/import',
  requireRole(Role.ADMIN, Role.INVENTORY_MANAGER),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const rows = req.body.rows as ParsedInventoryRow[] | undefined;
      if (!Array.isArray(rows) || rows.length === 0) {
        throw new AppError('No validated rows provided for import.', 400);
      }

      const skus = rows.map((r) => String(r.sku).trim().toUpperCase());
      const existingList = await prisma.product.findMany({
        where: { sku: { in: skus } },
      });
      const existingMap = new Map(existingList.map((p) => [p.sku, p]));

      const result = await prisma.$transaction(
        async (tx) => {
          let createdCount = 0;
          let updatedCount = 0;

          for (const row of rows) {
            const sku = String(row.sku).trim().toUpperCase();
            const existing = existingMap.get(sku);

            if (existing) {
              const updated = await tx.product.update({
                where: { id: existing.id },
                data: {
                  name: row.name,
                  brand: row.brand || existing.brand,
                  category: row.category,
                  description: row.description || existing.description,
                  price: Number(row.price),
                  costPrice: Number(row.costPrice || 0),
                  availableQuantity: Number(row.availableQuantity),
                  reorderLevel: Number(row.reorderLevel ?? 10),
                  status: row.status || existing.status,
                },
              });

              if (existing.availableQuantity !== updated.availableQuantity) {
                await tx.inventoryMovement.create({
                  data: {
                    productId: updated.id,
                    type: MovementType.IMPORT,
                    quantityChange: updated.availableQuantity - existing.availableQuantity,
                    previousQty: existing.availableQuantity,
                    newQty: updated.availableQuantity,
                    reason: 'Excel/CSV bulk import update',
                    performedBy: req.user?.email || 'system',
                  },
                });
              }
              updatedCount++;
            } else {
              const created = await tx.product.create({
                data: {
                  name: row.name,
                  sku,
                  brand: row.brand || 'Veloce Athletics',
                  category: row.category,
                  description: row.description || null,
                  price: Number(row.price),
                  costPrice: Number(row.costPrice || 0),
                  availableQuantity: Number(row.availableQuantity),
                  reorderLevel: Number(row.reorderLevel ?? 10),
                  status: row.status || ProductStatus.ACTIVE,
                },
              });

              await tx.inventoryMovement.create({
                data: {
                  productId: created.id,
                  type: MovementType.IMPORT,
                  quantityChange: created.availableQuantity,
                  previousQty: 0,
                  newQty: created.availableQuantity,
                  reason: 'Excel/CSV bulk import create',
                  performedBy: req.user?.email || 'system',
                },
              });
              createdCount++;
            }
          }

          return { createdCount, updatedCount };
        },
        { maxWait: 15000, timeout: 60000 }
      );

      res.json({
        success: true,
        message: `Import complete: ${result.createdCount} created, ${result.updatedCount} updated.`,
        ...result,
      });
    } catch (err) {
      next(err);
    }
  }
);

router.get('/export/products', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const products = await prisma.product.findMany({ orderBy: { createdAt: 'desc' } });
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Products');

    sheet.columns = [
      { header: 'ID', key: 'id', width: 26 },
      { header: 'SKU', key: 'sku', width: 16 },
      { header: 'Name', key: 'name', width: 32 },
      { header: 'Brand', key: 'brand', width: 20 },
      { header: 'Category', key: 'category', width: 16 },
      { header: 'Price', key: 'price', width: 12 },
      { header: 'Cost Price', key: 'costPrice', width: 12 },
      { header: 'Available Quantity', key: 'availableQuantity', width: 18 },
      { header: 'Reorder Level', key: 'reorderLevel', width: 15 },
      { header: 'Status', key: 'status', width: 12 },
      { header: 'Description', key: 'description', width: 40 },
    ];

    sheet.getRow(1).font = { bold: true };
    products.forEach((p) => sheet.addRow(p));

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename="veloce-products-export.xlsx"');
    await workbook.xlsx.write(res);
    res.end();
  } catch (err) {
    next(err);
  }
});

router.get('/export/inventory', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const filter = req.query.filter as string | undefined;
    const products = await prisma.product.findMany({ orderBy: { availableQuantity: 'asc' } });

    const filtered =
      filter === 'low-stock'
        ? products.filter((p) => p.availableQuantity <= p.reorderLevel)
        : products;

    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Inventory Report');

    sheet.columns = [
      { header: 'SKU', key: 'sku', width: 16 },
      { header: 'Product Name', key: 'name', width: 32 },
      { header: 'Category', key: 'category', width: 16 },
      { header: 'Available Quantity', key: 'availableQuantity', width: 18 },
      { header: 'Reorder Level', key: 'reorderLevel', width: 15 },
      { header: 'Stock Status', key: 'stockStatus', width: 16 },
      { header: 'Unit Price', key: 'price', width: 12 },
      { header: 'Stock Value', key: 'stockValue', width: 14 },
    ];

    sheet.getRow(1).font = { bold: true };
    filtered.forEach((p) => {
      const stockStatus =
        p.availableQuantity === 0
          ? 'OUT_OF_STOCK'
          : p.availableQuantity <= p.reorderLevel
          ? 'LOW_STOCK'
          : 'IN_STOCK';
      sheet.addRow({
        sku: p.sku,
        name: p.name,
        category: p.category,
        availableQuantity: p.availableQuantity,
        reorderLevel: p.reorderLevel,
        stockStatus,
        price: p.price,
        stockValue: p.availableQuantity * p.price,
      });
    });

    const filename =
      filter === 'low-stock' ? 'veloce-low-stock-report.xlsx' : 'veloce-inventory-report.xlsx';
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    await workbook.xlsx.write(res);
    res.end();
  } catch (err) {
    next(err);
  }
});

router.get('/export/sales', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const sales = await prisma.sale.findMany({
      include: { product: { select: { name: true, sku: true, category: true } } },
      orderBy: { orderDate: 'desc' },
    });

    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Sales Report');

    sheet.columns = [
      { header: 'Order Number', key: 'orderNumber', width: 20 },
      { header: 'Order Date', key: 'orderDate', width: 22 },
      { header: 'SKU', key: 'sku', width: 16 },
      { header: 'Product Name', key: 'productName', width: 32 },
      { header: 'Category', key: 'category', width: 16 },
      { header: 'Quantity Sold', key: 'quantitySold', width: 15 },
      { header: 'Unit Price', key: 'unitPrice', width: 12 },
      { header: 'Revenue', key: 'revenue', width: 14 },
      { header: 'Channel', key: 'channel', width: 14 },
      { header: 'Status', key: 'status', width: 14 },
    ];

    sheet.getRow(1).font = { bold: true };
    sales.forEach((s) => {
      sheet.addRow({
        orderNumber: s.orderNumber,
        orderDate: s.orderDate.toISOString().slice(0, 10),
        sku: s.product.sku,
        productName: s.product.name,
        category: s.product.category,
        quantitySold: s.quantitySold,
        unitPrice: s.unitPrice,
        revenue: s.revenue,
        channel: s.channel,
        status: s.status,
      });
    });

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename="veloce-sales-report.xlsx"');
    await workbook.xlsx.write(res);
    res.end();
  } catch (err) {
    next(err);
  }
});

export default router;
