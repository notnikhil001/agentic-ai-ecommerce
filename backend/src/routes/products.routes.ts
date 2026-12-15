import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { MovementType, Prisma, ProductStatus, Role } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { AppError } from '../lib/errors';
import { authenticateUser, requireRole } from '../middleware/auth';

const router = Router();

export const createProductSchema = z.object({
  name: z.string().min(2, 'Product name must be at least 2 characters').max(180),
  sku: z.string().min(2, 'SKU is required').max(60).transform((s) => s.trim().toUpperCase()),
  brand: z.string().min(1).max(100).default('Veloce Athletics'),
  category: z.string().min(1, 'Category is required').max(80),
  description: z.string().max(2000).optional().nullable(),
  price: z.coerce.number().positive('Price must be greater than 0'),
  costPrice: z.coerce.number().min(0, 'Cost price cannot be negative').default(0),
  availableQuantity: z.coerce.number().int().min(0, 'Quantity cannot be negative').default(0),
  reorderLevel: z.coerce.number().int().min(0).default(10),
  status: z.nativeEnum(ProductStatus).default(ProductStatus.ACTIVE),
  imageUrl: z.string().url().optional().nullable().or(z.literal('')),
});

export const updateProductSchema = createProductSchema.partial();

router.use(authenticateUser);

router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const search = (req.query.search as string | undefined)?.trim();
    const category = (req.query.category as string | undefined)?.trim();
    const status = (req.query.status as ProductStatus | undefined);
    const sortBy = (req.query.sortBy as string | undefined) || 'createdAt';
    const sortOrder = (req.query.sortOrder as string | undefined) === 'asc' ? 'asc' : 'desc';
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
    const skip = (page - 1) * limit;

    const where: Prisma.ProductWhereInput = {};
    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { sku: { contains: search, mode: 'insensitive' } },
        { brand: { contains: search, mode: 'insensitive' } },
        { category: { contains: search, mode: 'insensitive' } },
      ];
    }
    if (category && category !== 'ALL') {
      where.category = { equals: category, mode: 'insensitive' };
    }
    if (status && Object.values(ProductStatus).includes(status)) {
      where.status = status;
    }

    const allowedSortFields = ['name', 'sku', 'price', 'availableQuantity', 'category', 'createdAt', 'updatedAt'];
    const safeSortField = allowedSortFields.includes(sortBy) ? sortBy : 'createdAt';

    const [items, total, categoriesRaw] = await Promise.all([
      prisma.product.findMany({
        where,
        orderBy: { [safeSortField]: sortOrder },
        skip,
        take: limit,
      }),
      prisma.product.count({ where }),
      prisma.product.findMany({
        select: { category: true },
        distinct: ['category'],
        orderBy: { category: 'asc' },
      }),
    ]);

    res.json({
      success: true,
      data: items,
      categories: categoriesRaw.map((c) => c.category),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const productId = String(req.params.id);
    const product = await prisma.product.findUnique({
      where: { id: productId },
      include: {
        movements: {
          orderBy: { createdAt: 'desc' },
          take: 20,
        },
        sales: {
          orderBy: { orderDate: 'desc' },
          take: 20,
        },
      },
    });

    if (!product) {
      throw new AppError('Product not found', 404);
    }

    res.json({ success: true, data: product });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/',
  requireRole(Role.ADMIN, Role.INVENTORY_MANAGER),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = createProductSchema.parse(req.body);
      const existing = await prisma.product.findUnique({ where: { sku: parsed.sku } });
      if (existing) {
        throw new AppError(`Product with SKU "${parsed.sku}" already exists`, 409);
      }

      const product = await prisma.$transaction(async (tx) => {
        const created = await tx.product.create({
          data: {
            ...parsed,
            imageUrl: parsed.imageUrl || null,
          },
        });

        if (created.availableQuantity > 0) {
          await tx.inventoryMovement.create({
            data: {
              productId: created.id,
              type: MovementType.SET,
              quantityChange: created.availableQuantity,
              previousQty: 0,
              newQty: created.availableQuantity,
              reason: 'Initial stock on product creation',
              performedBy: req.user?.email || 'system',
            },
          });
        }

        return created;
      });

      res.status(201).json({ success: true, data: product });
    } catch (err) {
      next(err);
    }
  }
);

router.put(
  '/:id',
  requireRole(Role.ADMIN, Role.INVENTORY_MANAGER),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const productId = String(req.params.id);
      const parsed = updateProductSchema.parse(req.body);
      const existing = await prisma.product.findUnique({ where: { id: productId } });
      if (!existing) {
        throw new AppError('Product not found', 404);
      }

      if (parsed.sku && parsed.sku !== existing.sku) {
        const skuConflict = await prisma.product.findUnique({ where: { sku: parsed.sku } });
        if (skuConflict) {
          throw new AppError(`SKU "${parsed.sku}" is already used by another product`, 409);
        }
      }

      const updated = await prisma.$transaction(async (tx) => {
        const prod = await tx.product.update({
          where: { id: existing.id },
          data: {
            ...parsed,
            imageUrl: parsed.imageUrl === '' ? null : parsed.imageUrl,
          },
        });

        if (
          typeof parsed.availableQuantity === 'number' &&
          parsed.availableQuantity !== existing.availableQuantity
        ) {
          await tx.inventoryMovement.create({
            data: {
              productId: prod.id,
              type: MovementType.SET,
              quantityChange: parsed.availableQuantity - existing.availableQuantity,
              previousQty: existing.availableQuantity,
              newQty: parsed.availableQuantity,
              reason: 'Updated via product edit',
              performedBy: req.user?.email || 'system',
            },
          });
        }

        return prod;
      });

      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  }
);

router.delete(
  '/:id',
  requireRole(Role.ADMIN),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const productId = String(req.params.id);
      const existing = await prisma.product.findUnique({ where: { id: productId } });
      if (!existing) {
        throw new AppError('Product not found', 404);
      }

      await prisma.product.delete({ where: { id: existing.id } });
      res.json({
        success: true,
        message: `Product "${existing.name}" (${existing.sku}) deleted successfully.`,
      });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
