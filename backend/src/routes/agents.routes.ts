import { Router, Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import { z } from 'zod';
import { Role } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { AppError } from '../lib/errors';
import {
  ALL_AGENT_PERMISSIONS,
  authenticateUser,
  hashAgentApiKey,
  requireRole,
} from '../middleware/auth';

const router = Router();

const createAgentSchema = z.object({
  name: z.string().min(2, 'Agent name must be at least 2 characters').max(100),
  description: z.string().max(300).optional(),
  permissions: z
    .array(z.enum(ALL_AGENT_PERMISSIONS))
    .min(1, 'Select at least one permission'),
});

const updateAgentSchema = z.object({
  name: z.string().min(2).max(100).optional(),
  description: z.string().max(300).optional(),
  permissions: z.array(z.enum(ALL_AGENT_PERMISSIONS)).min(1).optional(),
  isActive: z.boolean().optional(),
});

router.use(authenticateUser, requireRole(Role.ADMIN));

router.get('/', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const agents = await prisma.agent.findMany({
      select: {
        id: true,
        name: true,
        description: true,
        keyPrefix: true,
        permissions: true,
        isActive: true,
        lastUsedAt: true,
        createdAt: true,
        createdBy: { select: { name: true, email: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json({
      success: true,
      availablePermissions: ALL_AGENT_PERMISSIONS,
      data: agents,
    });
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const parsed = createAgentSchema.parse(req.body);
    const rawKey = `agk_${crypto.randomBytes(24).toString('hex')}`;
    const keyPrefix = rawKey.slice(0, 12);
    const keyHash = hashAgentApiKey(rawKey);

    const agent = await prisma.agent.create({
      data: {
        name: parsed.name.trim(),
        description: parsed.description?.trim() || null,
        keyPrefix,
        keyHash,
        permissions: parsed.permissions,
        isActive: true,
        createdById: req.user!.id,
      },
      select: {
        id: true,
        name: true,
        description: true,
        keyPrefix: true,
        permissions: true,
        isActive: true,
        createdAt: true,
      },
    });

    // Return plaintext API key ONCE upon creation
    res.status(201).json({
      success: true,
      message: 'Agent created. Copy the API key now — it will not be shown again.',
      apiKey: rawKey,
      data: agent,
    });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const agentId = String(req.params.id);
    const parsed = updateAgentSchema.parse(req.body);

    const existing = await prisma.agent.findUnique({ where: { id: agentId } });
    if (!existing) {
      throw new AppError('Agent not found', 404);
    }

    const updated = await prisma.agent.update({
      where: { id: existing.id },
      data: parsed,
      select: {
        id: true,
        name: true,
        description: true,
        keyPrefix: true,
        permissions: true,
        isActive: true,
        lastUsedAt: true,
        createdAt: true,
      },
    });

    res.json({ success: true, data: updated });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const agentId = String(req.params.id);
    const existing = await prisma.agent.findUnique({ where: { id: agentId } });
    if (!existing) {
      throw new AppError('Agent not found', 404);
    }

    await prisma.agent.delete({ where: { id: existing.id } });
    res.json({ success: true, message: `Agent "${existing.name}" deleted.` });
  } catch (err) {
    next(err);
  }
});

export default router;
