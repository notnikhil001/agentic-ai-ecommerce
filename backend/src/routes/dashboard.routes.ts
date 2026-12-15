import { Router, Request, Response, NextFunction } from 'express';
import { SaleStatus } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { authenticateUser } from '../middleware/auth';

const router = Router();

router.use(authenticateUser);

router.get('/', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const [products, recentSales, recentMovements, activeAgentsCount] = await Promise.all([
      prisma.product.findMany(),
      prisma.sale.findMany({
        where: { status: SaleStatus.COMPLETED },
        include: {
          product: { select: { name: true, sku: true, category: true } },
        },
        orderBy: { orderDate: 'desc' },
      }),
      prisma.inventoryMovement.findMany({
        include: {
          product: { select: { name: true, sku: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: 8,
      }),
      prisma.agent.count({ where: { isActive: true } }),
    ]);

    const totalProducts = products.length;
    const totalUnits = products.reduce((sum, p) => sum + p.availableQuantity, 0);
    const inventoryValue = products.reduce((sum, p) => sum + p.availableQuantity * p.price, 0);
    const lowStockProducts = products.filter(
      (p) => p.availableQuantity > 0 && p.availableQuantity <= p.reorderLevel
    );
    const outOfStockProducts = products.filter((p) => p.availableQuantity === 0);

    const salesLast30Days = recentSales.filter((s) => s.orderDate >= thirtyDaysAgo);
    const revenue30d = salesLast30Days.reduce((sum, s) => sum + s.revenue, 0);
    const totalRevenueAll = recentSales.reduce((sum, s) => sum + s.revenue, 0);

    // Category distribution for inventory & sales
    const categoryInventoryMap = new Map<string, { category: string; units: number; value: number }>();
    for (const p of products) {
      const entry = categoryInventoryMap.get(p.category) || {
        category: p.category,
        units: 0,
        value: 0,
      };
      entry.units += p.availableQuantity;
      entry.value += p.availableQuantity * p.price;
      categoryInventoryMap.set(p.category, entry);
    }

    // Monthly revenue trend
    const monthlyMap = new Map<string, { month: string; revenue: number; orders: number }>();
    for (const s of [...recentSales].reverse()) {
      const monthKey = s.orderDate.toISOString().slice(0, 7);
      const entry = monthlyMap.get(monthKey) || { month: monthKey, revenue: 0, orders: 0 };
      entry.revenue += s.revenue;
      entry.orders += 1;
      monthlyMap.set(monthKey, entry);
    }

    res.json({
      success: true,
      kpis: {
        totalProducts,
        totalUnits,
        inventoryValue,
        lowStockCount: lowStockProducts.length,
        outOfStockCount: outOfStockProducts.length,
        revenue30d,
        totalRevenueAll,
        orders30d: salesLast30Days.length,
        activeAgentsCount,
      },
      lowStockAlerts: [...outOfStockProducts, ...lowStockProducts].slice(0, 8),
      recentMovements,
      inventoryByCategory: Array.from(categoryInventoryMap.values()),
      monthlyRevenue: Array.from(monthlyMap.values()),
      recentOrders: recentSales.slice(0, 6),
    });
  } catch (err) {
    next(err);
  }
});

export default router;
