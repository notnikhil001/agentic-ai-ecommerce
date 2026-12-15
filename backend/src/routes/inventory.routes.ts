import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { MovementType, Role } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { AppError } from '../lib/errors';
import { authenticateUser, requireRole } from '../middleware/auth';

const router = Router();

const adjustStockSchema = z.object({
  productId: z.string().optional(),
  sku: z.string().optional(),
  type: z.enum(['ADD', 'REDUCE', 'SET']),
  quantity: z.coerce.number().int().min(0, 'Quantity must be 0 or greater'),
  reason: z.string().max(300).optional(),
});

router.use(authenticateUser);

router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const filter = (req.query.filter as string | undefined) || 'all';
    const search = (req.query.search as string | undefined)?.trim().toLowerCase();

    const products = await prisma.product.findMany({
      orderBy: { availableQuantity: 'asc' },
    });

    const filtered = products.filter((p) => {
      if (search) {
        const matches =
          p.name.toLowerCase().includes(search) ||
          p.sku.toLowerCase().includes(search) ||
          p.category.toLowerCase().includes(search);
        if (!matches) return false;
      }

      if (filter === 'low-stock') {
        return p.availableQuantity > 0 && p.availableQuantity <= p.reorderLevel;
      }
      if (filter === 'out-of-stock') {
        return p.availableQuantity === 0;
      }
      if (filter === 'alerts') {
        return p.availableQuantity <= p.reorderLevel;
      }
      if (filter === 'healthy') {
        return p.availableQuantity > p.reorderLevel;
      }
      return true;
    });

    const summary = {
      totalSkus: products.length,
      totalUnits: products.reduce((sum, p) => sum + p.availableQuantity, 0),
      inventoryValue: products.reduce((sum, p) => sum + p.availableQuantity * p.price, 0),
      lowStockCount: products.filter((p) => p.availableQuantity > 0 && p.availableQuantity <= p.reorderLevel).length,
      outOfStockCount: products.filter((p) => p.availableQuantity === 0).length,
    };

    res.json({
      success: true,
      summary,
      data: filtered,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/movements', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const productId = req.query.productId as string | undefined;
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 50));

    const movements = await prisma.inventoryMovement.findMany({
      where: productId ? { productId } : undefined,
      include: {
        product: {
          select: { id: true, name: true, sku: true, category: true },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });

    res.json({ success: true, data: movements });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/adjust',
  requireRole(Role.ADMIN, Role.INVENTORY_MANAGER),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = adjustStockSchema.parse(req.body);
      if (!parsed.productId && !parsed.sku) {
        throw new AppError('Either productId or sku is required', 400);
      }

      const product = parsed.productId
        ? await prisma.product.findUnique({ where: { id: parsed.productId } })
        : await prisma.product.findUnique({ where: { sku: parsed.sku!.trim().toUpperCase() } });

      if (!product) {
        throw new AppError('Product not found', 404);
      }

      const previousQty = product.availableQuantity;
      let newQty = previousQty;

      if (parsed.type === 'ADD') {
        if (parsed.quantity <= 0) throw new AppError('Quantity to add must be positive', 400);
        newQty = previousQty + parsed.quantity;
      } else if (parsed.type === 'REDUCE') {
        if (parsed.quantity <= 0) throw new AppError('Quantity to reduce must be positive', 400);
        newQty = previousQty - parsed.quantity;
      } else {
        newQty = parsed.quantity;
      }

      if (newQty < 0) {
        throw new AppError(
          `Negative stock is not allowed. Available stock for ${product.sku} is ${previousQty}, cannot reduce by ${parsed.quantity}.`,
          400
        );
      }

      const result = await prisma.$transaction(async (tx) => {
        const updatedProduct = await tx.product.update({
          where: { id: product.id },
          data: { availableQuantity: newQty },
        });

        const movement = await tx.inventoryMovement.create({
          data: {
            productId: product.id,
            type: parsed.type as MovementType,
            quantityChange: newQty - previousQty,
            previousQty,
            newQty,
            reason: parsed.reason || `Manual stock ${parsed.type.toLowerCase()}`,
            performedBy: req.user?.email || 'system',
          },
        });

        return { updatedProduct, movement };
      });

      res.json({
        success: true,
        message: `Updated stock for ${product.sku}. Previous stock: ${previousQty}. New stock: ${newQty}.`,
        data: result.updatedProduct,
        movement: result.movement,
      });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
