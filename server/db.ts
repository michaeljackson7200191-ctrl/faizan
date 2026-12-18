import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import {
  type CanteenStats,
  type MenuCategory,
  type MenuItem,
  type Order,
  type OrderItem,
  type OrderStatus,
  type PublicUser,
  type UserRole,
} from '../src/shared/types.ts';
import { hashPassword } from './auth.ts';

export const DEMO_EMAILS: Record<UserRole, string> = {
  student: 'aarav.student@campus.edu',
  staff: 'kitchen.staff@campus.edu',
  admin: 'admin@campus.edu',
};

const DATA_DIR = path.resolve(process.cwd(), 'data');
fs.mkdirSync(DATA_DIR, { recursive: true });
const DB_PATH = path.join(DATA_DIR, 'canteen.db');

export const db = new DatabaseSync(DB_PATH);

db.exec('PRAGMA foreign_keys = ON;');
db.exec('PRAGMA journal_mode = WAL;');

// Four relational tables: Users, Menu, Orders, Order_Items
db.exec(`
  CREATE TABLE IF NOT EXISTS Users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('student', 'staff', 'admin')),
    roll_number TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS Menu (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE,
    category TEXT NOT NULL,
    description TEXT NOT NULL,
    price REAL NOT NULL CHECK (price > 0),
    is_veg INTEGER NOT NULL DEFAULT 1 CHECK (is_veg IN (0, 1)),
    is_available INTEGER NOT NULL DEFAULT 1 CHECK (is_available IN (0, 1)),
    prep_time_min INTEGER NOT NULL DEFAULT 10,
    image_url TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS Orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    token_number TEXT NOT NULL UNIQUE,
    user_id INTEGER NOT NULL REFERENCES Users(id) ON DELETE CASCADE,
    total_amount REAL NOT NULL CHECK (total_amount >= 0),
    status TEXT NOT NULL DEFAULT 'Received' CHECK (status IN ('Received', 'Preparing', 'Ready')),
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS Order_Items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id INTEGER NOT NULL REFERENCES Orders(id) ON DELETE CASCADE,
    menu_id INTEGER REFERENCES Menu(id) ON DELETE SET NULL,
    item_name TEXT NOT NULL,
    unit_price REAL NOT NULL,
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    line_total REAL NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_orders_user ON Orders(user_id);
  CREATE INDEX IF NOT EXISTS idx_orders_status ON Orders(status);
  CREATE INDEX IF NOT EXISTS idx_order_items_order ON Order_Items(order_id);
`);

interface UserRow {
  id: number;
  name: string;
  email: string;
  password_hash: string;
  role: UserRole;
  roll_number: string | null;
  created_at: string;
}

interface MenuRow {
  id: number;
  name: string;
  category: MenuCategory;
  description: string;
  price: number;
  is_veg: number;
  is_available: number;
  prep_time_min: number;
  image_url: string | null;
  created_at: string;
}

interface OrderRow {
  id: number;
  token_number: string;
  user_id: number;
  customer_name: string;
  customer_roll_number: string | null;
  total_amount: number;
  status: OrderStatus;
  notes: string;
  created_at: string;
  updated_at: string;
}

interface OrderItemRow {
  id: number;
  order_id: number;
  menu_id: number | null;
  item_name: string;
  unit_price: number;
  quantity: number;
  line_total: number;
}

function mapUser(row: UserRow): PublicUser {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    rollNumber: row.roll_number,
    createdAt: row.created_at,
  };
}

function mapMenu(row: MenuRow): MenuItem {
  return {
    id: row.id,
    name: row.name,
    category: row.category,
    description: row.description,
    price: Number(row.price),
    isVeg: row.is_veg === 1,
    isAvailable: row.is_available === 1,
    prepTimeMin: row.prep_time_min,
    imageUrl: row.image_url,
    createdAt: row.created_at,
  };
}

function mapOrderItem(row: OrderItemRow): OrderItem {
  return {
    id: row.id,
    orderId: row.order_id,
    menuId: row.menu_id,
    itemName: row.item_name,
    unitPrice: Number(row.unit_price),
    quantity: row.quantity,
    lineTotal: Number(row.line_total),
  };
}

function seedDatabase(): void {
  const userCount = (db.prepare('SELECT COUNT(*) AS count FROM Users').get() as { count: number }).count;
  if (userCount === 0) {
    const insertUser = db.prepare(`
      INSERT INTO Users (name, email, password_hash, role, roll_number)
      VALUES (?, ?, ?, ?, ?)
    `);
    const demoUsers: Array<[string, string, UserRole, string | null]> = [
      ['Aarav Sharma', DEMO_EMAILS.student, 'student', 'CS26-042'],
      ['Ramesh Nair', DEMO_EMAILS.staff, 'staff', null],
      ['Priya Kulkarni', DEMO_EMAILS.admin, 'admin', null],
      ['Diya Verma', 'diya.verma@campus.edu', 'student', 'EC25-118'],
      ['Rohan Deshmukh', 'rohan.d@campus.edu', 'student', 'ME26-009'],
    ];
    for (const [name, email, role, roll] of demoUsers) {
      // Demo accounts authenticate through POST /api/auth/demo without exposing passwords in code
      const randomSecret = crypto.randomBytes(24).toString('hex');
      insertUser.run(name, email, hashPassword(randomSecret), role, roll);
    }
  }

  const menuCount = (db.prepare('SELECT COUNT(*) AS count FROM Menu').get() as { count: number }).count;
  if (menuCount === 0) {
    const insertMenu = db.prepare(`
      INSERT INTO Menu (name, category, description, price, is_veg, is_available, prep_time_min, image_url)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const seedItems: Array<[string, MenuCategory, string, number, number, number, number, string | null]> = [
      [
        'Masala Dosa',
        'South Indian',
        'Crisp golden rice crepe stuffed with spiced potato masala, coconut chutney, tomato chutney, and hot sambar.',
        60,
        1,
        1,
        10,
        '/src/assets/images/food_masala_dosa_1797612709172.jpg',
      ],
      [
        'Mumbai Butter Pav Bhaji',
        'Meals',
        'Slow-mashed spiced vegetable bhaji finished with butter, served with two toasted pav buns, onion, and lime.',
        75,
        1,
        1,
        12,
        '/src/assets/images/food_pav_bhaji_1797612707986.jpg',
      ],
      [
        'Chole Bhature',
        'Meals',
        'Two puffed golden bhaturas paired with tangy Amritsari chickpea curry, pickled onions, and green chili.',
        90,
        1,
        1,
        12,
        '/src/assets/images/food_chole_bhature_1797612707760.jpg',
      ],
      [
        'Samosa & Cutting Chai Combo',
        'Combos',
        'Two flaky Punjabi samosas with mint and tamarind chutneys alongside a steaming glass of ginger-cardamom chai.',
        45,
        1,
        1,
        5,
        '/src/assets/images/food_samosa_chai_1797612707812.jpg',
      ],
      [
        'Veg Dum Biryani',
        'Meals',
        'Fragrant saffron basmati rice layered with spiced paneer, seasonal vegetables, crisp fried onions, and raita.',
        110,
        1,
        1,
        15,
        '/src/assets/images/food_veg_biryani_1797612709487.jpg',
      ],
      [
        'Idli Sambar (2 Pcs)',
        'South Indian',
        'Steamed soft rice cakes served piping hot with drumstick sambar and fresh coconut chutney.',
        40,
        1,
        1,
        6,
        null,
      ],
      [
        'Medu Vada (2 Pcs)',
        'South Indian',
        'Crispy golden lentil fritters with pepper and curry leaves, served with chutney and sambar.',
        45,
        1,
        1,
        8,
        null,
      ],
      [
        'Vada Pav',
        'Snacks',
        'Spiced batata vada tucked inside a soft ladi pav with dry garlic chutney and fried green chili.',
        25,
        1,
        1,
        5,
        null,
      ],
      [
        'Poha with Sev',
        'Snacks',
        'Flattened rice tempered with mustard seeds, peanuts, curry leaves, fresh coriander, and crispy sev.',
        35,
        1,
        1,
        6,
        null,
      ],
      [
        'Cheese Grilled Sandwich',
        'Snacks',
        'Three-layer toast packed with spiced potato, crisp cucumber, capsicum, mint chutney, and melted cheese.',
        65,
        1,
        1,
        8,
        null,
      ],
      [
        'Rajma Chawal Bowl',
        'Meals',
        'Homestyle Punjabi red kidney bean curry ladled over steamed jeera rice with sliced onion.',
        80,
        1,
        1,
        10,
        null,
      ],
      [
        'Paneer Roll Combo',
        'Combos',
        'Smoky tandoori paneer wrapped in a flaky paratha with mint mayo, served with a chilled masala chaas.',
        95,
        1,
        0,
        12,
        null,
      ],
      [
        'South Indian Filter Coffee',
        'Beverages',
        'Strong brass-davara style chicory coffee frothed with hot farm milk and a hint of sugar.',
        25,
        1,
        1,
        4,
        null,
      ],
      [
        'Cold Coffee with Vanilla',
        'Beverages',
        'Thick blended iced espresso coffee topped with cocoa dusting and chilled creamy froth.',
        55,
        1,
        1,
        5,
        null,
      ],
      [
        'Fresh Nimbu Pani',
        'Beverages',
        'Chilled lemon cooler with roasted cumin, black salt, mint leaves, and crisp ice.',
        20,
        1,
        1,
        3,
        null,
      ],
    ];
    for (const item of seedItems) {
      insertMenu.run(...item);
    }
  }

  const orderCount = (db.prepare('SELECT COUNT(*) AS count FROM Orders').get() as { count: number }).count;
  if (orderCount === 0) {
    const aarav = db.prepare('SELECT id FROM Users WHERE email = ?').get(DEMO_EMAILS.student) as
      | { id: number }
      | undefined;
    const diya = db.prepare('SELECT id FROM Users WHERE email = ?').get('diya.verma@campus.edu') as
      | { id: number }
      | undefined;
    const rohan = db.prepare('SELECT id FROM Users WHERE email = ?').get('rohan.d@campus.edu') as
      | { id: number }
      | undefined;

    const getMenuByName = (name: string) =>
      db.prepare('SELECT id, name, price FROM Menu WHERE name = ?').get(name) as
        | { id: number; name: string; price: number }
        | undefined;

    const insertOrder = db.prepare(`
      INSERT INTO Orders (token_number, user_id, total_amount, status, notes, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, datetime('now', ?), datetime('now', ?))
    `);
    const insertOrderItem = db.prepare(`
      INSERT INTO Order_Items (order_id, menu_id, item_name, unit_price, quantity, line_total)
      VALUES (?, ?, ?, ?, ?, ?)
    `);

    const seedSampleOrder = (
      token: string,
      userId: number | undefined,
      status: OrderStatus,
      notes: string,
      offset: string,
      items: Array<{ name: string; qty: number }>
    ) => {
      if (!userId) return;
      const resolved = items
        .map((it) => {
          const m = getMenuByName(it.name);
          if (!m) return null;
          return { ...m, qty: it.qty, lineTotal: Number(m.price) * it.qty };
        })
        .filter((x): x is { id: number; name: string; price: number; qty: number; lineTotal: number } => x !== null);
      if (resolved.length === 0) return;

      const total = resolved.reduce((acc, r) => acc + r.lineTotal, 0);
      const res = insertOrder.run(token, userId, total, status, notes, offset, offset);
      const orderId = Number(res.lastInsertRowid);
      for (const r of resolved) {
        insertOrderItem.run(orderId, r.id, r.name, r.price, r.qty, r.lineTotal);
      }
    };

    seedSampleOrder('TKN-101', diya?.id, 'Ready', 'Extra coconut chutney please', '-18 minutes', [
      { name: 'Masala Dosa', qty: 1 },
      { name: 'South Indian Filter Coffee', qty: 1 },
    ]);
    seedSampleOrder('TKN-102', rohan?.id, 'Preparing', 'Less spicy bhaji', '-9 minutes', [
      { name: 'Mumbai Butter Pav Bhaji', qty: 1 },
      { name: 'Fresh Nimbu Pani', qty: 2 },
    ]);
    seedSampleOrder('TKN-103', aarav?.id, 'Received', 'No onions on the side', '-3 minutes', [
      { name: 'Samosa & Cutting Chai Combo', qty: 2 },
      { name: 'Vada Pav', qty: 1 },
    ]);
  }
}

seedDatabase();

export function getUserById(id: number): PublicUser | null {
  const row = db
    .prepare('SELECT id, name, email, password_hash, role, roll_number, created_at FROM Users WHERE id = ?')
    .get(id) as UserRow | undefined;
  return row ? mapUser(row) : null;
}

export function getUserRowByEmail(email: string): UserRow | null {
  const row = db
    .prepare('SELECT id, name, email, password_hash, role, roll_number, created_at FROM Users WHERE LOWER(email) = LOWER(?)')
    .get(email.trim()) as UserRow | undefined;
  return row ?? null;
}

export function createStudentUser(
  name: string,
  email: string,
  passwordHash: string,
  rollNumber: string | null
): PublicUser {
  const res = db
    .prepare(
      `INSERT INTO Users (name, email, password_hash, role, roll_number) VALUES (?, ?, ?, 'student', ?)`
    )
    .run(name.trim(), email.trim().toLowerCase(), passwordHash, rollNumber ? rollNumber.trim() : null);
  const created = getUserById(Number(res.lastInsertRowid));
  if (!created) throw new Error('Failed to load newly registered user');
  return created;
}

export function listMenuItems(): MenuItem[] {
  const rows = db
    .prepare(
      `SELECT id, name, category, description, price, is_veg, is_available, prep_time_min, image_url, created_at
       FROM Menu
       ORDER BY is_available DESC, category ASC, name ASC`
    )
    .all() as unknown as MenuRow[];
  return rows.map(mapMenu);
}

export function getMenuItemById(id: number): MenuItem | null {
  const row = db
    .prepare(
      `SELECT id, name, category, description, price, is_veg, is_available, prep_time_min, image_url, created_at
       FROM Menu WHERE id = ?`
    )
    .get(id) as MenuRow | undefined;
  return row ? mapMenu(row) : null;
}

export function createMenuItem(input: {
  name: string;
  category: MenuCategory;
  description: string;
  price: number;
  isVeg: boolean;
  isAvailable: boolean;
  prepTimeMin: number;
  imageUrl: string | null;
}): MenuItem {
  const res = db
    .prepare(
      `INSERT INTO Menu (name, category, description, price, is_veg, is_available, prep_time_min, image_url)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      input.name.trim(),
      input.category,
      input.description.trim(),
      input.price,
      input.isVeg ? 1 : 0,
      input.isAvailable ? 1 : 0,
      input.prepTimeMin,
      input.imageUrl
    );
  const item = getMenuItemById(Number(res.lastInsertRowid));
  if (!item) throw new Error('Failed to load created menu item');
  return item;
}

export function updateMenuItem(
  id: number,
  updates: Partial<{
    name: string;
    category: MenuCategory;
    description: string;
    price: number;
    isVeg: boolean;
    isAvailable: boolean;
    prepTimeMin: number;
    imageUrl: string | null;
  }>
): MenuItem | null {
  const existing = getMenuItemById(id);
  if (!existing) return null;

  const nextName = updates.name !== undefined ? updates.name.trim() : existing.name;
  const nextCategory = updates.category !== undefined ? updates.category : existing.category;
  const nextDesc = updates.description !== undefined ? updates.description.trim() : existing.description;
  const nextPrice = updates.price !== undefined ? updates.price : existing.price;
  const nextVeg = updates.isVeg !== undefined ? (updates.isVeg ? 1 : 0) : existing.isVeg ? 1 : 0;
  const nextAvail =
    updates.isAvailable !== undefined ? (updates.isAvailable ? 1 : 0) : existing.isAvailable ? 1 : 0;
  const nextPrep = updates.prepTimeMin !== undefined ? updates.prepTimeMin : existing.prepTimeMin;
  const nextImg = updates.imageUrl !== undefined ? updates.imageUrl : existing.imageUrl;

  db.prepare(
    `UPDATE Menu
     SET name = ?, category = ?, description = ?, price = ?, is_veg = ?, is_available = ?, prep_time_min = ?, image_url = ?
     WHERE id = ?`
  ).run(nextName, nextCategory, nextDesc, nextPrice, nextVeg, nextAvail, nextPrep, nextImg, id);

  return getMenuItemById(id);
}

export function deleteMenuItem(id: number): boolean {
  const res = db.prepare('DELETE FROM Menu WHERE id = ?').run(id);
  return Number(res.changes) > 0;
}

function hydrateOrders(orderRows: OrderRow[]): Order[] {
  if (orderRows.length === 0) return [];
  const itemRows = db
    .prepare(
      `SELECT id, order_id, menu_id, item_name, unit_price, quantity, line_total
       FROM Order_Items
       WHERE order_id IN (${orderRows.map(() => '?').join(', ')})
       ORDER BY id ASC`
    )
    .all(...orderRows.map((o) => o.id)) as unknown as OrderItemRow[];

  const grouped = new Map<number, OrderItem[]>();
  for (const row of itemRows) {
    const list = grouped.get(row.order_id) ?? [];
    list.push(mapOrderItem(row));
    grouped.set(row.order_id, list);
  }

  return orderRows.map((row) => ({
    id: row.id,
    tokenNumber: row.token_number,
    userId: row.user_id,
    customerName: row.customer_name,
    customerRollNumber: row.customer_roll_number,
    totalAmount: Number(row.total_amount),
    status: row.status,
    notes: row.notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    items: grouped.get(row.id) ?? [],
  }));
}

export function listAllOrders(): Order[] {
  const rows = db
    .prepare(
      `SELECT o.id, o.token_number, o.user_id, u.name AS customer_name, u.roll_number AS customer_roll_number,
              o.total_amount, o.status, o.notes, o.created_at, o.updated_at
       FROM Orders o
       JOIN Users u ON u.id = o.user_id
       ORDER BY
         CASE o.status WHEN 'Received' THEN 1 WHEN 'Preparing' THEN 2 ELSE 3 END,
         o.id DESC`
    )
    .all() as unknown as OrderRow[];
  return hydrateOrders(rows);
}

export function listOrdersByUser(userId: number): Order[] {
  const rows = db
    .prepare(
      `SELECT o.id, o.token_number, o.user_id, u.name AS customer_name, u.roll_number AS customer_roll_number,
              o.total_amount, o.status, o.notes, o.created_at, o.updated_at
       FROM Orders o
       JOIN Users u ON u.id = o.user_id
       WHERE o.user_id = ?
       ORDER BY o.id DESC`
    )
    .all(userId) as unknown as OrderRow[];
  return hydrateOrders(rows);
}

export function getOrderById(orderId: number): Order | null {
  const row = db
    .prepare(
      `SELECT o.id, o.token_number, o.user_id, u.name AS customer_name, u.roll_number AS customer_roll_number,
              o.total_amount, o.status, o.notes, o.created_at, o.updated_at
       FROM Orders o
       JOIN Users u ON u.id = o.user_id
       WHERE o.id = ?`
    )
    .get(orderId) as OrderRow | undefined;
  return row ? hydrateOrders([row])[0] : null;
}

export class OrderValidationError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 400) {
    super(message);
    this.statusCode = statusCode;
  }
}

export function placeOrderTransaction(
  userId: number,
  requestedItems: Array<{ menuId: number; quantity: number }>,
  notes: string
): Order {
  db.exec('BEGIN IMMEDIATE');
  try {
    const resolvedItems: Array<{
      menuId: number;
      name: string;
      unitPrice: number;
      quantity: number;
      lineTotal: number;
    }> = [];

    const merged = new Map<number, number>();
    for (const item of requestedItems) {
      merged.set(item.menuId, (merged.get(item.menuId) ?? 0) + item.quantity);
    }

    const fetchMenu = db.prepare(
      'SELECT id, name, price, is_available FROM Menu WHERE id = ?'
    );

    for (const [menuId, quantity] of merged.entries()) {
      if (!Number.isInteger(quantity) || quantity < 1 || quantity > 25) {
        throw new OrderValidationError('Each item quantity must be between 1 and 25.');
      }
      const row = fetchMenu.get(menuId) as
        | { id: number; name: string; price: number; is_available: number }
        | undefined;
      if (!row) {
        throw new OrderValidationError('One of the items in your cart is no longer on the menu.', 404);
      }
      if (row.is_available !== 1) {
        throw new OrderValidationError(`"${row.name}" is currently sold out. Please remove it from your cart.`, 409);
      }
      const unitPrice = Number(row.price);
      const lineTotal = Math.round(unitPrice * quantity * 100) / 100;
      resolvedItems.push({ menuId: row.id, name: row.name, unitPrice, quantity, lineTotal });
    }

    if (resolvedItems.length === 0) {
      throw new OrderValidationError('Your cart is empty.');
    }

    const totalAmount =
      Math.round(resolvedItems.reduce((sum, item) => sum + item.lineTotal, 0) * 100) / 100;

    // Generate next unique token number (TKN-101, TKN-102, ...)
    const maxRow = db
      .prepare("SELECT MAX(CAST(SUBSTR(token_number, 5) AS INTEGER)) AS max_num FROM Orders WHERE token_number LIKE 'TKN-%'")
      .get() as { max_num: number | null };
    const nextNum = Math.max(100, maxRow.max_num ?? 100) + 1;
    const tokenNumber = `TKN-${nextNum}`;

    const orderInsert = db
      .prepare(
        `INSERT INTO Orders (token_number, user_id, total_amount, status, notes)
         VALUES (?, ?, ?, 'Received', ?)`
      )
      .run(tokenNumber, userId, totalAmount, notes.trim().slice(0, 200));

    const orderId = Number(orderInsert.lastInsertRowid);
    const insertItem = db.prepare(
      `INSERT INTO Order_Items (order_id, menu_id, item_name, unit_price, quantity, line_total)
       VALUES (?, ?, ?, ?, ?, ?)`
    );

    for (const item of resolvedItems) {
      insertItem.run(orderId, item.menuId, item.name, item.unitPrice, item.quantity, item.lineTotal);
    }

    db.exec('COMMIT');
    const created = getOrderById(orderId);
    if (!created) throw new Error('Order creation failed');
    return created;
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

export function updateOrderStatus(orderId: number, status: OrderStatus): Order | null {
  const res = db
    .prepare(
      `UPDATE Orders
       SET status = ?, updated_at = datetime('now')
       WHERE id = ?`
    )
    .run(status, orderId);
  if (Number(res.changes) === 0) return null;
  return getOrderById(orderId);
}

export function getCanteenStats(): CanteenStats {
  const orderStats = db
    .prepare(
      `SELECT
         COUNT(*) AS total_orders,
         SUM(CASE WHEN status = 'Received' THEN 1 ELSE 0 END) AS received_count,
         SUM(CASE WHEN status = 'Preparing' THEN 1 ELSE 0 END) AS preparing_count,
         SUM(CASE WHEN status = 'Ready' THEN 1 ELSE 0 END) AS ready_count,
         COALESCE(SUM(total_amount), 0) AS total_revenue
       FROM Orders`
    )
    .get() as {
    total_orders: number;
    received_count: number | null;
    preparing_count: number | null;
    ready_count: number | null;
    total_revenue: number;
  };

  const menuStats = db
    .prepare(
      `SELECT
         SUM(CASE WHEN is_available = 1 THEN 1 ELSE 0 END) AS avail_count,
         SUM(CASE WHEN is_available = 0 THEN 1 ELSE 0 END) AS sold_count
       FROM Menu`
    )
    .get() as { avail_count: number | null; sold_count: number | null };

  return {
    totalOrders: Number(orderStats.total_orders ?? 0),
    receivedCount: Number(orderStats.received_count ?? 0),
    preparingCount: Number(orderStats.preparing_count ?? 0),
    readyCount: Number(orderStats.ready_count ?? 0),
    totalRevenue: Math.round(Number(orderStats.total_revenue ?? 0) * 100) / 100,
    availableMenuCount: Number(menuStats.avail_count ?? 0),
    soldOutMenuCount: Number(menuStats.sold_count ?? 0),
  };
}
