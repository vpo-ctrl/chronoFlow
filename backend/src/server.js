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

app.get('/health', (_req, res) => res.json({ ok: true }));

app.use('/api/auth', authRouter);
app.use('/api/entities/TimeEntry', timeEntriesRouter);
app.use('/api/entities/TimeUpdateRequest', timeUpdateRequestsRouter);
app.use('/api/entities/User', usersRouter);
app.use('/api/entities/Settings', settingsRouter);

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: 'internal_error' });
});

const port = Number(process.env.PORT) || 8787;
app.listen(port, () => console.log(`ChronoFlow backend listening on :${port}`));
