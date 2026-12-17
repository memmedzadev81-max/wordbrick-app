import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { routes, healthPayload, checkRateLimit, RATE_LIMIT_MESSAGE } from './api/routes.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;
// "npm start" serveri --prod bayrağı ilə işə salır ki, Windows-da da istehsal rejimi işləsin
const IS_PRODUCTION = process.env.NODE_ENV === 'production' || process.argv.includes('--prod');

app.use(express.json({ limit: '1mb' }));

// AI sorğuları üçün limit (ətraflı: api/routes.ts)
app.use('/api/gemini', (req, res, next) => {
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  if (!checkRateLimit(ip)) {
    return res.status(429).json({ error: RATE_LIMIT_MESSAGE });
  }
  next();
});

// Health check endpoint
app.get('/api/health', (_req, res) => {
  res.json(healthPayload());
});

// Bütün AI marşrutlarını api/routes.ts faylından qoşuruq
for (const [routePath, handler] of Object.entries(routes)) {
  app.post(routePath, (req, res) => {
    void handler(req, res);
  });
}

// Serve frontend in dev or prod
async function startServer() {
  const httpServer = http.createServer(app);

  if (!IS_PRODUCTION) {
    const { createServer: createViteServer } = await import('vite');
    const disableHmr = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        hmr: disableHmr ? false : { server: httpServer },
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(__dirname, 'dist')));
    app.get('*', (req, res) => {
      res.sendFile(path.join(__dirname, 'dist', 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`WordBrick server running at http://localhost:${PORT}`);
  });
}

startServer();
