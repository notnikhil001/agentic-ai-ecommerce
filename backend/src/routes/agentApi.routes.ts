import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { MovementType, Prisma, ProductStatus, SaleStatus } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { AppError } from '../lib/errors';
import { authenticateAgent, requireAgentPermission } from '../middleware/auth';
import { createProductSchema, updateProductSchema } from './products.routes';

const router = Router();

router.use(authenticateAgent);

// -----------------------------------------------------------------------------
// Product Endpoints (/api/agent/products)
// -----------------------------------------------------------------------------

router.get(
  '/products',
  requireAgentPermission('products:read'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const search = (req.query.search as string | undefined)?.trim();
      const category = (req.query.category as string | undefined)?.trim();
      const status = req.query.status as ProductStatus | undefined;
      const page = Math.max(1, Number(req.query.page) || 1);
      const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 25));
      const skip = (page - 1) * limit;

      const where: Prisma.ProductWhereInput = {};
      if (search) {
        where.OR = [
          { name: { contains: search, mode: 'insensitive' } },
          { sku: { contains: search, mode: 'insensitive' } },
          { category: { contains: search, mode: 'insensitive' } },
        ];
      }
      if (category) where.category = { equals: category, mode: 'insensitive' };
      if (status && Object.values(ProductStatus).includes(status)) where.status = status;

      const [items, total] = await Promise.all([
        prisma.product.findMany({ where, skip, take: limit, orderBy: { createdAt: 'desc' } }),
        prisma.product.count({ where }),
      ]);

      res.json({
        success: true,
        agent: req.agent!.name,
        data: items,
        pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
      });
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/products/sku/:sku',
  requireAgentPermission('products:read'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const sku = String(req.params.sku).trim().toUpperCase();
      const product = await prisma.product.findUnique({ where: { sku } });
      if (!product) throw new AppError(`Product with SKU "${sku}" not found`, 404);
      res.json({ success: true, data: product });
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/products/:id',
  requireAgentPermission('products:read'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const product = await prisma.product.findUnique({ where: { id: String(req.params.id) } });
      if (!product) throw new AppError('Product not found', 404);
      res.json({ success: true, data: product });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/products',
  requireAgentPermission('products:write'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = createProductSchema.parse(req.body);
      const existing = await prisma.product.findUnique({ where: { sku: parsed.sku } });
      if (existing) throw new AppError(`Product with SKU "${parsed.sku}" already exists`, 409);

      const created = await prisma.$transaction(async (tx) => {
        const product = await tx.product.create({
          data: { ...parsed, imageUrl: parsed.imageUrl || null },
        });
        if (product.availableQuantity > 0) {
          await tx.inventoryMovement.create({
            data: {
              productId: product.id,
              type: MovementType.SET,
              quantityChange: product.availableQuantity,
              previousQty: 0,
              newQty: product.availableQuantity,
              reason: 'Created via Agent API',
              performedBy: `agent:${req.agent!.name}`,
            },
          });
        }
        return product;
      });

      res.status(201).json({ success: true, data: created });
    } catch (err) {
      next(err);
    }
  }
);

router.put(
  '/products/:id',
  requireAgentPermission('products:write'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = updateProductSchema.parse(req.body);
      const existing = await prisma.product.findUnique({ where: { id: String(req.params.id) } });
      if (!existing) throw new AppError('Product not found', 404);

      const updated = await prisma.product.update({
        where: { id: existing.id },
        data: { ...parsed, imageUrl: parsed.imageUrl === '' ? null : parsed.imageUrl },
      });

      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  }
);

router.delete(
  '/products/:id',
  requireAgentPermission('products:write'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const existing = await prisma.product.findUnique({ where: { id: String(req.params.id) } });
      if (!existing) throw new AppError('Product not found', 404);

      await prisma.product.delete({ where: { id: existing.id } });
      res.json({ success: true, message: `Product ${existing.sku} deleted.` });
    } catch (err) {
      next(err);
    }
  }
);

// -----------------------------------------------------------------------------
// Inventory Endpoints (/api/agent/inventory)
// -----------------------------------------------------------------------------

router.get(
  '/inventory',
  requireAgentPermission('inventory:read'),
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const products = await prisma.product.findMany({
        select: {
          id: true,
          sku: true,
          name: true,
          category: true,
          price: true,
          availableQuantity: true,
          reorderLevel: true,
          status: true,
        },
        orderBy: { availableQuantity: 'asc' },
      });
      res.json({ success: true, count: products.length, data: products });
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/inventory/low-stock',
  requireAgentPermission('inventory:read'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const threshold = req.query.threshold ? Number(req.query.threshold) : undefined;
      const products = await prisma.product.findMany({ orderBy: { availableQuantity: 'asc' } });
      const lowStock = products.filter((p) =>
        threshold !== undefined ? p.availableQuantity <= threshold : p.availableQuantity <= p.reorderLevel
      );
      res.json({ success: true, count: lowStock.length, data: lowStock });
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/inventory/:productId',
  requireAgentPermission('inventory:read'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const product = await prisma.product.findUnique({
        where: { id: String(req.params.productId) },
        include: { movements: { orderBy: { createdAt: 'desc' }, take: 15 } },
      });
      if (!product) throw new AppError('Product not found', 404);
      res.json({ success: true, data: product });
    } catch (err) {
      next(err);
    }
  }
);

const agentAdjustSchema = z.object({
  productId: z.string().optional(),
  sku: z.string().optional(),
  type: z.enum(['ADD', 'REDUCE', 'SET']),
  quantity: z.coerce.number().int().min(0),
  reason: z.string().max(250).optional(),
});

router.post(
  '/inventory/adjust',
  requireAgentPermission('inventory:write'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = agentAdjustSchema.parse(req.body);
      if (!parsed.productId && !parsed.sku) {
        throw new AppError('Either productId or sku is required', 400);
      }

      const product = parsed.productId
        ? await prisma.product.findUnique({ where: { id: parsed.productId } })
        : await prisma.product.findUnique({ where: { sku: parsed.sku!.trim().toUpperCase() } });

      if (!product) throw new AppError('Product not found', 404);

      const previousQty = product.availableQuantity;
      const newQty =
        parsed.type === 'ADD'
          ? previousQty + parsed.quantity
          : parsed.type === 'REDUCE'
          ? previousQty - parsed.quantity
          : parsed.quantity;

      if (newQty < 0) {
        throw new AppError(
          `Negative stock not allowed. Available: ${previousQty}, requested reduction: ${parsed.quantity}.`,
          400
        );
      }

      const updated = await prisma.$transaction(async (tx) => {
        const prod = await tx.product.update({
          where: { id: product.id },
          data: { availableQuantity: newQty },
        });
        await tx.inventoryMovement.create({
          data: {
            productId: product.id,
            type: parsed.type as MovementType,
            quantityChange: newQty - previousQty,
            previousQty,
            newQty,
            reason: parsed.reason || 'Adjusted via Agent API',
            performedBy: `agent:${req.agent!.name}`,
          },
        });
        return prod;
      });

      res.json({
        success: true,
        message: `Stock updated for ${product.sku}: ${previousQty} -> ${newQty}`,
        data: updated,
      });
    } catch (err) {
      next(err);
    }
  }
);

// -----------------------------------------------------------------------------
// Sales & Dashboard Endpoints (/api/agent/sales, /api/agent/dashboard)
// -----------------------------------------------------------------------------

router.get(
  '/sales',
  requireAgentPermission('sales:read'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 30));
      const sales = await prisma.sale.findMany({
        include: { product: { select: { name: true, sku: true, category: true } } },
        orderBy: { orderDate: 'desc' },
        take: limit,
      });
      res.json({ success: true, count: sales.length, data: sales });
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/sales/report',
  requireAgentPermission('sales:read'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const days = Math.max(1, Number(req.query.days) || 30);
      const since = new Date();
      since.setDate(since.getDate() - days);

      const sales = await prisma.sale.findMany({
        where: { orderDate: { gte: since }, status: SaleStatus.COMPLETED },
        include: { product: { select: { category: true } } },
      });

      const totalRevenue = sales.reduce((sum, s) => sum + s.revenue, 0);
      const totalUnits = sales.reduce((sum, s) => sum + s.quantitySold, 0);

      res.json({
        success: true,
        periodDays: days,
        totalOrders: sales.length,
        totalUnits,
        totalRevenue,
      });
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/sales/top-products',
  requireAgentPermission('sales:read'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const limit = Math.min(20, Math.max(1, Number(req.query.limit) || 5));
      const sales = await prisma.sale.findMany({
        where: { status: SaleStatus.COMPLETED },
        include: { product: { select: { id: true, name: true, sku: true, category: true } } },
      });

      const map = new Map<
        string,
        { productId: string; name: string; sku: string; category: string; unitsSold: number; revenue: number }
      >();

      for (const s of sales) {
        const entry = map.get(s.productId) || {
          productId: s.productId,
          name: s.product.name,
          sku: s.product.sku,
          category: s.product.category,
          unitsSold: 0,
          revenue: 0,
        };
        entry.unitsSold += s.quantitySold;
        entry.revenue += s.revenue;
        map.set(s.productId, entry);
      }

      const top = Array.from(map.values())
        .sort((a, b) => b.revenue - a.revenue)
        .slice(0, limit);

      res.json({ success: true, data: top });
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/dashboard',
  requireAgentPermission('dashboard:read'),
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const [products, sales] = await Promise.all([
        prisma.product.findMany(),
        prisma.sale.findMany({ where: { status: SaleStatus.COMPLETED } }),
      ]);

      res.json({
        success: true,
        data: {
          totalProducts: products.length,
          totalUnits: products.reduce((s, p) => s + p.availableQuantity, 0),
          lowStockCount: products.filter((p) => p.availableQuantity > 0 && p.availableQuantity <= p.reorderLevel).length,
          outOfStockCount: products.filter((p) => p.availableQuantity === 0).length,
          totalOrders: sales.length,
          totalRevenue: sales.reduce((s, x) => s + x.revenue, 0),
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
