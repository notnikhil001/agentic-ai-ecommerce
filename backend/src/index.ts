import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { errorHandler } from './lib/errors';
import authRoutes from './routes/auth.routes';
import productRoutes from './routes/products.routes';
import inventoryRoutes from './routes/inventory.routes';
import salesRoutes from './routes/sales.routes';
import dashboardRoutes from './routes/dashboard.routes';
import excelRoutes from './routes/excel.routes';
import agentsRoutes from './routes/agents.routes';
import agentApiRoutes from './routes/agentApi.routes';
import promptsRoutes from './routes/prompts.routes';
import setupRoutes from './routes/setup.routes';

const app = express();
const PORT = Number(process.env.PORT) || 4000;

const allowedOrigins = (process.env.FRONTEND_URL || 'http://localhost:5173')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

app.use(helmet());
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin) || allowedOrigins.includes('*')) {
        callback(null, true);
      } else {
        callback(new Error(`CORS blocked for origin: ${origin}`));
      }
    },
    credentials: true,
  })
);
app.use(express.json({ limit: '5mb' }));

app.get('/api/health', (_req, res) => {
  res.json({
    success: true,
    service: 'veloce-ecommerce-backend',
    timestamp: new Date().toISOString(),
  });
});

// Human Admin Routes (JWT + RBAC)
app.use('/api/auth', authRoutes);
app.use('/api/products', productRoutes);
app.use('/api/inventory', inventoryRoutes);
app.use('/api/sales', salesRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/excel', excelRoutes);
app.use('/api/agents', agentsRoutes);
app.use('/api/prompts', promptsRoutes);
app.use('/api/setup', setupRoutes);

// External AI Agent JSON API Routes (Agent API Key + Permissions)
app.use('/api/agent', agentApiRoutes);

app.use((_req, res) => {
  res.status(404).json({ success: false, error: 'Route not found' });
});

app.use(errorHandler);

app.listen(PORT, () => {
  console.log(`Backend API server running on http://localhost:${PORT}`);
});
