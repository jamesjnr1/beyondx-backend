require('dotenv').config();
const prisma  = require('./lib/prisma');
const { ensureSchema } = require('./lib/ensureSchema');
const app = require('./app');

// Long-running server entry (Railway / local). On Vercel the entry point is
// api/index.js instead — nothing here runs there.
const PORT = process.env.PORT || 3000;

ensureSchema(prisma).finally(() => {
  app.listen(PORT, () => {
    console.log(`BeyondX server running on port ${PORT}`);
    const { startReminders } = require('./utils/reminders');
    startReminders(prisma);
  });
});
