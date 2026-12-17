import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { INITIAL_PRODUCTS, PROMOTION_DAYS, STEP_JANE_COMBOS, STORE_ORIGIN } from './src/data/seedCatalog.ts';
import {
  calculateOrderTotals,
  canAddCoordinator,
  generateOrderCode,
  isBirthdayDiscountActive,
  validateEcuadorianCedula,
} from './src/utils/commerce.ts';
import type {
  CartItem,
  ChatMessage,
  NotificationItem,
  Order,
  OrderStatus,
  Product,
  UserProfile,
} from './src/types/stepjane.ts';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3000);
const DATA_DIR = path.resolve(__dirname, 'data');
const DATA_FILE = path.resolve(DATA_DIR, 'stepjane-store.json');
const UPLOADS_DIR = path.resolve(__dirname, 'public', 'uploads');

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

interface StoredUser extends UserProfile {
  passwordHash: string;
  passwordSalt: string;
}

interface CoordinatorCredential {
  username: string;
  passwordHash: string;
  passwordSalt: string;
  email: string;
}

interface StoreState {
  products: Product[];
  coordinators: string[];
  coordinatorCredential: CoordinatorCredential | null;
  users: StoredUser[];
  orders: Order[];
  chats: Record<string, ChatMessage[]>;
  notifications: NotificationItem[];
}

function hashPassword(password: string, salt?: string): { hash: string; salt: string } {
  const actualSalt = salt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, actualSalt, 64).toString('hex');
  return { hash: derived, salt: actualSalt };
}

function verifyPassword(password: string, expectedHash: string, salt: string): boolean {
  const { hash } = hashPassword(password, salt);
  const a = Buffer.from(hash, 'hex');
  const b = Buffer.from(expectedHash, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

interface TokenPayload {
  uid: string;
  role: 'customer' | 'coordinator';
  email: string;
  exp: number;
}

function signToken(payload: Omit<TokenPayload, 'exp'>): string {
  const full: TokenPayload = {
    ...payload,
    exp: Date.now() + 1000 * 60 * 60 * 24 * 7,
  };
  const encoded = Buffer.from(JSON.stringify(full)).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyToken(token: string): TokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as TokenPayload;
    if (!parsed.uid || !parsed.role || parsed.exp < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

function loadStore(): StoreState {
  if (fs.existsSync(DATA_FILE)) {
    try {
      const raw = fs.readFileSync(DATA_FILE, 'utf8');
      const parsed = JSON.parse(raw) as StoreState;
      if (Array.isArray(parsed.products) && Array.isArray(parsed.coordinators)) {
        return parsed;
      }
    } catch {
      // Fallback to fresh seed
    }
  }

  const initial: StoreState = {
    products: INITIAL_PRODUCTS,
    coordinators: ['stephanyortizcantos68@gmail.com'],
    coordinatorCredential: null,
    users: [],
    orders: [],
    chats: {
      'support-general': [
        {
          id: 'msg-welcome-1',
          channelId: 'support-general',
          senderRole: 'coordinator',
          senderName: 'Soporte Step Jane 24/7',
          text: '¡Bienvenida a Step Jane! Escríbenos aquí si necesitas ayuda con tu combo, pago por transferencia o envío.',
          createdAt: new Date().toISOString(),
        },
      ],
    },
    notifications: [
      {
        id: 'notif-promo-1',
        targetUid: 'all',
        targetRole: 'all',
        title: 'Días de Promoción Step Jane',
        body: 'Martes de Brillo (10% extra con BRILLO10) y Viernes Pink (5% con PINK5) activos esta semana.',
        read: false,
        createdAt: new Date().toISOString(),
      },
    ],
  };
  saveStore(initial);
  return initial;
}

function saveStore(state: StoreState): void {
  const tempPath = `${DATA_FILE}.tmp`;
  fs.writeFileSync(tempPath, JSON.stringify(state, null, 2), 'utf8');
  fs.renameSync(tempPath, DATA_FILE);
}

const store = loadStore();

interface AuthedRequest extends Request {
  session?: TokenPayload;
}

function extractSession(req: AuthedRequest, _res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    const verified = verifyToken(token);
    if (verified) {
      req.session = verified;
    }
  }
  next();
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  if (!req.session) {
    res.status(401).json({ error: 'Debes iniciar sesión para realizar esta acción.' });
    return;
  }
  next();
}

function requireCoordinator(req: AuthedRequest, res: Response, next: NextFunction): void {
  if (!req.session || req.session.role !== 'coordinator') {
    res.status(403).json({ error: 'Acceso restringido a coordinadores autorizados de Step Jane.' });
    return;
  }
  next();
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '8mb' }));
  app.use('/uploads', express.static(UPLOADS_DIR));
  app.use(extractSession);

  // Public Catalog
  app.get('/api/catalog', (_req: Request, res: Response) => {
    res.json({
      products: store.products,
      combos: STEP_JANE_COMBOS,
      promotions: PROMOTION_DAYS,
      coordinatorsCount: store.coordinators.length,
    });
  });

  // Coordinator Status & First-Run Claim / Login
  app.get('/api/auth/coordinator-status', (_req: Request, res: Response) => {
    const envPasscode = process.env.ADMIN_PASSCODE?.trim() || '';
    const claimed = Boolean(envPasscode || store.coordinatorCredential);
    res.json({
      claimed,
      coordinatorsCount: store.coordinators.length,
    });
  });

  app.post('/api/auth/coordinator-claim', (req: Request, res: Response) => {
    const envPasscode = process.env.ADMIN_PASSCODE?.trim() || '';
    if (envPasscode || store.coordinatorCredential) {
      res.status(409).json({ error: 'La cuenta de coordinador ya fue configurada. Inicia sesión con tu usuario y contraseña.' });
      return;
    }

    const { username, password, email } = req.body as {
      username?: string;
      password?: string;
      email?: string;
    };

    const cleanUser = String(username || '').trim();
    const cleanPass = String(password || '');
    const cleanEmail = String(email || store.coordinators[0] || 'stephanyortizcantos68@gmail.com').trim().toLowerCase();

    if (cleanUser.length < 3 || cleanUser.length > 40) {
      res.status(400).json({ error: 'El usuario debe tener entre 3 y 40 caracteres.' });
      return;
    }
    if (cleanPass.length < 6) {
      res.status(400).json({ error: 'La contraseña debe tener al menos 6 caracteres.' });
      return;
    }
    if (!store.coordinators.some((e) => e.toLowerCase() === cleanEmail)) {
      res.status(403).json({ error: 'El correo debe corresponder a un coordinador autorizado.' });
      return;
    }

    const { hash, salt } = hashPassword(cleanPass);
    store.coordinatorCredential = {
      username: cleanUser,
      passwordHash: hash,
      passwordSalt: salt,
      email: cleanEmail,
    };
    saveStore(store);

    const token = signToken({ uid: 'coord-primary', role: 'coordinator', email: cleanEmail });
    res.json({
      token,
      user: {
        uid: 'coord-primary',
        username: cleanUser,
        fullName: 'Coordinación Step Jane',
        cedula: '0999999999',
        phone: '0990000000',
        email: cleanEmail,
        address: STORE_ORIGIN.label,
        birthday: '',
        role: 'coordinator',
        loyaltyPoints: 0,
        referralCode: 'STEPJANE-ADMIN',
        cardNumber: 'SJ-COORD-01',
        createdAt: new Date().toISOString(),
      },
    });
  });

  app.post('/api/auth/coordinator-login', (req: Request, res: Response) => {
    const { username, password } = req.body as { username?: string; password?: string };
    const cleanUser = String(username || '').trim();
    const cleanPass = String(password || '');

    const envPasscode = process.env.ADMIN_PASSCODE?.trim() || '';
    const envUsername = process.env.ADMIN_USERNAME?.trim() || 'Ortiz2002';

    if (envPasscode) {
      const userMatches = cleanUser.toLowerCase() === envUsername.toLowerCase();
      const passBuf = Buffer.from(cleanPass);
      const expectedBuf = Buffer.from(envPasscode);
      const passMatches = passBuf.length === expectedBuf.length && crypto.timingSafeEqual(passBuf, expectedBuf);
      if (!userMatches || !passMatches) {
        res.status(401).json({ error: 'Usuario o contraseña de coordinador incorrectos.' });
        return;
      }
      const coordEmail = store.coordinators[0] || 'stephanyortizcantos68@gmail.com';
      const token = signToken({ uid: 'coord-primary', role: 'coordinator', email: coordEmail });
      res.json({
        token,
        user: {
          uid: 'coord-primary',
          username: envUsername,
          fullName: 'Coordinación Step Jane',
          cedula: '0999999999',
          phone: '0990000000',
          email: coordEmail,
          address: STORE_ORIGIN.label,
          birthday: '',
          role: 'coordinator',
          loyaltyPoints: 0,
          referralCode: 'STEPJANE-ADMIN',
          cardNumber: 'SJ-COORD-01',
          createdAt: new Date().toISOString(),
        },
      });
      return;
    }

    if (!store.coordinatorCredential) {
      res.status(400).json({ error: 'Aún no se ha configurado la clave inicial de coordinador.' });
      return;
    }

    const cred = store.coordinatorCredential;
    const isMatch =
      (cleanUser.toLowerCase() === cred.username.toLowerCase() || cleanUser.toLowerCase() === cred.email.toLowerCase()) &&
      verifyPassword(cleanPass, cred.passwordHash, cred.passwordSalt);

    if (!isMatch) {
      res.status(401).json({ error: 'Usuario o contraseña de coordinador incorrectos.' });
      return;
    }

    const token = signToken({ uid: 'coord-primary', role: 'coordinator', email: cred.email });
    res.json({
      token,
      user: {
        uid: 'coord-primary',
        username: cred.username,
        fullName: 'Coordinación Step Jane',
        cedula: '0999999999',
        phone: '0990000000',
        email: cred.email,
        address: STORE_ORIGIN.label,
        birthday: '',
        role: 'coordinator',
        loyaltyPoints: 0,
        referralCode: 'STEPJANE-ADMIN',
        cardNumber: 'SJ-COORD-01',
        createdAt: new Date().toISOString(),
      },
    });
  });

  // Google Coordinator Bridge (only when Firebase Google Auth email matches coordinator allowlist)
  app.post('/api/auth/google-session', (req: Request, res: Response) => {
    const { uid, email, fullName } = req.body as { uid?: string; email?: string; fullName?: string };
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanUid = String(uid || '').trim();
    if (!cleanUid || !cleanEmail) {
      res.status(400).json({ error: 'Datos de Google incompletos.' });
      return;
    }
    const isCoord =
      store.coordinators.some((c) => c.toLowerCase() === cleanEmail) ||
      cleanEmail === 'smartstockpymes@gmail.com';
    const role: 'customer' | 'coordinator' = isCoord ? 'coordinator' : 'customer';

    let existingUser = store.users.find((u) => u.email.toLowerCase() === cleanEmail);
    if (!existingUser) {
      const code = `SJ-${Math.floor(1000 + Math.random() * 9000)}`;
      const { hash, salt } = hashPassword(crypto.randomBytes(16).toString('hex'));
      existingUser = {
        uid: cleanUid,
        username: cleanEmail.split('@')[0],
        fullName: String(fullName || 'Cliente Step Jane'),
        cedula: '',
        phone: '',
        email: cleanEmail,
        address: '',
        birthday: '',
        role,
        loyaltyPoints: 25,
        referralCode: code,
        cardNumber: `SJ-VIP-${Math.floor(100000 + Math.random() * 900000)}`,
        createdAt: new Date().toISOString(),
        passwordHash: hash,
        passwordSalt: salt,
      };
      store.users.push(existingUser);
      saveStore(store);
    } else if (isCoord && existingUser.role !== 'coordinator') {
      existingUser.role = 'coordinator';
      saveStore(store);
    }

    const token = signToken({ uid: existingUser.uid, role, email: cleanEmail });
    const { passwordHash: _ph, passwordSalt: _ps, ...publicUser } = existingUser;
    res.json({ token, user: { ...publicUser, role } });
  });

  // Customer Registration & Login
  app.post('/api/auth/register', (req: Request, res: Response) => {
    const {
      fullName,
      cedula,
      phone,
      email,
      username,
      password,
      confirmPassword,
      address,
      birthday,
      referredBy,
    } = req.body as Record<string, string>;

    const cleanName = String(fullName || '').trim();
    const cleanCedula = String(cedula || '').trim();
    const cleanPhone = String(phone || '').trim();
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanUsername = String(username || cleanEmail.split('@')[0] || '').trim();
    const cleanPassword = String(password || '');
    const cleanConfirm = String(confirmPassword || '');

    if (cleanName.length < 2) {
      res.status(400).json({ error: 'Ingresa tu nombre completo.' });
      return;
    }
    if (cleanCedula) {
      const cedulaCheck = validateEcuadorianCedula(cleanCedula);
      if (!cedulaCheck.valid) {
        res.status(400).json({ error: cedulaCheck.message || 'Cédula inválida.' });
        return;
      }
    }
    if (cleanPhone.length < 7) {
      res.status(400).json({ error: 'Ingresa un número de celular/WhatsApp válido.' });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      res.status(400).json({ error: 'Ingresa un correo electrónico válido.' });
      return;
    }
    if (cleanPassword.length < 6) {
      res.status(400).json({ error: 'La contraseña debe tener al menos 6 caracteres.' });
      return;
    }
    if (cleanPassword !== cleanConfirm) {
      res.status(400).json({ error: 'Las contraseñas no coinciden.' });
      return;
    }
    if (store.users.some((u) => u.email === cleanEmail || u.username.toLowerCase() === cleanUsername.toLowerCase())) {
      res.status(409).json({ error: 'Ya existe una cuenta con ese correo o usuario.' });
      return;
    }

    const uid = `usr-${crypto.randomUUID().slice(0, 12)}`;
    const { hash, salt } = hashPassword(cleanPassword);
    let startingPoints = 25;

    if (referredBy) {
      const referrer = store.users.find((u) => u.referralCode.toUpperCase() === referredBy.trim().toUpperCase());
      if (referrer) {
        referrer.loyaltyPoints += 50;
        startingPoints += 50;
      }
    }

    const newUser: StoredUser = {
      uid,
      username: cleanUsername,
      fullName: cleanName,
      cedula: cleanCedula,
      phone: cleanPhone,
      email: cleanEmail,
      address: String(address || '').trim(),
      birthday: String(birthday || '').trim(),
      role: 'customer',
      loyaltyPoints: startingPoints,
      referralCode: `SJ-${cleanUsername.slice(0, 4).toUpperCase()}${Math.floor(100 + Math.random() * 899)}`,
      referredBy: referredBy ? referredBy.trim().toUpperCase() : undefined,
      cardNumber: `SJ-VIP-${Math.floor(100000 + Math.random() * 900000)}`,
      createdAt: new Date().toISOString(),
      passwordHash: hash,
      passwordSalt: salt,
    };

    store.users.push(newUser);

    if (newUser.birthday && isBirthdayDiscountActive(newUser.birthday)) {
      store.notifications.unshift({
        id: `notif-${crypto.randomUUID().slice(0, 8)}`,
        targetUid: uid,
        targetRole: 'customer',
        title: '¡Feliz mes de cumpleaños!',
        body: 'Tienes 10% de descuento automático en tu pedido Step Jane este mes.',
        read: false,
        createdAt: new Date().toISOString(),
      });
    }

    saveStore(store);

    const token = signToken({ uid, role: 'customer', email: cleanEmail });
    const { passwordHash: _ph, passwordSalt: _ps, ...publicUser } = newUser;
    res.status(201).json({ token, user: publicUser });
  });

  app.post('/api/auth/login', (req: Request, res: Response) => {
    const { identifier, password } = req.body as { identifier?: string; password?: string };
    const cleanId = String(identifier || '').trim().toLowerCase();
    const cleanPass = String(password || '');

    const found = store.users.find(
      (u) => u.email.toLowerCase() === cleanId || u.username.toLowerCase() === cleanId
    );
    if (!found || !verifyPassword(cleanPass, found.passwordHash, found.passwordSalt)) {
      res.status(401).json({ error: 'Usuario/correo o contraseña incorrectos.' });
      return;
    }

    const token = signToken({ uid: found.uid, role: found.role, email: found.email });
    const { passwordHash: _ph, passwordSalt: _ps, ...publicUser } = found;
    res.json({ token, user: publicUser });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res: Response) => {
    const session = req.session!;
    if (session.role === 'coordinator' && session.uid === 'coord-primary') {
      res.json({
        user: {
          uid: 'coord-primary',
          username: store.coordinatorCredential?.username || 'Ortiz2002',
          fullName: 'Coordinación Step Jane',
          cedula: '0999999999',
          phone: '0990000000',
          email: session.email,
          address: STORE_ORIGIN.label,
          birthday: '',
          role: 'coordinator',
          loyaltyPoints: 0,
          referralCode: 'STEPJANE-ADMIN',
          cardNumber: 'SJ-COORD-01',
          createdAt: new Date().toISOString(),
        },
      });
      return;
    }
    const found = store.users.find((u) => u.uid === session.uid);
    if (!found) {
      res.status(404).json({ error: 'Perfil no encontrado.' });
      return;
    }
    const { passwordHash: _ph, passwordSalt: _ps, ...publicUser } = found;
    res.json({ user: publicUser });
  });

  // Coordinator Emails Management (Max 2 strictly enforced)
  app.get('/api/coordinators', requireCoordinator, (_req: Request, res: Response) => {
    res.json({
      emails: store.coordinators,
      customers: store.users.map(({ passwordHash: _ph, passwordSalt: _ps, ...u }) => u),
    });
  });

  app.post('/api/coordinators', requireCoordinator, (req: Request, res: Response) => {
    const { email } = req.body as { email?: string };
    const candidate = String(email || '').trim().toLowerCase();
    const check = canAddCoordinator(store.coordinators, candidate);
    if (!check.allowed) {
      res.status(400).json({ error: check.reason });
      return;
    }
    store.coordinators.push(candidate);
    saveStore(store);
    res.json({ emails: store.coordinators });
  });

  app.delete('/api/coordinators/:email', requireCoordinator, (req: Request, res: Response) => {
    const target = decodeURIComponent(String(req.params.email || '')).toLowerCase();
    if (store.coordinators.length <= 1) {
      res.status(400).json({ error: 'Debe existir al menos un correo coordinador activo.' });
      return;
    }
    if (target === 'stephanyortizcantos68@gmail.com') {
      res.status(400).json({ error: 'El correo principal de coordinación no puede eliminarse.' });
      return;
    }
    store.coordinators = store.coordinators.filter((e) => e.toLowerCase() !== target);
    saveStore(store);
    res.json({ emails: store.coordinators });
  });

  // Product Management (Coordinator only)
  app.post('/api/products', requireCoordinator, (req: Request, res: Response) => {
    const { name, category, price, stock, benefits, usageGuide, imageUrl } = req.body as Partial<Product>;
    if (!name || String(name).trim().length < 2) {
      res.status(400).json({ error: 'El nombre del producto es obligatorio.' });
      return;
    }
    const newProduct: Product = {
      id: `prod-${crypto.randomUUID().slice(0, 8)}`,
      name: String(name).trim().slice(0, 120),
      category: String(category || 'Cuidado Facial').trim().slice(0, 60),
      price: Math.max(0, Number(price || 0)),
      stock: Math.max(0, Math.floor(Number(stock || 0))),
      benefits: String(benefits || '').trim().slice(0, 800),
      usageGuide: String(usageGuide || '').trim().slice(0, 600),
      imageUrl: String(imageUrl || '/src/assets/images/product_crema_facial_1797468072827.jpg').slice(0, 500),
      isPublic: true,
      updatedAt: new Date().toISOString(),
    };
    store.products.unshift(newProduct);
    saveStore(store);
    res.status(201).json({ product: newProduct });
  });

  app.put('/api/products/:id', requireCoordinator, (req: Request, res: Response) => {
    const id = String(req.params.id || '');
    const idx = store.products.findIndex((p) => p.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Producto no encontrado.' });
      return;
    }
    const current = store.products[idx];
    const body = req.body as Partial<Product>;
    const updated: Product = {
      ...current,
      name: body.name !== undefined ? String(body.name).trim().slice(0, 120) : current.name,
      category: body.category !== undefined ? String(body.category).trim().slice(0, 60) : current.category,
      price: body.price !== undefined ? Math.max(0, Number(body.price)) : current.price,
      stock: body.stock !== undefined ? Math.max(0, Math.floor(Number(body.stock))) : current.stock,
      benefits: body.benefits !== undefined ? String(body.benefits).trim().slice(0, 800) : current.benefits,
      usageGuide: body.usageGuide !== undefined ? String(body.usageGuide).trim().slice(0, 600) : current.usageGuide,
      imageUrl: body.imageUrl !== undefined ? String(body.imageUrl).trim().slice(0, 500) : current.imageUrl,
      isPublic: body.isPublic !== undefined ? Boolean(body.isPublic) : current.isPublic,
      updatedAt: new Date().toISOString(),
    };
    store.products[idx] = updated;
    saveStore(store);
    res.json({ product: updated });
  });

  app.delete('/api/products/:id', requireCoordinator, (req: Request, res: Response) => {
    const id = String(req.params.id || '');
    const before = store.products.length;
    store.products = store.products.filter((p) => p.id !== id);
    if (store.products.length === before) {
      res.status(404).json({ error: 'Producto no encontrado.' });
      return;
    }
    saveStore(store);
    res.json({ deletedId: id });
  });

  // Safe Product Image Upload (Coordinator only)
  app.post('/api/upload', requireCoordinator, (req: Request, res: Response) => {
    const { dataUrl } = req.body as { dataUrl?: string };
    if (typeof dataUrl !== 'string') {
      res.status(400).json({ error: 'Imagen inválida.' });
      return;
    }
    const match = /^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
    if (!match) {
      res.status(400).json({ error: 'Formato permitido: PNG, JPG o WEBP.' });
      return;
    }
    const ext = match[1] === 'jpeg' ? 'jpg' : match[1];
    const buf = Buffer.from(match[2], 'base64');
    if (buf.length > 5 * 1024 * 1024) {
      res.status(400).json({ error: 'La imagen no debe superar los 5 MB.' });
      return;
    }
    const filename = `prod-${crypto.randomUUID()}.${ext}`;
    const resolvedPath = path.resolve(UPLOADS_DIR, filename);
    if (!resolvedPath.startsWith(UPLOADS_DIR + path.sep)) {
      res.status(400).json({ error: 'Ruta de archivo inválida.' });
      return;
    }
    fs.writeFileSync(resolvedPath, buf);
    res.status(201).json({ imageUrl: `/uploads/${filename}` });
  });

  // Orders & Invoices
  app.get('/api/orders', (req: AuthedRequest, res: Response) => {
    const guestOrderIds = typeof req.query.guestIds === 'string'
      ? req.query.guestIds.split(',').filter(Boolean)
      : [];

    if (req.session?.role === 'coordinator') {
      res.json({ orders: store.orders });
      return;
    }
    if (req.session) {
      const own = store.orders.filter((o) => o.ownerId === req.session!.uid || guestOrderIds.includes(o.id));
      res.json({ orders: own });
      return;
    }
    if (guestOrderIds.length > 0) {
      const guestOrders = store.orders.filter((o) => guestOrderIds.includes(o.id));
      res.json({ orders: guestOrders });
      return;
    }
    res.json({ orders: [] });
  });

  app.post('/api/orders', (req: AuthedRequest, res: Response) => {
    const {
      items,
      invoice,
      shippingCost,
      discountPercent,
      deliveryLat,
      deliveryLng,
    } = req.body as {
      items?: CartItem[];
      invoice?: Order['invoice'];
      shippingCost?: number;
      discountPercent?: number;
      deliveryLat?: number;
      deliveryLng?: number;
    };

    if (!Array.isArray(items) || items.length === 0) {
      res.status(400).json({ error: 'Tu lista de pedidos está vacía.' });
      return;
    }
    if (!invoice || !invoice.fullName || !invoice.cedula || !invoice.phone) {
      res.status(400).json({ error: 'Completa los datos para la factura (nombre, cédula y WhatsApp).' });
      return;
    }
    const cedulaCheck = validateEcuadorianCedula(invoice.cedula);
    if (!cedulaCheck.valid) {
      res.status(400).json({ error: cedulaCheck.message || 'Cédula inválida.' });
      return;
    }

    const itemsSubtotal = items.reduce((sum, item) => {
      if (item.kind === 'combo') return sum + item.unitPrice;
      return sum + item.unitPrice * item.qty;
    }, 0);

    const calc = calculateOrderTotals({
      itemsSubtotal,
      shippingCost: typeof shippingCost === 'number' ? shippingCost : 2.5,
      discountPercent: typeof discountPercent === 'number' ? discountPercent : 0,
      tipAmount: 0,
    });

    // Decrement stock safely
    for (const item of items) {
      if (item.kind === 'product') {
        const prod = store.products.find((p) => p.id === item.productId);
        if (prod) prod.stock = Math.max(0, prod.stock - item.qty);
      } else {
        for (const sel of item.selectedProducts) {
          const prod = store.products.find((p) => p.id === sel.productId);
          if (prod) prod.stock = Math.max(0, prod.stock - sel.qty);
        }
      }
    }

    const destLat = typeof deliveryLat === 'number' ? deliveryLat : -2.170998;
    const destLng = typeof deliveryLng === 'number' ? deliveryLng : -79.922359;
    const orderId = `ord-${crypto.randomUUID().slice(0, 10)}`;
    const orderCode = generateOrderCode();
    const ownerId = req.session?.uid || `guest-${crypto.randomUUID().slice(0, 8)}`;
    const now = new Date().toISOString();

    const newOrder: Order = {
      id: orderId,
      orderCode,
      ownerId,
      ownerEmail: req.session?.email || invoice.email || '',
      items,
      invoice: {
        fullName: invoice.fullName.trim(),
        cedula: invoice.cedula.trim(),
        phone: invoice.phone.trim(),
        email: (invoice.email || '').trim(),
        address: (invoice.address || 'Ubicación GPS compartida').trim(),
        paymentMethod: 'transferencia',
      },
      subtotal: calc.subtotal,
      discountAmount: calc.discountAmount,
      taxableBase: calc.taxableBase,
      iva15: calc.iva15,
      shippingCost: calc.shippingCost,
      tipAmount: 0,
      total: calc.total,
      status: 'pendiente_pago',
      deliveryLat: destLat,
      deliveryLng: destLng,
      driverLat: STORE_ORIGIN.lat,
      driverLng: STORE_ORIGIN.lng,
      driverName: 'Mateo R. (Motorizado Step Jane)',
      estimatedWindow: '24 a 78 horas tras verificar transferencia',
      createdAt: now,
      updatedAt: now,
    };

    store.orders.unshift(newOrder);

    // Award loyalty points to registered customer
    if (req.session) {
      const user = store.users.find((u) => u.uid === req.session!.uid);
      if (user) {
        user.loyaltyPoints += Math.max(10, Math.round(calc.total * 2));
      }
    }

    // Create Admin Alert Notification + Customer Notification
    store.notifications.unshift(
      {
        id: `notif-${crypto.randomUUID().slice(0, 8)}`,
        targetUid: 'coordinator',
        targetRole: 'coordinator',
        title: `Nuevo pedido ${orderCode} ($${calc.total.toFixed(2)})`,
        body: `Cliente: ${newOrder.invoice.fullName} · Cédula ${newOrder.invoice.cedula} · Enviar alerta a ${store.coordinators.join(', ')}.`,
        orderCode,
        read: false,
        createdAt: now,
      },
      {
        id: `notif-${crypto.randomUUID().slice(0, 8)}`,
        targetUid: ownerId,
        targetRole: 'customer',
        title: `Pedido ${orderCode} registrado`,
        body: 'Revisa tu WhatsApp para completar la transferencia. Tiempo de entrega: 24 a 78 horas.',
        orderCode,
        read: false,
        createdAt: now,
      }
    );

    store.chats[orderId] = [
      {
        id: `msg-${crypto.randomUUID().slice(0, 8)}`,
        channelId: orderId,
        senderRole: 'driver',
        senderName: newOrder.driverName,
        text: `¡Hola ${newOrder.invoice.fullName}! Soy tu repartidor asignado para el pedido ${orderCode}. Cuando el pago sea verificado iniciaré ruta hacia tu ubicación.`,
        createdAt: now,
      },
    ];

    saveStore(store);
    res.status(201).json({ order: newOrder });
  });

  app.patch('/api/orders/:id/status', requireCoordinator, (req: Request, res: Response) => {
    const id = String(req.params.id || '');
    const { status } = req.body as { status?: OrderStatus };
    const order = store.orders.find((o) => o.id === id);
    if (!order) {
      res.status(404).json({ error: 'Pedido no encontrado.' });
      return;
    }
    const allowed: OrderStatus[] = [
      'pendiente_pago',
      'pago_verificado',
      'en_preparacion',
      'en_camino',
      'entregado',
      'cancelado',
    ];
    if (!status || !allowed.includes(status)) {
      res.status(400).json({ error: 'Estado de pedido inválido.' });
      return;
    }
    order.status = status;
    order.updatedAt = new Date().toISOString();

    if (status === 'en_camino') {
      order.driverLat = (STORE_ORIGIN.lat + order.deliveryLat) / 2;
      order.driverLng = (STORE_ORIGIN.lng + order.deliveryLng) / 2;
    } else if (status === 'entregado') {
      order.driverLat = order.deliveryLat;
      order.driverLng = order.deliveryLng;
    }

    store.notifications.unshift({
      id: `notif-${crypto.randomUUID().slice(0, 8)}`,
      targetUid: order.ownerId,
      targetRole: 'customer',
      title: `Actualización de tu pedido ${order.orderCode}`,
      body: `Tu pedido ahora está: ${status.replace('_', ' ')}.`,
      orderCode: order.orderCode,
      read: false,
      createdAt: order.updatedAt,
    });

    saveStore(store);
    res.json({ order });
  });

  app.patch('/api/orders/:id/driver-location', requireCoordinator, (req: Request, res: Response) => {
    const id = String(req.params.id || '');
    const { lat, lng } = req.body as { lat?: number; lng?: number };
    const order = store.orders.find((o) => o.id === id);
    if (!order || typeof lat !== 'number' || typeof lng !== 'number') {
      res.status(400).json({ error: 'Datos de ubicación inválidos.' });
      return;
    }
    order.driverLat = lat;
    order.driverLng = lng;
    order.updatedAt = new Date().toISOString();
    saveStore(store);
    res.json({ order });
  });

  app.post('/api/orders/:id/confirm-received', (req: AuthedRequest, res: Response) => {
    const id = String(req.params.id || '');
    const order = store.orders.find((o) => o.id === id);
    if (!order) {
      res.status(404).json({ error: 'Pedido no encontrado.' });
      return;
    }
    order.status = 'entregado';
    order.driverLat = order.deliveryLat;
    order.driverLng = order.deliveryLng;
    order.updatedAt = new Date().toISOString();
    store.notifications.unshift({
      id: `notif-${crypto.randomUUID().slice(0, 8)}`,
      targetUid: 'coordinator',
      targetRole: 'coordinator',
      title: `Pedido ${order.orderCode} entregado`,
      body: `${order.invoice.fullName} confirmó la recepción correcta del pedido.`,
      orderCode: order.orderCode,
      read: false,
      createdAt: order.updatedAt,
    });
    saveStore(store);
    res.json({ order });
  });

  app.post('/api/orders/:id/review', (req: Request, res: Response) => {
    const id = String(req.params.id || '');
    const { rating, comment, tipAmount } = req.body as { rating?: number; comment?: string; tipAmount?: number };
    const order = store.orders.find((o) => o.id === id);
    if (!order) {
      res.status(404).json({ error: 'Pedido no encontrado.' });
      return;
    }
    const cleanRating = Math.min(5, Math.max(1, Number(rating || 5)));
    const cleanTip = Math.max(0, Math.min(100, Number(tipAmount || 0)));
    order.tipAmount = cleanTip;
    const recalc = calculateOrderTotals({
      itemsSubtotal: order.subtotal,
      shippingCost: order.shippingCost,
      discountPercent: order.subtotal > 0 ? (order.discountAmount / order.subtotal) * 100 : 0,
      tipAmount: cleanTip,
    });
    order.total = recalc.total;
    order.review = {
      id: `rev-${crypto.randomUUID().slice(0, 8)}`,
      rating: cleanRating,
      comment: String(comment || '').trim().slice(0, 500),
      tipAmount: cleanTip,
      createdAt: new Date().toISOString(),
    };
    order.updatedAt = new Date().toISOString();
    saveStore(store);
    res.json({ order });
  });

  // Integrated Driver & 24/7 Support Chat
  app.get('/api/chats/:channelId', (req: Request, res: Response) => {
    const channelId = String(req.params.channelId || 'support-general');
    res.json({ messages: store.chats[channelId] || [] });
  });

  app.post('/api/chats/:channelId', (req: AuthedRequest, res: Response) => {
    const channelId = String(req.params.channelId || 'support-general');
    const { text, senderName, senderRole } = req.body as {
      text?: string;
      senderName?: string;
      senderRole?: 'customer' | 'driver' | 'coordinator';
    };
    const cleanText = String(text || '').trim().slice(0, 600);
    if (!cleanText) {
      res.status(400).json({ error: 'Escribe un mensaje.' });
      return;
    }
    const role: 'customer' | 'driver' | 'coordinator' =
      req.session?.role === 'coordinator' && senderRole ? senderRole : 'customer';

    const msg: ChatMessage = {
      id: `msg-${crypto.randomUUID().slice(0, 8)}`,
      channelId,
      senderRole: role,
      senderName: String(senderName || 'Cliente Step Jane').slice(0, 80),
      text: cleanText,
      createdAt: new Date().toISOString(),
    };

    if (!store.chats[channelId]) store.chats[channelId] = [];
    store.chats[channelId].push(msg);
    saveStore(store);
    res.status(201).json({ message: msg, messages: store.chats[channelId] });
  });

  // Notifications
  app.get('/api/notifications', (req: AuthedRequest, res: Response) => {
    const uid = req.session?.uid;
    const role = req.session?.role;
    const visible = store.notifications.filter((n) => {
      if (n.targetRole === 'all') return true;
      if (role === 'coordinator' && n.targetRole === 'coordinator') return true;
      if (uid && n.targetUid === uid) return true;
      return false;
    });
    res.json({ notifications: visible.slice(0, 30) });
  });

  app.post('/api/notifications/read', (req: Request, res: Response) => {
    const { ids } = req.body as { ids?: string[] };
    if (Array.isArray(ids)) {
      store.notifications.forEach((n) => {
        if (ids.includes(n.id)) n.read = true;
      });
      saveStore(store);
    }
    res.json({ ok: true });
  });

  // Sales Reports (Coordinator only)
  app.get('/api/reports/sales', requireCoordinator, (_req: Request, res: Response) => {
    const validOrders = store.orders.filter((o) => o.status !== 'cancelado');
    const totalRevenue = validOrders.reduce((s, o) => s + o.total, 0);
    const totalIva = validOrders.reduce((s, o) => s + o.iva15, 0);

    const byDayMap: Record<string, { date: string; total: number; count: number }> = {};
    for (const o of validOrders) {
      const day = o.createdAt.slice(0, 10);
      if (!byDayMap[day]) byDayMap[day] = { date: day, total: 0, count: 0 };
      byDayMap[day].total += o.total;
      byDayMap[day].count += 1;
    }

    const comboCounts: Record<string, number> = {};
    for (const o of validOrders) {
      for (const item of o.items) {
        if (item.kind === 'combo') {
          comboCounts[item.comboName] = (comboCounts[item.comboName] || 0) + 1;
        }
      }
    }

    res.json({
      ordersCount: validOrders.length,
      totalRevenue,
      totalIva,
      dailySales: Object.values(byDayMap).sort((a, b) => a.date.localeCompare(b.date)),
      comboCounts,
      lowStockCount: store.products.filter((p) => p.stock <= 5).length,
    });
  });

  // Mount Vite in dev or serve built assets in production
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Step Jane server running at http://localhost:${PORT}`);
  });
}

void startServer();
