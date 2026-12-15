import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { MovementType, Role, SaleStatus } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { AppError } from '../lib/errors';
import { authenticateUser, requireRole } from '../middleware/auth';

const router = Router();

const createSaleSchema = z.object({
  productId: z.string().min(1),
  quantitySold: z.coerce.number().int().positive('Quantity sold must be at least 1'),
  customerName: z.string().max(120).optional(),
  channel: z.string().max(60).default('D2C Web'),
});

router.use(authenticateUser);

router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const days = Number(req.query.days) || 0;
    const status = req.query.status as SaleStatus | undefined;
    const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 50));

    const where: {
      orderDate?: { gte: Date };
      status?: SaleStatus;
    } = {};

    if (days > 0) {
      const since = new Date();
      since.setDate(since.getDate() - days);
      where.orderDate = { gte: since };
    }

    if (status && Object.values(SaleStatus).includes(status)) {
      where.status = status;
    }

    const sales = await prisma.sale.findMany({
      where,
      include: {
        product: {
          select: { id: true, name: true, sku: true, category: true },
        },
      },
      orderBy: { orderDate: 'desc' },
      take: limit,
    });

    res.json({ success: true, data: sales });
  } catch (err) {
    next(err);
  }
});

router.get('/report', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const days = Math.max(1, Number(req.query.days) || 30);
    const since = new Date();
    since.setDate(since.getDate() - days);

    const sales = await prisma.sale.findMany({
      where: {
        orderDate: { gte: since },
        status: SaleStatus.COMPLETED,
      },
      include: {
        product: {
          select: { id: true, name: true, sku: true, category: true, costPrice: true },
        },
      },
      orderBy: { orderDate: 'asc' },
    });

    const totalRevenue = sales.reduce((sum, s) => sum + s.revenue, 0);
    const totalUnits = sales.reduce((sum, s) => sum + s.quantitySold, 0);
    const totalOrders = sales.length;
    const estimatedProfit = sales.reduce(
      (sum, s) => sum + (s.revenue - s.product.costPrice * s.quantitySold),
      0
    );

    // Daily breakdown
    const dailyMap = new Map<string, { date: string; revenue: number; units: number; orders: number }>();
    // Category breakdown
    const categoryMap = new Map<string, { category: string; revenue: number; units: number }>();
    // Product breakdown
    const productMap = new Map<
      string,
      { productId: string; name: string; sku: string; category: string; revenue: number; units: number }
    >();

    for (const s of sales) {
      const dayKey = s.orderDate.toISOString().slice(0, 10);
      const dayEntry = dailyMap.get(dayKey) || { date: dayKey, revenue: 0, units: 0, orders: 0 };
      dayEntry.revenue += s.revenue;
      dayEntry.units += s.quantitySold;
      dayEntry.orders += 1;
      dailyMap.set(dayKey, dayEntry);

      const catKey = s.product.category;
      const catEntry = categoryMap.get(catKey) || { category: catKey, revenue: 0, units: 0 };
      catEntry.revenue += s.revenue;
      catEntry.units += s.quantitySold;
      categoryMap.set(catKey, catEntry);

      const prodEntry = productMap.get(s.productId) || {
        productId: s.productId,
        name: s.product.name,
        sku: s.product.sku,
        category: s.product.category,
        revenue: 0,
        units: 0,
      };
      prodEntry.revenue += s.revenue;
      prodEntry.units += s.quantitySold;
      productMap.set(s.productId, prodEntry);
    }

    const topProducts = Array.from(productMap.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 10);

    res.json({
      success: true,
      periodDays: days,
      summary: {
        totalRevenue,
        totalUnits,
        totalOrders,
        averageOrderValue: totalOrders > 0 ? Math.round(totalRevenue / totalOrders) : 0,
        estimatedProfit: Math.round(estimatedProfit),
      },
      dailyTrend: Array.from(dailyMap.values()),
      byCategory: Array.from(categoryMap.values()).sort((a, b) => b.revenue - a.revenue),
      topProducts,
    });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/',
  requireRole(Role.ADMIN, Role.INVENTORY_MANAGER),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = createSaleSchema.parse(req.body);
      const product = await prisma.product.findUnique({ where: { id: parsed.productId } });
      if (!product) {
        throw new AppError('Product not found', 404);
      }

      if (product.availableQuantity < parsed.quantitySold) {
        throw new AppError(
          `Insufficient stock for ${product.sku}. Available: ${product.availableQuantity}, requested: ${parsed.quantitySold}.`,
          400
        );
      }

      const sale = await prisma.$transaction(async (tx) => {
        const newQty = product.availableQuantity - parsed.quantitySold;
        await tx.product.update({
          where: { id: product.id },
          data: { availableQuantity: newQty },
        });

        await tx.inventoryMovement.create({
          data: {
            productId: product.id,
            type: MovementType.SALE,
            quantityChange: -parsed.quantitySold,
            previousQty: product.availableQuantity,
            newQty,
            reason: `Sale recorded (${parsed.channel})`,
            performedBy: req.user?.email || 'system',
          },
        });

        return tx.sale.create({
          data: {
            orderNumber: `ORD-${Date.now().toString().slice(-6)}-${Math.floor(100 + Math.random() * 900)}`,
            productId: product.id,
            quantitySold: parsed.quantitySold,
            unitPrice: product.price,
            revenue: product.price * parsed.quantitySold,
            status: SaleStatus.COMPLETED,
            customerName: parsed.customerName || 'Walk-in / Direct',
            channel: parsed.channel,
          },
          include: {
            product: { select: { name: true, sku: true, category: true } },
          },
        });
      });

      res.status(201).json({ success: true, data: sale });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
