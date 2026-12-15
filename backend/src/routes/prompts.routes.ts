import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { MovementType, ProductStatus, Role, SaleStatus } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { AppError } from '../lib/errors';
import { authenticateUser } from '../middleware/auth';

const router = Router();

const executePromptSchema = z.object({
  prompt: z.string().min(2, 'Please enter a prompt').max(1000),
  confirmed: z.boolean().optional().default(false),
});

type ParsedIntent =
  | {
      intent: 'CREATE_PRODUCT';
      name: string;
      sku: string;
      price: number;
      category: string;
      quantity: number;
    }
  | { intent: 'UPDATE_PRICE'; sku: string; price: number }
  | { intent: 'DELETE_PRODUCT'; sku: string }
  | { intent: 'LIST_PRODUCTS'; category?: string }
  | { intent: 'ADJUST_STOCK'; sku: string; type: 'ADD' | 'REDUCE'; quantity: number }
  | { intent: 'LOW_STOCK'; threshold?: number }
  | { intent: 'OUT_OF_STOCK' }
  | { intent: 'EXPORT_EXCEL'; report: 'products' | 'low-stock' | 'inventory' | 'sales' }
  | { intent: 'DASHBOARD_SALES'; days: number }
  | { intent: 'DASHBOARD_MONTHLY_REVENUE' }
  | { intent: 'DASHBOARD_TOP_PRODUCTS'; limit: number }
  | { intent: 'DASHBOARD_CATEGORY_SALES' }
  | { intent: 'DASHBOARD_INVENTORY_BY_CATEGORY' }
  | { intent: 'UNKNOWN' };

function parseDeterministicIntent(rawPrompt: string): ParsedIntent {
  const prompt = rawPrompt.trim();
  const lower = prompt.toLowerCase();

  // 1. Delete product: "Delete product with SKU AM001"
  if (/\b(delete|remove)\b/.test(lower) && /\bsku\b/i.test(lower)) {
    const skuMatch = prompt.match(/sku\s+([a-zA-Z0-9_-]+)/i);
    if (skuMatch) {
      return { intent: 'DELETE_PRODUCT', sku: skuMatch[1].toUpperCase() };
    }
  }

  // 2. Create product: "Add a new product called Air Max with SKU AM001 and price 5999"
  if (/\b(add|create)\b/.test(lower) && /\bproduct\b/.test(lower)) {
    const nameMatch =
      prompt.match(/(?:called|named)\s+["']?([^"']+?)["']?(?:\s+with\s+sku|\s+sku|\s+price|$)/i) ||
      prompt.match(/product\s+["']([^"']+)["']/i);
    const skuMatch = prompt.match(/sku\s+([a-zA-Z0-9_-]+)/i);
    const priceMatch = prompt.match(/price\s+(?:of\s+)?(?:₹|rs\.?|inr|\$)?\s*(\d+(?:\.\d+)?)/i);
    const catMatch = prompt.match(/(?:category|in)\s+([a-zA-Z0-9_-]+)/i);
    const qtyMatch = prompt.match(/(?:qty|quantity|stock)\s+(?:of\s+)?(\d+)/i);

    if (nameMatch && skuMatch && priceMatch) {
      return {
        intent: 'CREATE_PRODUCT',
        name: nameMatch[1].trim(),
        sku: skuMatch[1].trim().toUpperCase(),
        price: Number(priceMatch[1]),
        category: catMatch ? catMatch[1].trim() : 'Footwear',
        quantity: qtyMatch ? Number(qtyMatch[1]) : 10,
      };
    }
  }

  // 3. Update price: "Update the price of product AM001 to 6499"
  if (/\b(update|change|set)\b/.test(lower) && /\bprice\b/.test(lower)) {
    const skuMatch =
      prompt.match(/(?:sku|product)\s+([a-zA-Z0-9_-]+)/i) ||
      prompt.match(/\b([A-Z]{2,}[A-Z0-9-]*\d+)\b/);
    const priceMatch = prompt.match(/(?:to|at|=)\s*(?:₹|rs\.?|inr|\$)?\s*(\d+(?:\.\d+)?)/i);
    if (skuMatch && priceMatch) {
      return {
        intent: 'UPDATE_PRICE',
        sku: skuMatch[1].trim().toUpperCase(),
        price: Number(priceMatch[1]),
      };
    }
  }

  // 4. Adjust stock: "Increase stock of SKU AM001 by 20 units" / "Reduce stock of SKU AM001 by 5 units"
  if (/\b(increase|add|restock|reduce|decrease|deduct|subtract)\b/.test(lower) && /\b(stock|inventory|units)\b/.test(lower)) {
    const isReduce = /\b(reduce|decrease|deduct|subtract)\b/.test(lower);
    const skuMatch =
      prompt.match(/(?:sku|of|for)\s+([a-zA-Z0-9_-]{3,})/i) ||
      prompt.match(/\b([A-Z]{2,}[A-Z0-9-]*\d+)\b/);
    const qtyMatch = prompt.match(/(?:by|with)\s+(\d+)/i) || prompt.match(/(\d+)\s+units/i);

    if (skuMatch && qtyMatch) {
      // Avoid matching words like "stock" or "of" if regex hit them
      const candidateSku = skuMatch[1].toUpperCase();
      if (candidateSku !== 'STOCK' && candidateSku !== 'SKU') {
        return {
          intent: 'ADJUST_STOCK',
          sku: candidateSku,
          type: isReduce ? 'REDUCE' : 'ADD',
          quantity: Number(qtyMatch[1]),
        };
      }
    }
  }

  // 5. Out of stock: "Which products are out of stock?"
  if (/\bout of stock\b/.test(lower) || /\bzero stock\b/.test(lower)) {
    return { intent: 'OUT_OF_STOCK' };
  }

  // 6. Low stock: "Show all products with stock below 10" / "Show low-stock products"
  if (/\blow[- ]stock\b/.test(lower) || /\blow inventory\b/.test(lower) || /\bstock below\b/.test(lower)) {
    const belowMatch = prompt.match(/(?:below|under|less than|<)\s+(\d+)/i);
    return {
      intent: 'LOW_STOCK',
      threshold: belowMatch ? Number(belowMatch[1]) : undefined,
    };
  }

  // 7. Excel export: "Export all products to Excel" / "Download the current low-stock report"
  if (/\b(export|download)\b/.test(lower)) {
    if (/low[- ]stock/.test(lower)) return { intent: 'EXPORT_EXCEL', report: 'low-stock' };
    if (/sales/.test(lower)) return { intent: 'EXPORT_EXCEL', report: 'sales' };
    if (/inventory/.test(lower)) return { intent: 'EXPORT_EXCEL', report: 'inventory' };
    return { intent: 'EXPORT_EXCEL', report: 'products' };
  }

  // 8. Top selling products: "Which are the top 5 selling products?" / "Show top 10 products by sales"
  if (/\btop\b/.test(lower) && /\b(selling|sales|products)\b/.test(lower)) {
    const limitMatch = prompt.match(/top\s+(\d+)/i);
    return { intent: 'DASHBOARD_TOP_PRODUCTS', limit: limitMatch ? Math.min(20, Number(limitMatch[1])) : 5 };
  }

  // 9. Compare sales across categories
  if (/\b(compare|by category|across.*categor)\b/.test(lower) && /\bsales\b/.test(lower)) {
    return { intent: 'DASHBOARD_CATEGORY_SALES' };
  }

  // 10. Inventory distribution by category
  if (/\binventory\b/.test(lower) && /\bcategory\b/.test(lower)) {
    return { intent: 'DASHBOARD_INVENTORY_BY_CATEGORY' };
  }

  // 11. Monthly revenue
  if (/\bmonthly revenue\b/.test(lower) || /\brevenue.*year\b/.test(lower)) {
    return { intent: 'DASHBOARD_MONTHLY_REVENUE' };
  }

  // 12. Sales dashboard for last N days
  if (/\bsales\b/.test(lower)) {
    const daysMatch = prompt.match(/last\s+(\d+)\s+days/i);
    return { intent: 'DASHBOARD_SALES', days: daysMatch ? Number(daysMatch[1]) : 30 };
  }

  // 13. Show products in category: "Show me all products in the footwear category"
  if (/\bproducts\b/.test(lower)) {
    const catMatch = prompt.match(/in\s+(?:the\s+)?([a-zA-Z0-9_-]+)\s+category/i);
    return { intent: 'LIST_PRODUCTS', category: catMatch ? catMatch[1].trim() : undefined };
  }

  return { intent: 'UNKNOWN' };
}

async function tryLlmIntent(prompt: string): Promise<{ parsed: ParsedIntent; usedLlm: boolean }> {
  const apiKey = process.env.LLM_API_KEY?.trim();
  if (!apiKey) {
    return { parsed: parseDeterministicIntent(prompt), usedLlm: false };
  }

  try {
    const baseUrl = (process.env.LLM_BASE_URL || 'https://api.openai.com/v1').replace(/\/$/, '');
    const model = process.env.LLM_MODEL || 'gpt-4o-mini';

    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0,
        response_format: { type: 'json_object' },
        messages: [
          {
            role: 'system',
            content:
              'Extract e-commerce admin intent as JSON. Supported intents: CREATE_PRODUCT(name,sku,price,category,quantity), UPDATE_PRICE(sku,price), DELETE_PRODUCT(sku), LIST_PRODUCTS(category?), ADJUST_STOCK(sku,type:ADD|REDUCE,quantity), LOW_STOCK(threshold?), OUT_OF_STOCK, EXPORT_EXCEL(report:products|low-stock|inventory|sales), DASHBOARD_SALES(days), DASHBOARD_MONTHLY_REVENUE, DASHBOARD_TOP_PRODUCTS(limit), DASHBOARD_CATEGORY_SALES, DASHBOARD_INVENTORY_BY_CATEGORY, UNKNOWN.',
          },
          { role: 'user', content: prompt },
        ],
      }),
    });

    if (!response.ok) {
      return { parsed: parseDeterministicIntent(prompt), usedLlm: false };
    }

    const json = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = json.choices?.[0]?.message?.content;
    if (!content) {
      return { parsed: parseDeterministicIntent(prompt), usedLlm: false };
    }

    const parsed = JSON.parse(content) as ParsedIntent;
    if (!parsed || !parsed.intent || parsed.intent === 'UNKNOWN') {
      return { parsed: parseDeterministicIntent(prompt), usedLlm: false };
    }

    return { parsed, usedLlm: true };
  } catch {
    return { parsed: parseDeterministicIntent(prompt), usedLlm: false };
  }
}

router.use(authenticateUser);

router.post('/execute', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { prompt, confirmed } = executePromptSchema.parse(req.body);
    const { parsed, usedLlm } = await tryLlmIntent(prompt);
    const engine = usedLlm ? 'llm' : 'deterministic';
    const role = req.user!.role;

    switch (parsed.intent) {
      case 'CREATE_PRODUCT': {
        if (role !== Role.ADMIN && role !== Role.INVENTORY_MANAGER) {
          throw new AppError('Permission denied: Only Admin or Inventory Manager can create products.', 403);
        }
        const existing = await prisma.product.findUnique({ where: { sku: parsed.sku } });
        if (existing) {
          throw new AppError(`Product with SKU ${parsed.sku} already exists.`, 409);
        }
        const created = await prisma.$transaction(async (tx) => {
          const prod = await tx.product.create({
            data: {
              name: parsed.name,
              sku: parsed.sku,
              category: parsed.category,
              price: parsed.price,
              availableQuantity: parsed.quantity,
              status: ProductStatus.ACTIVE,
            },
          });
          await tx.inventoryMovement.create({
            data: {
              productId: prod.id,
              type: MovementType.SET,
              quantityChange: prod.availableQuantity,
              previousQty: 0,
              newQty: prod.availableQuantity,
              reason: 'Created via Natural-Language Prompt',
              performedBy: req.user!.email,
            },
          });
          return prod;
        });

        res.json({
          success: true,
          engine,
          intent: parsed.intent,
          message: `Created product "${created.name}" with SKU ${created.sku}, price ₹${created.price}, and initial stock ${created.availableQuantity}.`,
          data: created,
          refreshTargets: ['products', 'inventory', 'dashboard'],
        });
        return;
      }

      case 'UPDATE_PRICE': {
        if (role !== Role.ADMIN && role !== Role.INVENTORY_MANAGER) {
          throw new AppError('Permission denied: Only Admin or Inventory Manager can update prices.', 403);
        }
        const product = await prisma.product.findUnique({ where: { sku: parsed.sku } });
        if (!product) {
          throw new AppError(`Product with SKU ${parsed.sku} not found.`, 404);
        }
        const updated = await prisma.product.update({
          where: { id: product.id },
          data: { price: parsed.price },
        });
        res.json({
          success: true,
          engine,
          intent: parsed.intent,
          message: `Updated price of ${updated.sku} (${updated.name}) from ₹${product.price} to ₹${updated.price}.`,
          data: updated,
          refreshTargets: ['products'],
        });
        return;
      }

      case 'DELETE_PRODUCT': {
        if (role !== Role.ADMIN) {
          throw new AppError('Permission denied: Only Admin can delete products.', 403);
        }
        const product = await prisma.product.findUnique({ where: { sku: parsed.sku } });
        if (!product) {
          throw new AppError(`Product with SKU ${parsed.sku} not found.`, 404);
        }
        if (!confirmed) {
          res.json({
            success: true,
            engine,
            intent: parsed.intent,
            requiresConfirmation: true,
            message: `Confirm deletion of "${product.name}" (SKU: ${product.sku}). This action cannot be undone.`,
            data: product,
          });
          return;
        }
        await prisma.product.delete({ where: { id: product.id } });
        res.json({
          success: true,
          engine,
          intent: parsed.intent,
          message: `Deleted product "${product.name}" (SKU: ${product.sku}).`,
          refreshTargets: ['products', 'inventory', 'dashboard'],
        });
        return;
      }

      case 'ADJUST_STOCK': {
        if (role !== Role.ADMIN && role !== Role.INVENTORY_MANAGER) {
          throw new AppError('Permission denied: Only Admin or Inventory Manager can adjust inventory.', 403);
        }
        const product = await prisma.product.findUnique({ where: { sku: parsed.sku } });
        if (!product) {
          throw new AppError(`Product with SKU ${parsed.sku} not found.`, 404);
        }
        const previousQty = product.availableQuantity;
        const newQty =
          parsed.type === 'ADD' ? previousQty + parsed.quantity : previousQty - parsed.quantity;

        if (newQty < 0) {
          throw new AppError(
            `Cannot reduce stock of ${product.sku} by ${parsed.quantity}. Current stock is ${previousQty} and negative stock is not allowed.`,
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
              reason: `Natural-language prompt: "${prompt}"`,
              performedBy: req.user!.email,
            },
          });
          return prod;
        });

        res.json({
          success: true,
          engine,
          intent: parsed.intent,
          message: `Successfully updated stock for SKU ${updated.sku}. Previous stock: ${previousQty}. New stock: ${newQty}.`,
          data: updated,
          refreshTargets: ['inventory', 'products', 'dashboard'],
        });
        return;
      }

      case 'LIST_PRODUCTS': {
        const products = await prisma.product.findMany({
          where: parsed.category
            ? { category: { equals: parsed.category, mode: 'insensitive' } }
            : undefined,
          orderBy: { name: 'asc' },
        });
        res.json({
          success: true,
          engine,
          intent: parsed.intent,
          message: parsed.category
            ? `Found ${products.length} product(s) in category "${parsed.category}".`
            : `Showing ${products.length} product(s) in catalog.`,
          table: {
            columns: ['SKU', 'Name', 'Category', 'Price', 'Stock'],
            rows: products.map((p) => ({
              SKU: p.sku,
              Name: p.name,
              Category: p.category,
              Price: `₹${p.price}`,
              Stock: p.availableQuantity,
            })),
          },
        });
        return;
      }

      case 'LOW_STOCK': {
        const all = await prisma.product.findMany({ orderBy: { availableQuantity: 'asc' } });
        const threshold = parsed.threshold;
        const low = all.filter((p) =>
          threshold !== undefined ? p.availableQuantity < threshold : p.availableQuantity <= p.reorderLevel
        );
        res.json({
          success: true,
          engine,
          intent: parsed.intent,
          message:
            threshold !== undefined
              ? `Found ${low.length} product(s) with stock below ${threshold}.`
              : `Found ${low.length} low-stock or out-of-stock product(s).`,
          chart: {
            type: 'bar',
            title: 'Low-Stock Products',
            xKey: 'sku',
            yKey: 'availableQuantity',
            data: low.map((p) => ({
              sku: p.sku,
              name: p.name,
              availableQuantity: p.availableQuantity,
              reorderLevel: p.reorderLevel,
            })),
          },
          table: {
            columns: ['SKU', 'Name', 'Category', 'Available', 'Reorder Level'],
            rows: low.map((p) => ({
              SKU: p.sku,
              Name: p.name,
              Category: p.category,
              Available: p.availableQuantity,
              'Reorder Level': p.reorderLevel,
            })),
          },
        });
        return;
      }

      case 'OUT_OF_STOCK': {
        const out = await prisma.product.findMany({
          where: { availableQuantity: 0 },
          orderBy: { name: 'asc' },
        });
        res.json({
          success: true,
          engine,
          intent: parsed.intent,
          message:
            out.length === 0
              ? 'All products currently have stock available.'
              : `Found ${out.length} out-of-stock product(s).`,
          table: {
            columns: ['SKU', 'Name', 'Category', 'Reorder Level'],
            rows: out.map((p) => ({
              SKU: p.sku,
              Name: p.name,
              Category: p.category,
              'Reorder Level': p.reorderLevel,
            })),
          },
        });
        return;
      }

      case 'EXPORT_EXCEL': {
        const urlMap = {
          products: '/api/excel/export/products',
          'low-stock': '/api/excel/export/inventory?filter=low-stock',
          inventory: '/api/excel/export/inventory',
          sales: '/api/excel/export/sales',
        };
        res.json({
          success: true,
          engine,
          intent: parsed.intent,
          message: `Your ${parsed.report} Excel report is ready to download.`,
          downloadUrl: urlMap[parsed.report],
        });
        return;
      }

      case 'DASHBOARD_SALES': {
        const since = new Date();
        since.setDate(since.getDate() - parsed.days);
        const sales = await prisma.sale.findMany({
          where: { orderDate: { gte: since }, status: SaleStatus.COMPLETED },
          include: { product: { select: { name: true, sku: true } } },
          orderBy: { orderDate: 'asc' },
        });

        const dailyMap = new Map<string, { date: string; revenue: number; units: number }>();
        for (const s of sales) {
          const day = s.orderDate.toISOString().slice(0, 10);
          const cur = dailyMap.get(day) || { date: day, revenue: 0, units: 0 };
          cur.revenue += s.revenue;
          cur.units += s.quantitySold;
          dailyMap.set(day, cur);
        }

        const totalRevenue = sales.reduce((sum, s) => sum + s.revenue, 0);
        const totalUnits = sales.reduce((sum, s) => sum + s.quantitySold, 0);

        res.json({
          success: true,
          engine,
          intent: parsed.intent,
          message: `Sales dashboard for the last ${parsed.days} days: ${sales.length} orders, ${totalUnits} units sold, ₹${totalRevenue.toLocaleString('en-IN')} revenue.`,
          summaryCards: [
            { label: `Revenue (${parsed.days}d)`, value: `₹${totalRevenue.toLocaleString('en-IN')}` },
            { label: 'Orders', value: String(sales.length) },
            { label: 'Units Sold', value: String(totalUnits) },
          ],
          chart: {
            type: 'line',
            title: `Daily Revenue (Last ${parsed.days} Days)`,
            xKey: 'date',
            yKey: 'revenue',
            data: Array.from(dailyMap.values()),
          },
        });
        return;
      }

      case 'DASHBOARD_MONTHLY_REVENUE': {
        const sales = await prisma.sale.findMany({
          where: { status: SaleStatus.COMPLETED },
          orderBy: { orderDate: 'asc' },
        });
        const monthMap = new Map<string, { month: string; revenue: number; orders: number }>();
        for (const s of sales) {
          const month = s.orderDate.toISOString().slice(0, 7);
          const cur = monthMap.get(month) || { month, revenue: 0, orders: 0 };
          cur.revenue += s.revenue;
          cur.orders += 1;
          monthMap.set(month, cur);
        }

        const data = Array.from(monthMap.values());
        res.json({
          success: true,
          engine,
          intent: parsed.intent,
          message: `Generated monthly revenue chart across ${data.length} month(s).`,
          chart: {
            type: 'bar',
            title: 'Monthly Revenue',
            xKey: 'month',
            yKey: 'revenue',
            data,
          },
        });
        return;
      }

      case 'DASHBOARD_TOP_PRODUCTS': {
        const sales = await prisma.sale.findMany({
          where: { status: SaleStatus.COMPLETED },
          include: { product: { select: { name: true, sku: true, category: true } } },
        });
        const prodMap = new Map<
          string,
          { sku: string; name: string; revenue: number; units: number }
        >();
        for (const s of sales) {
          const cur = prodMap.get(s.productId) || {
            sku: s.product.sku,
            name: s.product.name,
            revenue: 0,
            units: 0,
          };
          cur.revenue += s.revenue;
          cur.units += s.quantitySold;
          prodMap.set(s.productId, cur);
        }
        const top = Array.from(prodMap.values())
          .sort((a, b) => b.revenue - a.revenue)
          .slice(0, parsed.limit);

        res.json({
          success: true,
          engine,
          intent: parsed.intent,
          message: `Top ${top.length} selling products by revenue.`,
          chart: {
            type: 'bar',
            title: `Top ${top.length} Selling Products`,
            xKey: 'sku',
            yKey: 'revenue',
            data: top,
          },
          table: {
            columns: ['SKU', 'Product', 'Units Sold', 'Revenue'],
            rows: top.map((t) => ({
              SKU: t.sku,
              Product: t.name,
              'Units Sold': t.units,
              Revenue: `₹${t.revenue.toLocaleString('en-IN')}`,
            })),
          },
        });
        return;
      }

      case 'DASHBOARD_CATEGORY_SALES': {
        const sales = await prisma.sale.findMany({
          where: { status: SaleStatus.COMPLETED },
          include: { product: { select: { category: true } } },
        });
        const catMap = new Map<string, { category: string; revenue: number; units: number }>();
        for (const s of sales) {
          const cat = s.product.category;
          const cur = catMap.get(cat) || { category: cat, revenue: 0, units: 0 };
          cur.revenue += s.revenue;
          cur.units += s.quantitySold;
          catMap.set(cat, cur);
        }
        const data = Array.from(catMap.values()).sort((a, b) => b.revenue - a.revenue);
        res.json({
          success: true,
          engine,
          intent: parsed.intent,
          message: `Compared sales across ${data.length} product categories.`,
          chart: {
            type: 'pie',
            title: 'Sales by Category',
            xKey: 'category',
            yKey: 'revenue',
            data,
          },
        });
        return;
      }

      case 'DASHBOARD_INVENTORY_BY_CATEGORY': {
        const products = await prisma.product.findMany();
        const catMap = new Map<string, { category: string; units: number; value: number }>();
        for (const p of products) {
          const cur = catMap.get(p.category) || { category: p.category, units: 0, value: 0 };
          cur.units += p.availableQuantity;
          cur.value += p.availableQuantity * p.price;
          catMap.set(p.category, cur);
        }
        const data = Array.from(catMap.values());
        res.json({
          success: true,
          engine,
          intent: parsed.intent,
          message: `Inventory distribution across ${data.length} categories.`,
          chart: {
            type: 'pie',
            title: 'Inventory Units by Category',
            xKey: 'category',
            yKey: 'units',
            data,
          },
        });
        return;
      }

      default: {
        res.json({
          success: true,
          engine,
          intent: 'UNKNOWN',
          message:
            'I did not recognize that command. Try prompts like: "Increase stock of SKU VEL-FTW-001 by 10 units", "Show all products with stock below 10", "Create a sales dashboard for the last 7 days", or "Which are the top 5 selling products?".',
        });
      }
    }
  } catch (err) {
    next(err);
  }
});

export default router;
