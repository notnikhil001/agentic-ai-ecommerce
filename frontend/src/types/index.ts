export type Role = 'ADMIN' | 'INVENTORY_MANAGER' | 'ANALYST';

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
}

export interface Product {
  id: string;
  name: string;
  sku: string;
  brand: string;
  category: string;
  description?: string | null;
  price: number;
  costPrice: number;
  availableQuantity: number;
  reorderLevel: number;
  status: 'ACTIVE' | 'DRAFT' | 'ARCHIVED';
  imageUrl?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface InventoryMovement {
  id: string;
  productId: string;
  type: 'ADD' | 'REDUCE' | 'SET' | 'SALE' | 'IMPORT';
  quantityChange: number;
  previousQty: number;
  newQty: number;
  reason?: string | null;
  performedBy?: string | null;
  createdAt: string;
  product?: {
    id: string;
    name: string;
    sku: string;
    category?: string;
  };
}

export interface Sale {
  id: string;
  orderNumber: string;
  productId: string;
  quantitySold: number;
  unitPrice: number;
  revenue: number;
  orderDate: string;
  status: 'COMPLETED' | 'PENDING' | 'CANCELLED' | 'REFUNDED';
  customerName?: string | null;
  channel: string;
  product: {
    id: string;
    name: string;
    sku: string;
    category: string;
  };
}

export interface Agent {
  id: string;
  name: string;
  description?: string | null;
  keyPrefix: string;
  permissions: string[];
  isActive: boolean;
  lastUsedAt?: string | null;
  createdAt: string;
  createdBy?: {
    name: string;
    email: string;
  } | null;
}

export interface PromptChartConfig {
  type: 'bar' | 'line' | 'pie';
  title: string;
  xKey: string;
  yKey: string;
  data: Array<Record<string, string | number>>;
}

export interface PromptResponse {
  success: boolean;
  engine: 'llm' | 'deterministic';
  intent: string;
  message: string;
  requiresConfirmation?: boolean;
  downloadUrl?: string;
  summaryCards?: Array<{ label: string; value: string }>;
  chart?: PromptChartConfig;
  table?: {
    columns: string[];
    rows: Array<Record<string, string | number>>;
  };
  data?: unknown;
}
