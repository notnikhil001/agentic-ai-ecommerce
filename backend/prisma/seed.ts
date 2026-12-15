import 'dotenv/config';
import { PrismaClient, Role, ProductStatus, MovementType, SaleStatus } from '@prisma/client';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';

const prisma = new PrismaClient();

function hashAgentKey(rawKey: string): string {
  const pepper = process.env.AGENT_API_SECRET || '';
  return crypto.createHash('sha256').update(`${rawKey}:${pepper}`).digest('hex');
}

async function main() {
  console.log('Seeding minimal Veloce Athletics demo database...');

  // 1. Seed Human Users (Admin, Inventory Manager, Analyst)
  const adminPasswordHash = await bcrypt.hash('Admin@123', 10);
  const managerPasswordHash = await bcrypt.hash('Manager@123', 10);
  const analystPasswordHash = await bcrypt.hash('Analyst@123', 10);

  const admin = await prisma.user.upsert({
    where: { email: 'admin@veloce.local' },
    update: {},
    create: {
      name: 'Aarav Sharma',
      email: 'admin@veloce.local',
      passwordHash: adminPasswordHash,
      role: Role.ADMIN,
    },
  });

  await prisma.user.upsert({
    where: { email: 'manager@veloce.local' },
    update: {},
    create: {
      name: 'Priya Nair',
      email: 'manager@veloce.local',
      passwordHash: managerPasswordHash,
      role: Role.INVENTORY_MANAGER,
    },
  });

  await prisma.user.upsert({
    where: { email: 'analyst@veloce.local' },
    update: {},
    create: {
      name: 'Rohan Mehta',
      email: 'analyst@veloce.local',
      passwordHash: analystPasswordHash,
      role: Role.ANALYST,
    },
  });

  // 2. Seed Demo Agent (Read-Only)
  const demoAgentRawKey = 'agk_demo_veloce_readonly_2026';
  const demoAgentHash = hashAgentKey(demoAgentRawKey);

  await prisma.agent.upsert({
    where: { keyHash: demoAgentHash },
    update: {},
    create: {
      name: 'Veloce Read-Only Demo Agent',
      description: 'Demo evaluation agent with read-only access.',
      keyPrefix: 'agk_demo',
      keyHash: demoAgentHash,
      permissions: ['products:read', 'inventory:read', 'sales:read', 'dashboard:read'],
      isActive: true,
      createdById: admin.id,
    },
  });

  // 3. Seed Ultra-Minimal 3-Product Catalog (In-Stock, Low-Stock, Out-of-Stock)
  const catalog = [
    {
      name: 'Veloce Stride Pro',
      sku: 'VEL-001',
      brand: 'Veloce Athletics',
      category: 'Footwear',
      description: 'Lightweight road running shoe.',
      price: 6499,
      costPrice: 2800,
      availableQuantity: 40,
      reorderLevel: 10,
      status: ProductStatus.ACTIVE,
    },
    {
      name: 'Veloce Knit Trainer',
      sku: 'VEL-002',
      brand: 'Veloce Athletics',
      category: 'Footwear',
      description: 'Breathable gym training sneaker.',
      price: 4999,
      costPrice: 2100,
      availableQuantity: 5, // Low stock
      reorderLevel: 10,
      status: ProductStatus.ACTIVE,
    },
    {
      name: 'Veloce Gym Duffel',
      sku: 'VEL-003',
      brand: 'Veloce Athletics',
      category: 'Accessories',
      description: '35L sports duffel bag.',
      price: 2499,
      costPrice: 920,
      availableQuantity: 0, // Out of stock
      reorderLevel: 10,
      status: ProductStatus.ACTIVE,
    },
  ];

  const createdProducts: Record<string, { id: string; price: number; sku: string }> = {};

  for (const item of catalog) {
    const existing = await prisma.product.findUnique({ where: { sku: item.sku } });
    if (!existing) {
      const product = await prisma.product.create({ data: item });
      createdProducts[item.sku] = { id: product.id, price: product.price, sku: product.sku };

      await prisma.inventoryMovement.create({
        data: {
          productId: product.id,
          type: MovementType.SET,
          quantityChange: product.availableQuantity,
          previousQty: 0,
          newQty: product.availableQuantity,
          reason: 'Initial demo seed',
          performedBy: 'system:seed',
        },
      });
    } else {
      createdProducts[item.sku] = { id: existing.id, price: existing.price, sku: existing.sku };
    }
  }

  // 4. Seed 3 Sample Sales Records (within last 7 days)
  const existingSalesCount = await prisma.sale.count();
  if (existingSalesCount === 0) {
    const now = new Date();
    const salesPlan = [
      { sku: 'VEL-001', qty: 3, daysAgo: 1, customer: 'Vikram Singh', channel: 'D2C Web' },
      { sku: 'VEL-002', qty: 2, daysAgo: 3, customer: 'Ananya Rao', channel: 'Mobile App' },
      { sku: 'VEL-003', qty: 2, daysAgo: 5, customer: 'Kabir Patel', channel: 'D2C Web' },
    ];

    for (let i = 0; i < salesPlan.length; i++) {
      const s = salesPlan[i];
      const prod = createdProducts[s.sku];
      if (!prod) continue;

      const orderDate = new Date(now);
      orderDate.setDate(orderDate.getDate() - s.daysAgo);

      await prisma.sale.create({
        data: {
          orderNumber: `ORD-2026-${String(1001 + i).padStart(4, '0')}`,
          productId: prod.id,
          quantitySold: s.qty,
          unitPrice: prod.price,
          revenue: prod.price * s.qty,
          orderDate,
          status: SaleStatus.COMPLETED,
          customerName: s.customer,
          channel: s.channel,
        },
      });
    }
  }

  console.log('Minimal seed completed (3 products, 3 sales, 3 users, 1 demo agent).');
}

main()
  .catch((e) => {
    console.error('Seed error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
