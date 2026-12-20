// Vercel entry point — wraps the same Express app that server.js runs on Railway.
const prisma = require('../lib/prisma');
const { ensureSchema } = require('../lib/ensureSchema');
const app = require('../app');

// ensureSchema used to run once at boot. On serverless there is no "boot", so
// run it once per warm instance, before the first request is handled.
let ready;
function warm() {
  if (!ready) ready = ensureSchema(prisma).catch((e) => console.error('[ensureSchema]', e.message));
  return ready;
}

module.exports = async (req, res) => {
  await warm();
  return app(req, res);
};
