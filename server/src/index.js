import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import { ZodError } from 'zod';
import { api } from './routes.js';
import { scheduleMorningReminder } from './push.js';

const app = express();
const port = Number(process.env.PORT) || 4000;

app.use(cors({ origin: process.env.CLIENT_ORIGIN || true }));
app.use(express.json());

app.get('/health', (_req, res) => res.json({ ok: true }));
app.use('/api', api);

// In production, serve the built PWA from ../client/dist.
const clientDist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../client/dist');
app.use(express.static(clientDist));
app.get(/^\/(?!api|health).*/, (_req, res, next) =>
  res.sendFile(path.join(clientDist, 'index.html'), (err) => err && next()),
);

// Errors
app.use((err, _req, res, _next) => {
  if (err instanceof ZodError) return res.status(400).json({ error: 'Invalid request', issues: err.issues });
  if (err.code === 'P2025') return res.status(404).json({ error: 'Not found' });
  console.error(err);
  res.status(err.status || 500).json({ error: err.message || 'Server error' });
});

app.listen(port, () => {
  console.log(`FitTrack API on http://localhost:${port}`);
  scheduleMorningReminder();
});
