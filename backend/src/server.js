import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { authRouter } from './routes/auth.js';
import { timeEntriesRouter } from './routes/timeEntries.js';
import { timeUpdateRequestsRouter } from './routes/timeUpdateRequests.js';
import { usersRouter } from './routes/users.js';
import { settingsRouter } from './routes/settings.js';

const app = express();
app.use(cors());
app.use(express.json());

// Cloudflare Tunnel's path-prefix ingress rule forwards the full original
// path (it doesn't strip the matched prefix), so in production this needs
// to be set to whatever prefix the tunnel route uses, e.g. /timelog/api.
const basePath = process.env.BASE_PATH || '';
const router = express.Router();

router.get('/health', (_req, res) => res.json({ ok: true }));

router.use('/api/auth', authRouter);
router.use('/api/entities/TimeEntry', timeEntriesRouter);
router.use('/api/entities/TimeUpdateRequest', timeUpdateRequestsRouter);
router.use('/api/entities/User', usersRouter);
router.use('/api/entities/Settings', settingsRouter);

app.use(basePath, router);

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: 'internal_error' });
});

const port = Number(process.env.PORT) || 8787;
app.listen(port, () => console.log(`ChronoFlow backend listening on :${port}`));
