import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { Role } from '@prisma/client';
import { prisma } from '../lib/prisma';

export interface AuthenticatedUser {
  id: string;
  email: string;
  name: string;
  role: Role;
}

export interface AuthenticatedAgent {
  id: string;
  name: string;
  permissions: string[];
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
      agent?: AuthenticatedAgent;
    }
  }
}

export const ALL_AGENT_PERMISSIONS = [
  'products:read',
  'products:write',
  'inventory:read',
  'inventory:write',
  'sales:read',
  'dashboard:read',
] as const;

export function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 16) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('JWT_SECRET must be configured in production (min 16 chars)');
    }
    return 'dev-only-fallback-secret-change-in-env';
  }
  return secret;
}

export function hashAgentApiKey(rawKey: string): string {
  const pepper = process.env.AGENT_API_SECRET || '';
  return crypto.createHash('sha256').update(`${rawKey}:${pepper}`).digest('hex');
}

export async function authenticateUser(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({ success: false, error: 'Authentication required. Missing Bearer token.' });
      return;
    }

    const token = authHeader.slice(7).trim();
    const payload = jwt.verify(token, getJwtSecret()) as {
      sub: string;
      email: string;
      role: Role;
    };

    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      select: { id: true, email: true, name: true, role: true, isActive: true },
    });

    if (!user || !user.isActive) {
      res.status(401).json({ success: false, error: 'User account not found or deactivated.' });
      return;
    }

    req.user = {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
    };
    next();
  } catch {
    res.status(401).json({ success: false, error: 'Invalid or expired authentication token.' });
  }
}

export function requireRole(...allowedRoles: Role[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ success: false, error: 'Authentication required.' });
      return;
    }

    if (!allowedRoles.includes(req.user.role)) {
      res.status(403).json({
        success: false,
        error: `Access denied. Required role: ${allowedRoles.join(' or ')}. Your role: ${req.user.role}.`,
      });
      return;
    }

    next();
  };
}

export async function authenticateAgent(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const headerKey =
      (req.headers['x-api-key'] as string | undefined) ||
      (req.headers.authorization?.startsWith('Bearer ')
        ? req.headers.authorization.slice(7).trim()
        : undefined);

    if (!headerKey) {
      res.status(401).json({
        success: false,
        error: 'Agent API key required. Pass via x-api-key header or Authorization: Bearer <key>.',
      });
      return;
    }

    const keyHash = hashAgentApiKey(headerKey);
    const agent = await prisma.agent.findUnique({
      where: { keyHash },
    });

    if (!agent) {
      res.status(401).json({ success: false, error: 'Invalid agent API key.' });
      return;
    }

    if (!agent.isActive) {
      res.status(403).json({ success: false, error: 'Agent has been revoked or deactivated.' });
      return;
    }

    await prisma.agent.update({
      where: { id: agent.id },
      data: { lastUsedAt: new Date() },
    });

    req.agent = {
      id: agent.id,
      name: agent.name,
      permissions: agent.permissions,
    };
    next();
  } catch (err) {
    next(err);
  }
}

export function requireAgentPermission(...requiredPermissions: string[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.agent) {
      res.status(401).json({ success: false, error: 'Agent authentication required.' });
      return;
    }

    const missing = requiredPermissions.filter(
      (perm) => !req.agent!.permissions.includes(perm)
    );

    if (missing.length > 0) {
      res.status(403).json({
        success: false,
        error: `Agent "${req.agent.name}" lacks required permission(s): ${missing.join(', ')}`,
      });
      return;
    }

    next();
  };
}
