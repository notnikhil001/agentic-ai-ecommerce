import { Router, Request, Response, NextFunction } from 'express';
import multer from 'multer';
import { MovementType, ProductStatus, Role } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { AppError } from '../lib/errors';
import { authenticateUser, requireRole } from '../middleware/auth';
import { parseSpreadsheetBuffer, ParsedInventoryRow } from './excel.routes';

const router = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

function toSlug(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function escapeCsv(val: string | number): string {
  const s = String(val ?? '');
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

async function fetchBrandMetadata(brandUrl: string): Promise<{
  url: string;
  reachable: boolean;
  detectedTitle?: string;
  detectedDescription?: string;
  note: string;
}> {
  try {
    const parsedUrl = new URL(brandUrl);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);

    const res = await fetch(parsedUrl.toString(), {
      signal: controller.signal,
      headers: { 'User-Agent': 'VeloceBrandSetupBot/1.0' },
    });
    clearTimeout(timer);

    if (!res.ok) {
      return {
        url: brandUrl,
        reachable: false,
        note: `Site responded with HTTP ${res.status}. Proceeding with uploaded catalog data.`,
      };
    }

    const html = await res.text();
    const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);
    const descMatch =
      html.match(/<meta[^>]*name=["']description["'][^>]*content=["']([^"']+)["']/i) ||
      html.match(/<meta[^>]*content=["']([^"']+)["'][^>]*name=["']description["']/i);

    return {
      url: brandUrl,
      reachable: true,
      detectedTitle: titleMatch ? titleMatch[1].trim() : undefined,
      detectedDescription: descMatch ? descMatch[1].trim() : undefined,
      note: 'Public brand metadata retrieved successfully.',
    };
  } catch {
    return {
      url: brandUrl,
      reachable: false,
      note: 'Could not reach brand URL directly (network restricted or blocked). Proceeding with uploaded catalog.',
    };
  }
}

router.use(authenticateUser);

router.post(
  '/run',
  requireRole(Role.ADMIN),
  upload.single('file'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const brandUrl = (req.body.brandUrl as string | undefined)?.trim();
      const brandNameInput = (req.body.brandName as string | undefined)?.trim();
      const publishToShopify = req.body.publishToShopify === 'true' || req.body.publishToShopify === true;

      if (!brandUrl) {
        throw new AppError('brandUrl is required (e.g. https://www.examplebrand.com)', 400);
      }

      const brandMeta = await fetchBrandMetadata(brandUrl);
      const inferredBrand =
        brandNameInput ||
        brandMeta.detectedTitle?.split(/[|\-–]/)[0]?.trim() ||
        new URL(brandUrl).hostname.replace(/^www\./, '').split('.')[0];

      let normalizedProducts: ParsedInventoryRow[] = [];
      let importStats = { created: 0, updated: 0, errors: [] as unknown[] };

      if (req.file) {
        const parsed = await parseSpreadsheetBuffer(req.file.buffer, req.file.originalname);
        importStats.errors = parsed.errors;

        normalizedProducts = parsed.validRows.map((r) => ({
          ...r,
          brand: brandNameInput || r.brand || inferredBrand,
        }));

        const existingList = await prisma.product.findMany({
          where: { sku: { in: normalizedProducts.map((r) => r.sku) } },
        });
        const existingMap = new Map(existingList.map((p) => [p.sku, p]));

        await prisma.$transaction(
          async (tx) => {
            for (const row of normalizedProducts) {
              const existing = existingMap.get(row.sku);
              if (existing) {
                await tx.product.update({
                  where: { id: existing.id },
                  data: {
                    name: row.name,
                    brand: row.brand,
                    category: row.category,
                    description: row.description || existing.description,
                    price: row.price,
                    costPrice: row.costPrice,
                    availableQuantity: row.availableQuantity,
                    reorderLevel: row.reorderLevel,
                    status: row.status,
                  },
                });
                importStats.updated++;
              } else {
                const created = await tx.product.create({
                  data: {
                    name: row.name,
                    sku: row.sku,
                    brand: row.brand,
                    category: row.category,
                    description: row.description || null,
                    price: row.price,
                    costPrice: row.costPrice,
                    availableQuantity: row.availableQuantity,
                    reorderLevel: row.reorderLevel,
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
                    reason: `Brand setup workflow (${inferredBrand})`,
                    performedBy: req.user!.email,
                  },
                });
                importStats.created++;
              }
            }
          },
          { maxWait: 15000, timeout: 60000 }
        );
      } else {
        // Use existing catalog from DB if no file was uploaded
        const dbProducts = await prisma.product.findMany({ orderBy: { createdAt: 'desc' } });
        normalizedProducts = dbProducts.map((p, idx) => ({
          rowNumber: idx + 1,
          name: p.name,
          sku: p.sku,
          brand: p.brand,
          category: p.category,
          description: p.description || '',
          price: p.price,
          costPrice: p.costPrice,
          availableQuantity: p.availableQuantity,
          reorderLevel: p.reorderLevel,
          status: p.status,
        }));
      }

      // Generate Shopify-compatible CSV
      const csvHeaders = [
        'Handle',
        'Title',
        'Body (HTML)',
        'Vendor',
        'Type',
        'Tags',
        'Published',
        'Option1 Name',
        'Option1 Value',
        'Variant SKU',
        'Variant Inventory Qty',
        'Variant Price',
        'Cost per item',
        'Status',
      ];
      const csvLines = [csvHeaders.join(',')];
      for (const p of normalizedProducts) {
        csvLines.push(
          [
            escapeCsv(toSlug(`${p.name}-${p.sku}`)),
            escapeCsv(p.name),
            escapeCsv(p.description || `${p.name} by ${p.brand}`),
            escapeCsv(p.brand),
            escapeCsv(p.category),
            escapeCsv(`${p.category}, ${p.brand}`),
            p.status === 'ACTIVE' ? 'TRUE' : 'FALSE',
            'Title',
            'Default Title',
            escapeCsv(p.sku),
            p.availableQuantity,
            p.price,
            p.costPrice,
            p.status.toLowerCase(),
          ].join(',')
        );
      }
      const shopifyCsv = csvLines.join('\n');

      // Generate Shopify Admin API payloads
      const shopifyApiPayloads = normalizedProducts.map((p) => ({
        product: {
          title: p.name,
          body_html: p.description || `<p>${p.name}</p>`,
          vendor: p.brand,
          product_type: p.category,
          status: p.status === 'ACTIVE' ? 'active' : 'draft',
          variants: [
            {
              sku: p.sku,
              price: String(p.price),
              inventory_management: 'shopify',
              inventory_quantity: p.availableQuantity,
            },
          ],
        },
      }));

      // Optional real Shopify API publish if credentials are supplied in env
      const shopifyDomain = process.env.SHOPIFY_STORE_DOMAIN?.trim();
      const shopifyToken = process.env.SHOPIFY_ADMIN_ACCESS_TOKEN?.trim();
      const shopifyVersion = process.env.SHOPIFY_API_VERSION?.trim() || '2025-01';

      let shopifyPublishResult: {
        attempted: boolean;
        status: string;
        publishedCount: number;
        details: string;
      } = {
        attempted: false,
        status: 'export_only',
        publishedCount: 0,
        details:
          'Shopify credentials (SHOPIFY_STORE_DOMAIN / SHOPIFY_ADMIN_ACCESS_TOKEN) not configured. Generated Shopify-compatible CSV & API JSON export package.',
      };

      if (publishToShopify && shopifyDomain && shopifyToken) {
        let publishedCount = 0;
        const apiErrors: string[] = [];
        for (const payload of shopifyApiPayloads.slice(0, 20)) {
          try {
            const resp = await fetch(
              `https://${shopifyDomain}/admin/api/${shopifyVersion}/products.json`,
              {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  'X-Shopify-Access-Token': shopifyToken,
                },
                body: JSON.stringify(payload),
              }
            );
            if (resp.ok) {
              publishedCount++;
            } else {
              apiErrors.push(`HTTP ${resp.status} for SKU ${payload.product.variants[0].sku}`);
            }
          } catch (err) {
            apiErrors.push(err instanceof Error ? err.message : 'Network error');
          }
        }
        shopifyPublishResult = {
          attempted: true,
          status: apiErrors.length === 0 ? 'published' : 'partial_or_failed',
          publishedCount,
          details:
            apiErrors.length === 0
              ? `Published ${publishedCount} products to ${shopifyDomain}.`
              : `Published ${publishedCount}. Errors: ${apiErrors.join('; ')}`,
        };
      }

      const backendBase = process.env.BACKEND_URL || 'http://localhost:4000';
      const mcpBase = process.env.MCP_SERVER_URL || 'http://localhost:4100';

      res.json({
        success: true,
        summary: {
          brandName: inferredBrand,
          brandUrl,
          brandMetadata: brandMeta,
          catalogCount: normalizedProducts.length,
          importStats,
          shopifyPublishResult,
        },
        exports: {
          shopifyCsv,
          shopifyApiPayloads,
          agenticJsonConfig: {
            baseUrl: `${backendBase}/api/agent`,
            authHeader: 'x-api-key: <YOUR_AGENT_API_KEY>',
            endpoints: [
              'GET /products',
              'GET /products/sku/:sku',
              'POST /products',
              'GET /inventory',
              'GET /inventory/low-stock',
              'POST /inventory/adjust',
              'GET /sales/report',
              'GET /dashboard',
            ],
          },
          mcpConfig: {
            mcpServers: {
              'veloce-ecommerce': {
                url: `${mcpBase}/mcp`,
                headers: {
                  'x-api-key': '<YOUR_AGENT_API_KEY>',
                },
              },
            },
          },
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
