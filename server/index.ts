import { fileURLToPath } from 'node:url';
import express from 'express';
import cookieParser from 'cookie-parser';
import multer from 'multer';
import { memoryStore } from './store/memoryStore.js';
import { extractBottleFromImage } from './lib/extractor.js';
import { toPublicFeed } from './lib/feed.js';
import { generateWebhookSecret } from './lib/webhook.js';
import { dispatchWebhook } from './lib/webhookDelivery.js';
import type { DropStatus } from './types.js';
import { DEMO_SLUG } from './lib/demoSeed.js';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024 },
});

const SESSION_COOKIE = 'shelfdrop_session';

function getToken(req: express.Request): string | undefined {
  const auth = req.headers.authorization;
  if (auth?.startsWith('Bearer ')) return auth.slice(7);
  return req.cookies?.[SESSION_COOKIE];
}

export function createApp() {
  const app = express();
  app.set('trust proxy', 4);
  app.use(cookieParser());
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'shelfdrop', version: '0.1.0-alpha' });
  });

  app.post('/api/auth/sign-up', (req, res) => {
    const { email, password } = req.body as { email?: string; password?: string };
    if (!email?.includes('@') || !password || password.length < 6) {
      res.status(400).json({ error: 'Valid email and password (6+ chars) required.' });
      return;
    }
    const result = memoryStore.signUp(email, password);
    if ('error' in result) {
      res.status(409).json({ error: result.error });
      return;
    }
    res.status(201).json({ user: result.user });
  });

  app.post('/api/auth/sign-in', (req, res) => {
    const { email, password } = req.body as { email?: string; password?: string };
    if (!email || !password) {
      res.status(400).json({ error: 'Email and password required.' });
      return;
    }
    const result = memoryStore.signIn(email, password);
    if ('error' in result) {
      res.status(401).json({ error: result.error });
      return;
    }
    res.cookie(SESSION_COOKIE, result.token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
    res.json({ user: result.user, token: result.token });
  });

  app.post('/api/auth/sign-out', (req, res) => {
    const token = getToken(req);
    if (token) memoryStore.signOut(token);
    res.clearCookie(SESSION_COOKIE);
    res.json({ ok: true });
  });

  app.get('/api/auth/me', (req, res) => {
    const user = memoryStore.sessionUser(getToken(req));
    if (!user) {
      res.status(401).json({ error: 'Not signed in' });
      return;
    }
    res.json({ user });
  });

  app.get('/api/stores/:slug', (req, res) => {
    const store = memoryStore.getStoreBySlug(req.params.slug);
    if (!store) {
      res.status(404).json({ error: 'Store not found' });
      return;
    }
    const drops = memoryStore.listDropsForStore(store.id);
    res.json({ store, drops });
  });

  app.get('/api/stores/:slug/drops.json', (req, res) => {
    const store = memoryStore.getStoreBySlug(req.params.slug);
    if (!store) {
      res.status(404).json({ error: 'Store not found' });
      return;
    }
    const drops = memoryStore.listDropsForStore(store.id);
    res.setHeader('cache-control', 'public, max-age=30');
    res.json(toPublicFeed(store, drops));
  });

  app.get('/api/me/stores', (req, res) => {
    const user = memoryStore.sessionUser(getToken(req));
    if (!user) {
      res.status(401).json({ error: 'Sign in required' });
      return;
    }
    res.json({ stores: memoryStore.listStoresForOwner(user.id) });
  });

  app.post('/api/me/stores', (req, res) => {
    const user = memoryStore.sessionUser(getToken(req));
    if (!user) {
      res.status(401).json({ error: 'Sign in required' });
      return;
    }
    const body = req.body as {
      name?: string;
      slug?: string;
      city?: string;
      state?: string;
      address?: string;
      hours?: string;
      accentColor?: string;
    };
    const slug = (body.slug ?? '')
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '');
    if (!body.name || !slug) {
      res.status(400).json({ error: 'Store name and slug required' });
      return;
    }
    if (memoryStore.getStoreBySlug(slug)) {
      res.status(409).json({ error: 'Slug already taken' });
      return;
    }
    const store = memoryStore.createStore({
      ownerId: user.id,
      name: body.name,
      slug,
      city: body.city ?? '',
      state: body.state ?? '',
      address: body.address ?? '',
      hours: body.hours ?? '',
      accentColor: body.accentColor ?? '#D98A2B',
      webhookUrl: null,
      webhookSecret: null,
    });
    res.status(201).json({ store });
  });

  app.patch('/api/me/stores/:storeId', (req, res) => {
    const user = memoryStore.sessionUser(getToken(req));
    const store = memoryStore.getStoreById(req.params.storeId);
    if (!store) {
      res.status(404).json({ error: 'Store not found' });
      return;
    }
    if (!memoryStore.canManageStore(user?.id ?? null, store)) {
      res.status(403).json({ error: 'Forbidden' });
      return;
    }
    const patch = req.body as Partial<{
      name: string;
      city: string;
      state: string;
      address: string;
      hours: string;
      accentColor: string;
      webhookUrl: string | null;
    }>;
    let webhookSecret = store.webhookSecret;
    if (patch.webhookUrl !== undefined && patch.webhookUrl && !store.webhookSecret) {
      webhookSecret = generateWebhookSecret();
    }
    const updated = memoryStore.updateStore(store.id, {
      ...patch,
      webhookSecret: patch.webhookUrl === '' ? null : webhookSecret,
      webhookUrl: patch.webhookUrl === '' ? null : patch.webhookUrl ?? store.webhookUrl,
    });
    res.json({ store: updated });
  });

  app.post('/api/me/stores/:storeId/rotate-webhook-secret', (req, res) => {
    const user = memoryStore.sessionUser(getToken(req));
    const store = memoryStore.getStoreById(req.params.storeId);
    if (!store || !memoryStore.canManageStore(user?.id ?? null, store)) {
      res.status(403).json({ error: 'Forbidden' });
      return;
    }
    const secret = generateWebhookSecret();
    const updated = memoryStore.updateStore(store.id, { webhookSecret: secret });
    res.json({ webhookSecret: secret, store: updated });
  });

  app.get('/api/me/stores/:storeId/webhook-deliveries', (req, res) => {
    const user = memoryStore.sessionUser(getToken(req));
    const store = memoryStore.getStoreById(req.params.storeId);
    if (!store || !memoryStore.canManageStore(user?.id ?? null, store)) {
      res.status(403).json({ error: 'Forbidden' });
      return;
    }
    res.json({ deliveries: memoryStore.listWebhookDeliveries(store.id) });
  });

  app.post('/api/me/stores/:storeId/webhook-test', async (req, res) => {
    const user = memoryStore.sessionUser(getToken(req));
    const store = memoryStore.getStoreById(req.params.storeId);
    if (!store || !memoryStore.canManageStore(user?.id ?? null, store)) {
      res.status(403).json({ error: 'Forbidden' });
      return;
    }
    if (!store.webhookUrl) {
      res.status(400).json({ error: 'Configure a webhook URL first' });
      return;
    }
    const drops = memoryStore.listDropsForStore(store.id);
    const drop = drops[0];
    if (!drop) {
      res.status(400).json({ error: 'Add at least one drop to test webhooks' });
      return;
    }
    await dispatchWebhook(store, 'drop.published', drop);
    res.json({ ok: true, deliveries: memoryStore.listWebhookDeliveries(store.id) });
  });

  app.post('/api/me/stores/:storeId/drops', async (req, res) => {
    const user = memoryStore.sessionUser(getToken(req));
    const store = memoryStore.getStoreById(req.params.storeId);
    if (!store || !memoryStore.canManageStore(user?.id ?? null, store)) {
      res.status(403).json({ error: 'Forbidden' });
      return;
    }
    const body = req.body as {
      bottleName?: string;
      distillery?: string;
      style?: string;
      proof?: string;
      ageStatement?: string;
      priceCents?: number;
      status?: DropStatus;
    };
    if (!body.bottleName) {
      res.status(400).json({ error: 'bottleName required' });
      return;
    }
    const drop = memoryStore.createDrop(
      store.id,
      {
        bottleName: body.bottleName,
        distillery: body.distillery ?? '',
        style: body.style ?? 'Spirits',
        proof: body.proof ?? '',
        ageStatement: body.ageStatement ?? 'NAS',
        priceCents: body.priceCents ?? 0,
      },
      body.status ?? 'in_stock',
    );
    void dispatchWebhook(store, 'drop.published', drop);
    res.status(201).json({ drop });
  });

  app.patch('/api/me/drops/:dropId/status', async (req, res) => {
    const user = memoryStore.sessionUser(getToken(req));
    const drop = memoryStore.getDrop(req.params.dropId);
    if (!drop) {
      res.status(404).json({ error: 'Drop not found' });
      return;
    }
    const store = memoryStore.getStoreById(drop.storeId);
    if (!store || !memoryStore.canManageStore(user?.id ?? null, store)) {
      res.status(403).json({ error: 'Forbidden' });
      return;
    }
    const { status } = req.body as { status?: DropStatus };
    if (!status || !['in_stock', 'low_stock', 'sold_out'].includes(status)) {
      res.status(400).json({ error: 'Invalid status' });
      return;
    }
    const updated = memoryStore.setDropStatus(drop.id, status);
    if (updated) void dispatchWebhook(store, 'drop.status_changed', updated);
    res.json({ drop: updated });
  });

  app.post('/api/demo/reset', (_req, res) => {
    memoryStore.resetDemoDrops();
    res.json({ ok: true, slug: DEMO_SLUG });
  });

  app.post('/api/extract', upload.single('photo'), async (req, res) => {
    const file = req.file;
    if (!file) {
      res.status(400).json({ error: 'photo file required' });
      return;
    }
    const result = await extractBottleFromImage(
      file.buffer,
      file.mimetype,
      file.originalname,
    );
    res.json(result);
  });

  return app;
}

const app = createApp();
const host = process.env.HOST ?? '127.0.0.1';
const port = Number(process.env.PORT ?? 3001);

const isMain =
  process.argv[1] === fileURLToPath(import.meta.url) ||
  Boolean(process.env.AWS_LAMBDA_HTTP_ENDPOINT);

if (isMain && !process.env.VITEST) {
  app.listen(port, host, () => {
    console.info(`[shelfdrop-api] listening on http://${host}:${port}`);
  });
}

export default app;