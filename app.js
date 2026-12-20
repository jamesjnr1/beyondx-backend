require('dotenv').config();
const express = require('express');
const cors    = require('cors');
const prisma  = require('./lib/prisma');
const { configureWebPush } = require('./lib/push');

configureWebPush();

const app = express();
app.use(cors());
app.use(express.json());

app.use('/api/auth', require('./routes/auth'));
app.use('/api/workers', require('./routes/workers'));
app.use('/admin', require('./routes/admin'));
app.use('/admin', require('./routes/adminClosedLoop'));
app.use('/api/tasks', require('./routes/tasks'));
app.use('/api/verification', require('./routes/verification'));
app.use('/api/track', require('./routes/track'));
app.use('/api/leads', require('./routes/leads'));
app.use('/api/otp', require('./routes/otp'));
app.use('/api/scope', require('./routes/scope'));
app.use('/api/coordinators', require('./routes/coordinators'));
app.use('/api/coordinator-requests', require('./routes/coordinatorRequests'));
app.use('/api/push', require('./routes/push'));

// Scheduled work (reminders). Called by Vercel Cron and/or an external pinger
// such as cron-job.org. Replaces the setInterval that only works on a server
// that stays running (see utils/reminders.js).
app.get('/api/cron/reminders', async (req, res) => {
  const secret = process.env.CRON_SECRET;
  const given = (req.headers.authorization || '').replace(/^Bearer\s+/i, '')
    || req.headers['x-cron-secret'] || req.query.key;
  if (!secret || given !== secret) return res.status(401).json({ error: 'Unauthorized' });
  const { checkReminders } = require('./utils/reminders');
  await checkReminders(prisma);
  res.json({ ok: true, ranAt: new Date().toISOString() });
});

app.get('/', (req, res) => {
  res.json({ status: 'BeyondX API is running' });
});

// Public, unauthenticated aggregate stats — no personal data, safe to expose.
// Used to show live numbers on the admin login screen.
app.get('/stats', async (req, res) => {
  try {
    const [workers, completed, tasks] = await Promise.all([
      prisma.worker.count(),
      prisma.task.count({ where: { status: 'completed' } }),
      prisma.task.findMany({ where: { status: 'completed' }, select: { pay: true } }),
    ]);
    const revenue = tasks.reduce((sum, t) => sum + Number(t.pay || 0), 0);
    res.json({ workers, completed, revenue });
  } catch (err) {
    res.json({ workers: 0, completed: 0, revenue: 0 });
  }
});

module.exports = app;
