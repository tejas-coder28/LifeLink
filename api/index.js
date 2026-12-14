const connectDB = require('../server/src/config/db');
const { isMongoConnected } = require('../server/src/config/db');
const app = require('../server/src/app');

// Trust Vercel's reverse proxy so express-rate-limit reads client IP from X-Forwarded-For
app.set('trust proxy', 1);

let dbConnectPromise = null;

async function ensureDbConnected() {
  if (isMongoConnected()) return;

  if (!dbConnectPromise) {
    dbConnectPromise = connectDB().finally(() => {
      dbConnectPromise = null;
    });
  }

  return dbConnectPromise;
}

module.exports = async (req, res) => {
  // Restore original /api/... path passed via vercel.json rewrite (?__path=...)
  try {
    const parsed = new URL(req.url, 'http://localhost');
    if (parsed.searchParams.has('__path')) {
      const subPath = parsed.searchParams.get('__path') || '';
      parsed.searchParams.delete('__path');
      const qs = parsed.searchParams.toString();
      const normalizedSubPath = subPath.replace(/^\/+/, '');
      req.url = normalizedSubPath
        ? `/api/${normalizedSubPath}${qs ? `?${qs}` : ''}`
        : `/api${qs ? `?${qs}` : ''}`;
    }
  } catch (_) {
    // Keep req.url unchanged if URL parsing fails
  }

  try {
    await ensureDbConnected();
  } catch (err) {
    console.error('❌ [Vercel Handler] Database initialization failed:', err.message);
  }

  return app(req, res);
};
