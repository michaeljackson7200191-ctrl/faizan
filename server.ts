import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import { WebSocket, WebSocketServer } from 'ws';
import {
  ALLOWED_IMAGE_PATHS,
  MENU_CATEGORIES,
  ORDER_STATUSES,
  type MenuCategory,
  type OrderStatus,
  type RealtimeEvent,
  type UserRole,
} from './src/shared/types.ts';
import {
  createAuthMiddleware,
  hashPassword,
  signAuthToken,
  verifyAuthToken,
  verifyPassword,
  type AuthenticatedRequest,
} from './server/auth.ts';
import {
  DEMO_EMAILS,
  OrderValidationError,
  createMenuItem,
  createStudentUser,
  deleteMenuItem,
  getCanteenStats,
  getMenuItemById,
  getUserById,
  getUserRowByEmail,
  listAllOrders,
  listMenuItems,
  listOrdersByUser,
  placeOrderTransaction,
  updateMenuItem,
  updateOrderStatus,
} from './server/db.ts';

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '100kb' }));

const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });

interface ClientMeta {
  userId: number | null;
  role: UserRole | 'guest';
}

const clients = new Map<WebSocket, ClientMeta>();

function sendWs(ws: WebSocket, event: RealtimeEvent): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(event));
  }
}

function broadcastEvent(
  event: RealtimeEvent,
  filter?: (meta: ClientMeta) => boolean
): void {
  for (const [ws, meta] of clients.entries()) {
    if (!filter || filter(meta)) {
      sendWs(ws, event);
    }
  }
}

wss.on('connection', (ws) => {
  clients.set(ws, { userId: null, role: 'guest' });
  sendWs(ws, { type: 'connected', role: 'guest' });

  ws.on('message', (raw) => {
    try {
      const msg = JSON.parse(String(raw)) as { type?: string; token?: string };
      if (msg.type === 'auth') {
        if (!msg.token) {
          clients.set(ws, { userId: null, role: 'guest' });
          sendWs(ws, { type: 'connected', role: 'guest' });
          return;
        }
        const payload = verifyAuthToken(msg.token);
        if (!payload) {
          clients.set(ws, { userId: null, role: 'guest' });
          return;
        }
        const user = getUserById(payload.sub);
        if (!user) {
          clients.set(ws, { userId: null, role: 'guest' });
          return;
        }
        clients.set(ws, { userId: user.id, role: user.role });
        sendWs(ws, { type: 'connected', role: user.role });
      }
    } catch {
      // Ignore malformed client frames
    }
  });

  ws.on('close', () => {
    clients.delete(ws);
  });

  ws.on('error', () => {
    clients.delete(ws);
  });
});

const { requireAuth, requireRole } = createAuthMiddleware(getUserById);

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function isValidCategory(value: unknown): value is MenuCategory {
  return typeof value === 'string' && (MENU_CATEGORIES as readonly string[]).includes(value);
}

function isValidOrderStatus(value: unknown): value is OrderStatus {
  return typeof value === 'string' && (ORDER_STATUSES as readonly string[]).includes(value);
}

function sanitizeImageUrl(value: unknown): string | null {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if ((ALLOWED_IMAGE_PATHS as readonly string[]).includes(trimmed)) {
    return trimmed;
  }
  return null;
}

function handleSqliteError(res: Response, err: unknown): void {
  const message = err instanceof Error ? err.message : 'Unexpected server error';
  if (message.includes('UNIQUE constraint failed')) {
    if (message.includes('Users.email')) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }
    if (message.includes('Menu.name')) {
      res.status(409).json({ error: 'A menu item with this name already exists.' });
      return;
    }
    res.status(409).json({ error: 'A record with the same unique value already exists.' });
    return;
  }
  res.status(500).json({ error: 'Unable to complete the request right now.' });
}

// --- Auth routes ---

app.post('/api/auth/demo', (req: Request, res: Response) => {
  const role: unknown = req.body?.role;
  if (role !== 'student' && role !== 'staff' && role !== 'admin') {
    res.status(400).json({ error: 'Invalid demo role selected.' });
    return;
  }
  const demoRole: UserRole = role;
  const email = DEMO_EMAILS[demoRole];
  const row = getUserRowByEmail(email);
  if (!row) {
    res.status(404).json({ error: 'Demo account is unavailable.' });
    return;
  }
  const user = getUserById(row.id);
  if (!user) {
    res.status(404).json({ error: 'Demo account is unavailable.' });
    return;
  }
  const token = signAuthToken(user.id, user.role);
  res.json({ token, user });
});

app.post('/api/auth/register', (req: Request, res: Response) => {
  const { name, email, password, rollNumber } = req.body ?? {};
  if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 80) {
    res.status(400).json({ error: 'Please enter your full name (2–80 characters).' });
    return;
  }
  if (typeof email !== 'string' || !isValidEmail(email.trim())) {
    res.status(400).json({ error: 'Please enter a valid campus email address.' });
    return;
  }
  if (typeof password !== 'string' || password.length < 6 || password.length > 100) {
    res.status(400).json({ error: 'Password must be at least 6 characters long.' });
    return;
  }
  const normalizedRoll =
    typeof rollNumber === 'string' && rollNumber.trim().length > 0
      ? rollNumber.trim().slice(0, 24)
      : null;

  try {
    const hash = hashPassword(password);
    const user = createStudentUser(name, email, hash, normalizedRoll);
    const token = signAuthToken(user.id, user.role);
    res.status(201).json({ token, user });
  } catch (err) {
    handleSqliteError(res, err);
  }
});

app.post('/api/auth/login', (req: Request, res: Response) => {
  const { email, password } = req.body ?? {};
  if (typeof email !== 'string' || typeof password !== 'string') {
    res.status(400).json({ error: 'Email and password are required.' });
    return;
  }
  const row = getUserRowByEmail(email);
  if (!row || !verifyPassword(password, row.password_hash)) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }
  const user = getUserById(row.id);
  if (!user) {
    res.status(401).json({ error: 'Account not found.' });
    return;
  }
  const token = signAuthToken(user.id, user.role);
  res.json({ token, user });
});

app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  res.json({ user: req.authUser });
});

// --- Menu routes ---

app.get('/api/menu', (_req: Request, res: Response) => {
  res.json({ items: listMenuItems() });
});

app.post('/api/menu', requireRole('admin'), (req: AuthenticatedRequest, res: Response) => {
  const { name, category, description, price, isVeg, isAvailable, prepTimeMin, imageUrl } = req.body ?? {};
  if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 70) {
    res.status(400).json({ error: 'Dish name must be between 2 and 70 characters.' });
    return;
  }
  if (!isValidCategory(category)) {
    res.status(400).json({ error: 'Please select a valid menu category.' });
    return;
  }
  if (typeof description !== 'string' || description.trim().length < 4 || description.trim().length > 220) {
    res.status(400).json({ error: 'Description must be between 4 and 220 characters.' });
    return;
  }
  const parsedPrice = Number(price);
  if (!Number.isFinite(parsedPrice) || parsedPrice <= 0 || parsedPrice > 5000) {
    res.status(400).json({ error: 'Price must be a positive amount in ₹ (up to ₹5000).' });
    return;
  }
  const parsedPrep = prepTimeMin === undefined ? 10 : Number(prepTimeMin);
  if (!Number.isInteger(parsedPrep) || parsedPrep < 1 || parsedPrep > 120) {
    res.status(400).json({ error: 'Prep time must be between 1 and 120 minutes.' });
    return;
  }

  try {
    const item = createMenuItem({
      name,
      category,
      description,
      price: Math.round(parsedPrice * 100) / 100,
      isVeg: isVeg !== false,
      isAvailable: isAvailable !== false,
      prepTimeMin: parsedPrep,
      imageUrl: sanitizeImageUrl(imageUrl),
    });
    broadcastEvent({ type: 'menu:created', item });
    res.status(201).json({ item });
  } catch (err) {
    handleSqliteError(res, err);
  }
});

app.patch('/api/menu/:id', requireRole('admin'), (req: AuthenticatedRequest, res: Response) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) {
    res.status(400).json({ error: 'Invalid menu item ID.' });
    return;
  }
  const existing = getMenuItemById(id);
  if (!existing) {
    res.status(404).json({ error: 'Menu item not found.' });
    return;
  }

  const updates: Parameters<typeof updateMenuItem>[1] = {};
  const body = req.body ?? {};

  if (body.name !== undefined) {
    if (typeof body.name !== 'string' || body.name.trim().length < 2 || body.name.trim().length > 70) {
      res.status(400).json({ error: 'Dish name must be between 2 and 70 characters.' });
      return;
    }
    updates.name = body.name;
  }
  if (body.category !== undefined) {
    if (!isValidCategory(body.category)) {
      res.status(400).json({ error: 'Invalid menu category.' });
      return;
    }
    updates.category = body.category;
  }
  if (body.description !== undefined) {
    if (typeof body.description !== 'string' || body.description.trim().length < 4 || body.description.trim().length > 220) {
      res.status(400).json({ error: 'Description must be between 4 and 220 characters.' });
      return;
    }
    updates.description = body.description;
  }
  if (body.price !== undefined) {
    const parsedPrice = Number(body.price);
    if (!Number.isFinite(parsedPrice) || parsedPrice <= 0 || parsedPrice > 5000) {
      res.status(400).json({ error: 'Price must be a positive amount in ₹ (up to ₹5000).' });
      return;
    }
    updates.price = Math.round(parsedPrice * 100) / 100;
  }
  if (body.isVeg !== undefined) {
    updates.isVeg = Boolean(body.isVeg);
  }
  if (body.isAvailable !== undefined) {
    updates.isAvailable = Boolean(body.isAvailable);
  }
  if (body.prepTimeMin !== undefined) {
    const parsedPrep = Number(body.prepTimeMin);
    if (!Number.isInteger(parsedPrep) || parsedPrep < 1 || parsedPrep > 120) {
      res.status(400).json({ error: 'Prep time must be between 1 and 120 minutes.' });
      return;
    }
    updates.prepTimeMin = parsedPrep;
  }
  if (body.imageUrl !== undefined) {
    updates.imageUrl = sanitizeImageUrl(body.imageUrl);
  }

  try {
    const updated = updateMenuItem(id, updates);
    if (!updated) {
      res.status(404).json({ error: 'Menu item not found.' });
      return;
    }
    broadcastEvent({ type: 'menu:updated', item: updated });
    res.json({ item: updated });
  } catch (err) {
    handleSqliteError(res, err);
  }
});

app.delete('/api/menu/:id', requireRole('admin'), (req: AuthenticatedRequest, res: Response) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) {
    res.status(400).json({ error: 'Invalid menu item ID.' });
    return;
  }
  const deleted = deleteMenuItem(id);
  if (!deleted) {
    res.status(404).json({ error: 'Menu item not found.' });
    return;
  }
  broadcastEvent({ type: 'menu:deleted', id });
  res.json({ deleted: true, id });
});

// --- Orders routes ---

app.get('/api/orders/mine', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const orders = listOrdersByUser(req.authUser!.id);
  res.json({ orders });
});

app.get('/api/orders', requireRole('staff', 'admin'), (_req: AuthenticatedRequest, res: Response) => {
  res.json({ orders: listAllOrders() });
});

app.post('/api/orders', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const { items, notes } = req.body ?? {};
  if (!Array.isArray(items) || items.length === 0 || items.length > 30) {
    res.status(400).json({ error: 'Please add at least one item to your cart.' });
    return;
  }
  const validatedItems: Array<{ menuId: number; quantity: number }> = [];
  for (const raw of items) {
    const menuId = Number(raw?.menuId);
    const quantity = Number(raw?.quantity);
    if (!Number.isInteger(menuId) || menuId < 1 || !Number.isInteger(quantity) || quantity < 1) {
      res.status(400).json({ error: 'Invalid cart item supplied.' });
      return;
    }
    validatedItems.push({ menuId, quantity });
  }
  const cleanNotes = typeof notes === 'string' ? notes.trim().slice(0, 200) : '';

  try {
    const order = placeOrderTransaction(req.authUser!.id, validatedItems, cleanNotes);
    broadcastEvent(
      { type: 'order:created', order },
      (meta) => meta.role === 'staff' || meta.role === 'admin' || meta.userId === order.userId
    );
    res.status(201).json({ order });
  } catch (err) {
    if (err instanceof OrderValidationError) {
      res.status(err.statusCode).json({ error: err.message });
      return;
    }
    handleSqliteError(res, err);
  }
});

app.patch(
  '/api/orders/:id/status',
  requireRole('staff', 'admin'),
  (req: AuthenticatedRequest, res: Response) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) {
      res.status(400).json({ error: 'Invalid order ID.' });
      return;
    }
    const status = req.body?.status;
    if (!isValidOrderStatus(status)) {
      res.status(400).json({ error: 'Status must be Received, Preparing, or Ready.' });
      return;
    }
    const updated = updateOrderStatus(id, status);
    if (!updated) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    broadcastEvent(
      {
        type: 'order:status_updated',
        orderId: updated.id,
        tokenNumber: updated.tokenNumber,
        status: updated.status,
        updatedAt: updated.updatedAt,
        userId: updated.userId,
      },
      (meta) => meta.role === 'staff' || meta.role === 'admin' || meta.userId === updated.userId
    );
    res.json({ order: updated });
  }
);

app.get('/api/stats', requireRole('staff', 'admin'), (_req: AuthenticatedRequest, res: Response) => {
  res.json({ stats: getCanteenStats() });
});

async function startServer(): Promise<void> {
  if (!isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Campus Tiffin server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
