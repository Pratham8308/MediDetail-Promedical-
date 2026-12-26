import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import {
  bulkSaveDoctors,
  createVisit,
  deleteDoctor,
  deleteProduct,
  getUserCrmData,
  replaceAllUserCrmData,
  upsertDoctor,
  upsertProduct,
} from './src/db/crm.ts';
import type { Doctor, MedicalProduct, VisitLog } from './src/types/index.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '100mb' }));

  // Authenticated CRM API routes
  app.get('/api/crm/bootstrap', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const data = await getUserCrmData(uid);
      const isEmpty =
        data.doctors.length === 0 &&
        data.products.length === 0 &&
        data.visits.length === 0;
      res.json({ ...data, isEmpty });
    } catch (error: any) {
      console.error('GET /api/crm/bootstrap error:', error);
      res.status(500).json({ error: error.message || 'Failed to load account data' });
    }
  });

  app.post('/api/crm/seed', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const existing = await getUserCrmData(uid);
      const isEmpty =
        existing.doctors.length === 0 &&
        existing.products.length === 0 &&
        existing.visits.length === 0;

      if (!isEmpty) {
        res.json({ ...existing, isEmpty: false });
        return;
      }

      const body = req.body as {
        doctors?: Doctor[];
        products?: MedicalProduct[];
        visits?: VisitLog[];
      };

      await replaceAllUserCrmData(uid, {
        doctors: Array.isArray(body.doctors) ? body.doctors : [],
        products: Array.isArray(body.products) ? body.products : [],
        visits: Array.isArray(body.visits) ? body.visits : [],
      });

      const seeded = await getUserCrmData(uid);
      res.json({ ...seeded, isEmpty: false });
    } catch (error: any) {
      console.error('POST /api/crm/seed error:', error);
      res.status(500).json({ error: error.message || 'Failed to initialize account data' });
    }
  });

  app.post('/api/crm/restore', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const body = req.body as {
        doctors?: Doctor[];
        products?: MedicalProduct[];
        visits?: VisitLog[];
      };

      await replaceAllUserCrmData(uid, {
        doctors: Array.isArray(body.doctors) ? body.doctors : [],
        products: Array.isArray(body.products) ? body.products : [],
        visits: Array.isArray(body.visits) ? body.visits : [],
      });

      res.json({ ok: true });
    } catch (error: any) {
      console.error('POST /api/crm/restore error:', error);
      res.status(500).json({ error: error.message || 'Failed to restore data' });
    }
  });

  app.post('/api/doctors', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const saved = await upsertDoctor(uid, req.body as Doctor);
      res.status(201).json(saved);
    } catch (error: any) {
      console.error('POST /api/doctors error:', error);
      res.status(500).json({ error: error.message || 'Failed to save doctor' });
    }
  });

  app.put('/api/doctors/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const payload = { ...(req.body as Doctor), id: String(req.params.id) };
      const saved = await upsertDoctor(uid, payload);
      res.json(saved);
    } catch (error: any) {
      console.error('PUT /api/doctors/:id error:', error);
      res.status(500).json({ error: error.message || 'Failed to update doctor' });
    }
  });

  app.delete('/api/doctors/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      await deleteDoctor(uid, String(req.params.id));
      res.json({ ok: true });
    } catch (error: any) {
      console.error('DELETE /api/doctors/:id error:', error);
      res.status(500).json({ error: error.message || 'Failed to delete doctor' });
    }
  });

  app.post('/api/doctors/import', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const body = req.body as { doctors?: Doctor[]; replaceAll?: boolean };
      await bulkSaveDoctors(
        uid,
        Array.isArray(body.doctors) ? body.doctors : [],
        Boolean(body.replaceAll)
      );
      res.json({ ok: true });
    } catch (error: any) {
      console.error('POST /api/doctors/import error:', error);
      res.status(500).json({ error: error.message || 'Failed to import doctors' });
    }
  });

  app.post('/api/products', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const saved = await upsertProduct(uid, req.body as MedicalProduct);
      res.status(201).json(saved);
    } catch (error: any) {
      console.error('POST /api/products error:', error);
      res.status(500).json({ error: error.message || 'Failed to save product' });
    }
  });

  app.put('/api/products/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const payload = { ...(req.body as MedicalProduct), id: String(req.params.id) };
      const saved = await upsertProduct(uid, payload);
      res.json(saved);
    } catch (error: any) {
      console.error('PUT /api/products/:id error:', error);
      res.status(500).json({ error: error.message || 'Failed to update product' });
    }
  });

  app.delete('/api/products/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      await deleteProduct(uid, String(req.params.id));
      res.json({ ok: true });
    } catch (error: any) {
      console.error('DELETE /api/products/:id error:', error);
      res.status(500).json({ error: error.message || 'Failed to delete product' });
    }
  });

  app.post('/api/visits', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const saved = await createVisit(uid, req.body as VisitLog);
      res.status(201).json(saved);
    } catch (error: any) {
      console.error('POST /api/visits error:', error);
      res.status(500).json({ error: error.message || 'Failed to save visit' });
    }
  });

  // Serve Android APK files directly from public/ with proper MIME type and no-cache headers
  app.get('/:apkName', (req, res, next) => {
    const rawName = String(req.params.apkName || '');
    if (!/^[a-zA-Z0-9._-]+\.apk$/.test(rawName)) {
      next();
      return;
    }
    const safeName = path.basename(rawName);
    const apkPath = path.join(__dirname, 'public', safeName);
    res.setHeader('Content-Type', 'application/vnd.android.package-archive');
    res.setHeader('Content-Disposition', `attachment; filename="${safeName}"`);
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.sendFile(apkPath, (err) => {
      if (err) {
        if (!res.headersSent) {
          res.status(404).send('APK not found');
        }
      }
    });
  });

  // Frontend serving (Vite dev middleware in development, static dist in production)
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MediDetail Pro server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
