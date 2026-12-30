import { fileURLToPath } from 'node:url';
import express from 'express';
import cookieParser from 'cookie-parser';
import multer from 'multer';
import { extractBottleFromImage, ExtractError } from './lib/extractor.js';
import { assertExtractUpload, checkExtractRateLimit } from './lib/extractGuard.js';
import {
  assertDemoPublishFields,
  checkDemoPublishRate,
  checkDemoResetRate,
  checkDemoToggleRate,
} from './lib/demoGuard.js';
import {
  clientIpFromXForwardedFor,
  getClientIp,
  hashIpForDiagnostics,
  splitXForwardedFor,
  trustProxyHops,
} from './lib/clientIp.js';
import { createClientFromEnv } from '@aws-amplifygen3/backend-client-js';
import { fromNodeProviderChain } from '@aws-sdk/credential-providers';
import { hashClientIdentity } from './lib/rateLimit.js';
import { isHttpError, ServiceUnavailableError } from './lib/serviceErrors.js';
import { validateDropFields, validateStoreCreate, validateStorePatch } from './lib/validateInput.js';
import { toPublicFeed } from './lib/feed.js';
import { generateWebhookSecret } from './lib/webhook.js';
import { dispatchWebhook } from './lib/webhookDelivery.js';
import {
  canChangeDropStatus,
  canCreateDrop,
  canEditStoreSettings,
  canManagePrivateStoreDrops,
} from './lib/ownership.js';
import { resolveAuthUser } from './lib/authSession.js';
import { toOwnerStore, toPublicDrop, toPublicStore } from './lib/publicFields.js';
import { assertSafeWebhookUrl } from './lib/webhookUrl.js';
import type { DropStatus } from './types.js';
import { DEMO_SLUG } from './lib/demoSeed.js';
import { getShelfStore, initShelfStore } from './store/shelfStore.js';
import type { ShelfStore } from './store/shelfStore.js';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

async function shelf(): Promise<ShelfStore> {
  return getShelfStore();
}

export function createApp() {
  const app = express();
  app.set('trust proxy', trustProxyHops());
  app.use(cookieParser());
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'shelfdrop', version: '0.1.0-alpha' });
  });

  async function clientIdentityDiag(req: express.Request, res: express.Response) {
    if (process.env.SHELFDROP_RATE_LIMIT_DIAG !== '1') {
      res.status(404).json({ error: 'not_found' });
      return;
    }
    const xffRaw = typeof req.headers['x-forwarded-for'] === 'string' ? req.headers['x-forwarded-for'] : '';
    const parts = xffRaw ? splitXForwardedFor(xffRaw) : [];
    const resolved = getClientIp(req);
    const socket = req.socket?.remoteAddress?.replace(/^::ffff:/, '') ?? '';
    let rateCounterSummary: unknown = null;
    if (process.env.AMPLIFY_BACKEND_URL) {
      try {
        const admin = createClientFromEnv({ awsCredentialsProvider: fromNodeProviderChain() });
        const { data, error } = await admin
          .from('shelfdrop_rate_counters')
          .select('scope,bucket_id,count,window_key');
        if (error) rateCounterSummary = { error: error.message };
        else {
          rateCounterSummary = (data ?? []).map((row) => ({
            scope: row.scope,
            bucketIdPrefix: String(row.bucket_id).slice(0, 8),
            count: row.count,
            windowKey: row.window_key,
          }));
        }
      } catch (e) {
        rateCounterSummary = { error: e instanceof Error ? e.message : String(e) };
      }
    }
    res.json({
      method: req.method,
      trustHops: trustProxyHops(),
      hasCloudFrontViewer: typeof req.headers['cloudfront-viewer-address'] === 'string',
      xffPartCount: parts.length,
      xffTailHashes: parts.slice(-5).map((p) => hashIpForDiagnostics(p)),
      resolvedIdentityHash: hashClientIdentity(resolved),
      resolvedIdentityStableAcrossForgedPrefix:
        parts.length >= 4
          ? hashClientIdentity(clientIpFromXForwardedFor(xffRaw) ?? '')
          : null,
      socketHash: hashIpForDiagnostics(socket),
      reqIpHash: hashIpForDiagnostics(req.ip ?? ''),
      rateCounterSummary,
    });
  }

  /** Preview-only: hashed header chain diagnostics (set SHELFDROP_RATE_LIMIT_DIAG=1). */
  app.get('/api/_diag/client-identity', async (req, res) => {
    if (process.env.SHELFDROP_RATE_LIMIT_DIAG !== '1') {
      res.status(404).json({ error: 'not_found' });
      return;
    }
    await clientIdentityDiag(req, res);
  });

  app.post('/api/_diag/client-identity', async (req, res) => {
    if (process.env.SHELFDROP_RATE_LIMIT_DIAG !== '1') {
      res.status(404).json({ error: 'not_found' });
      return;
    }
    await clientIdentityDiag(req, res);
  });

  app.use(async (_req, _res, next) => {
    try {
      await initShelfStore();
      next();
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/public-config', (_req, res) => {
    const backendUrl = process.env.AMPLIFY_BACKEND_URL;
    const publishableKey = process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY;
    if (!backendUrl || !publishableKey) {
      res.status(503).json({ error: 'Backend auth is not configured on this host.' });
      return;
    }
    res.json({ backendUrl, publishableKey });
  });

  app.get('/api/auth/me', async (req, res) => {
    const user = await resolveAuthUser(req);
    if (!user) {
      res.status(401).json({ error: 'Not signed in' });
      return;
    }
    res.json({ user });
  });

  app.get('/api/stores/:slug', async (req, res, next) => {
    try {
      const store = await (await shelf()).getStoreBySlug(req.params.slug);
      if (!store) {
        res.status(404).json({ error: 'Store not found' });
        return;
      }
      const drops = await (await shelf()).listDropsForStore(store.id);
      res.json({ store: toPublicStore(store), drops: drops.map(toPublicDrop) });
    } catch (e) {
      next(e);
    }
  });

  app.get('/api/stores/:slug/drops.json', async (req, res, next) => {
    try {
      const store = await (await shelf()).getStoreBySlug(req.params.slug);
      if (!store) {
        res.status(404).json({ error: 'Store not found' });
        return;
      }
      const drops = await (await shelf()).listDropsForStore(store.id);
      res.setHeader('cache-control', 'public, max-age=30');
      res.json(toPublicFeed(store, drops));
    } catch (e) {
      next(e);
    }
  });

  app.get('/api/me/stores', async (req, res, next) => {
    try {
      const user = await resolveAuthUser(req);
      if (!user) {
        res.status(401).json({ error: 'Sign in required' });
        return;
      }
      const stores = await (await shelf()).listStoresForOwner(user.id);
      res.json({ stores: stores.map(toOwnerStore) });
    } catch (e) {
      next(e);
    }
  });

  app.post('/api/me/stores', async (req, res, next) => {
    try {
      const user = await resolveAuthUser(req);
      if (!user) {
        res.status(401).json({ error: 'Sign in required' });
        return;
      }
      const validated = validateStoreCreate(
        req.body as {
          name?: string;
          slug?: string;
          city?: string;
          state?: string;
          address?: string;
          hours?: string;
          accentColor?: string;
        },
      );
      if (await (await shelf()).getStoreBySlug(validated.slug)) {
        res.status(409).json({ error: 'Slug already taken' });
        return;
      }
      const store = await (await shelf()).createStore({
        ownerId: user.id,
        name: validated.name,
        slug: validated.slug,
        city: validated.city,
        state: validated.state,
        address: validated.address,
        hours: validated.hours,
        accentColor: validated.accentColor,
        webhookUrl: null,
        webhookSecret: null,
      });
      res.status(201).json({ store: toOwnerStore(store) });
    } catch (e) {
      next(e);
    }
  });

  app.patch('/api/me/stores/:storeId', async (req, res, next) => {
    try {
      const user = await resolveAuthUser(req);
      const store = await (await shelf()).getStoreById(req.params.storeId);
      if (!store) {
        res.status(404).json({ error: 'Store not found' });
        return;
      }
      if (!canEditStoreSettings(user?.id ?? null, store)) {
        res.status(403).json({ error: 'Forbidden' });
        return;
      }
      const patch = validateStorePatch(
        req.body as Partial<{
          name: string;
          city: string;
          state: string;
          address: string;
          hours: string;
          accentColor: string;
        }>,
      ) as Partial<{
        name: string;
        city: string;
        state: string;
        address: string;
        hours: string;
        accentColor: string;
        webhookUrl: string | null;
      }>;
      const webhookPatch = req.body as { webhookUrl?: string | null };
      let webhookUrl = store.webhookUrl;
      if (webhookPatch.webhookUrl !== undefined) {
        if (webhookPatch.webhookUrl === '' || webhookPatch.webhookUrl === null) {
          webhookUrl = null;
        } else {
          webhookUrl = await assertSafeWebhookUrl(webhookPatch.webhookUrl);
        }
      }
      let webhookSecret = store.webhookSecret;
      if (webhookUrl && !webhookSecret) {
        webhookSecret = generateWebhookSecret();
      }
      if (!webhookUrl) {
        webhookSecret = null;
      }
      const updated = await (await shelf()).updateStore(store.id, {
        name: patch.name,
        city: patch.city,
        state: patch.state,
        address: patch.address,
        hours: patch.hours,
        accentColor: patch.accentColor,
        webhookUrl,
        webhookSecret,
      });
      res.json({ store: toOwnerStore(updated!) });
    } catch (e) {
      next(e);
    }
  });

  app.post('/api/me/stores/:storeId/rotate-webhook-secret', async (req, res, next) => {
    try {
      const user = await resolveAuthUser(req);
      const store = await (await shelf()).getStoreById(req.params.storeId);
      if (!store || !canEditStoreSettings(user?.id ?? null, store)) {
        res.status(403).json({ error: 'Forbidden' });
        return;
      }
      const secret = generateWebhookSecret();
      const updated = await (await shelf()).updateStore(store.id, { webhookSecret: secret });
      res.json({ webhookSecret: secret, store: toOwnerStore(updated!) });
    } catch (e) {
      next(e);
    }
  });

  app.get('/api/me/stores/:storeId/webhook-deliveries', async (req, res, next) => {
    try {
      const user = await resolveAuthUser(req);
      const store = await (await shelf()).getStoreById(req.params.storeId);
      if (!store || !canEditStoreSettings(user?.id ?? null, store)) {
        res.status(403).json({ error: 'Forbidden' });
        return;
      }
      const deliveries = await (await shelf()).listWebhookDeliveries(store.id);
      res.json({ deliveries });
    } catch (e) {
      next(e);
    }
  });

  app.post('/api/me/stores/:storeId/webhook-test', async (req, res, next) => {
    try {
      const user = await resolveAuthUser(req);
      const store = await (await shelf()).getStoreById(req.params.storeId);
      if (!store || !canEditStoreSettings(user?.id ?? null, store)) {
        res.status(403).json({ error: 'Forbidden' });
        return;
      }
      if (!store.webhookUrl) {
        res.status(400).json({ error: 'Configure a webhook URL first' });
        return;
      }
      await assertSafeWebhookUrl(store.webhookUrl);
      const drops = await (await shelf()).listDropsForStore(store.id);
      const drop = drops[0];
      if (!drop) {
        res.status(400).json({ error: 'Add at least one drop to test webhooks' });
        return;
      }
      await dispatchWebhook(store, 'drop.published', drop);
      const deliveries = await (await shelf()).listWebhookDeliveries(store.id);
      res.json({ ok: true, deliveries });
    } catch (e) {
      next(e);
    }
  });

  app.post('/api/me/stores/:storeId/drops', async (req, res, next) => {
    try {
      const user = await resolveAuthUser(req);
      const store = await (await shelf()).getStoreById(req.params.storeId);
      if (!store) {
        res.status(404).json({ error: 'Store not found' });
        return;
      }
      if (!canCreateDrop(user?.id ?? null, store)) {
        res.status(403).json({ error: 'Forbidden' });
        return;
      }
      const body = req.body as {
        bottleName?: string;
        distillery?: string;
        style?: string;
        proof?: string;
        ageStatement?: string;
        priceCents?: number | null;
        status?: DropStatus;
      };
      const clientIp = getClientIp(req);
      if (store.isDemo) {
        await checkDemoPublishRate(clientIp);
        assertDemoPublishFields(body);
      }
      const fields = validateDropFields(body, { requireName: !store.isDemo });
      const drop = await (await shelf()).createDrop(
        store.id,
        {
          bottleName: fields.bottleName,
          distillery: fields.distillery,
          style: fields.style,
          proof: fields.proof,
          ageStatement: fields.ageStatement,
          priceCents: fields.priceCents,
        },
        fields.status ?? body.status ?? 'in_stock',
      );
      if (!store.isDemo) void dispatchWebhook(store, 'drop.published', drop);
      res.status(201).json({ drop });
    } catch (e) {
      next(e);
    }
  });

  app.patch('/api/me/drops/:dropId/status', async (req, res, next) => {
    try {
      const user = await resolveAuthUser(req);
      const drop = await (await shelf()).getDrop(req.params.dropId);
      if (!drop) {
        res.status(404).json({ error: 'Drop not found' });
        return;
      }
      const store = await (await shelf()).getStoreById(drop.storeId);
      if (!store || !canChangeDropStatus(user?.id ?? null, store)) {
        res.status(403).json({ error: 'Forbidden' });
        return;
      }
      if (store.isDemo) {
        await checkDemoToggleRate(getClientIp(req));
      }
      const { status } = req.body as { status?: DropStatus };
      if (!status || !['in_stock', 'low_stock', 'sold_out'].includes(status)) {
        res.status(400).json({ error: 'Invalid status' });
        return;
      }
      const updated = await (await shelf()).setDropStatus(drop.id, status);
      if (updated && !store.isDemo) void dispatchWebhook(store, 'drop.status_changed', updated);
      res.json({ drop: updated });
    } catch (e) {
      next(e);
    }
  });

  app.patch('/api/me/drops/:dropId', async (req, res, next) => {
    try {
      const user = await resolveAuthUser(req);
      const drop = await (await shelf()).getDrop(req.params.dropId);
      if (!drop) {
        res.status(404).json({ error: 'Drop not found' });
        return;
      }
      const store = await (await shelf()).getStoreById(drop.storeId);
      if (!store || !canManagePrivateStoreDrops(user?.id ?? null, store)) {
        res.status(403).json({ error: 'Forbidden' });
        return;
      }
      const fields = validateDropFields(req.body as Record<string, unknown>, {
        requireName: true,
      });
      const updated = await (await shelf()).updateDrop(drop.id, {
        bottleName: fields.bottleName,
        distillery: fields.distillery,
        style: fields.style,
        proof: fields.proof,
        ageStatement: fields.ageStatement,
        priceCents: fields.priceCents,
        ...(fields.status ? { status: fields.status } : {}),
      });
      if (!updated) {
        res.status(404).json({ error: 'Drop not found' });
        return;
      }
      void dispatchWebhook(store, 'drop.updated', updated);
      res.json({ drop: updated });
    } catch (e) {
      next(e);
    }
  });

  app.delete('/api/me/drops/:dropId', async (req, res, next) => {
    try {
      const user = await resolveAuthUser(req);
      const drop = await (await shelf()).getDrop(req.params.dropId);
      if (!drop) {
        res.status(404).json({ error: 'Drop not found' });
        return;
      }
      const store = await (await shelf()).getStoreById(drop.storeId);
      if (!store || !canManagePrivateStoreDrops(user?.id ?? null, store)) {
        res.status(403).json({ error: 'Forbidden' });
        return;
      }
      const snapshot = { ...drop };
      const removed = await (await shelf()).deleteDrop(drop.id);
      if (!removed) {
        res.status(404).json({ error: 'Drop not found' });
        return;
      }
      void dispatchWebhook(store, 'drop.deleted', snapshot);
      res.json({ ok: true });
    } catch (e) {
      next(e);
    }
  });

  app.post('/api/demo/reset', async (req, res, next) => {
    try {
      await checkDemoResetRate(getClientIp(req));
      await (await shelf()).resetDemoDrops();
      res.json({ ok: true, slug: DEMO_SLUG });
    } catch (e) {
      next(e);
    }
  });

  app.post('/api/extract', upload.single('photo'), async (req, res) => {
    try {
      await checkExtractRateLimit(getClientIp(req));
      const file = req.file;
      if (!file) {
        res.status(400).json({ error: 'photo file required', code: 'missing_file' });
        return;
      }
      assertExtractUpload(file);
      const result = await extractBottleFromImage(
        file.buffer,
        file.mimetype,
        file.originalname,
      );
      if ('noBottle' in result && result.noBottle) {
        res.status(422).json({
          error:
            'No whiskey or spirits bottle or shelf tag found in this photo. Try a closer shot of the label.',
          code: 'no_bottle',
          source: result.source,
        });
        return;
      }
      res.json(result);
    } catch (err) {
      const status =
        err && typeof err === 'object' && 'status' in err && typeof err.status === 'number'
          ? err.status
          : err instanceof ExtractError
            ? 503
            : 500;
      const code =
        err && typeof err === 'object' && 'code' in err && typeof err.code === 'string'
          ? err.code
          : err instanceof ExtractError
            ? err.code
            : 'server_error';
      const message =
        err instanceof Error ? err.message : 'Photo read failed. Try again or enter details by hand.';
      if (!(err instanceof ExtractError) && status >= 500) {
        console.error('[extract] route error:', err);
      }
      res.status(status).json({ error: message, code });
    }
  });

  app.use(
    (
      err: unknown,
      _req: express.Request,
      res: express.Response,
      _next: express.NextFunction,
    ) => {
      if (err instanceof ServiceUnavailableError) {
        res.status(503).json({ error: err.message, code: err.code });
        return;
      }
      if (isHttpError(err)) {
        res.status(err.status).json({
          error: err.message,
          code: 'code' in err && err.code ? err.code : 'request_error',
        });
        return;
      }
      console.error('[api] unhandled', err);
      res.status(500).json({ error: 'Server error' });
    },
  );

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