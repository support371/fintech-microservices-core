const crypto = require('crypto');

const API_KEY_HEADER = 'x-api-key';

function requireApiKey(req, res, next) {
  const apiKey = req.headers[API_KEY_HEADER];

  if (!apiKey) {
    return res.status(401).json({ error: 'Missing API key' });
  }

  const expectedKey = process.env.STRIGA_SERVICE_API_KEY;
  if (!expectedKey) {
    console.error('[auth] STRIGA_SERVICE_API_KEY not configured');
    return res.status(500).json({ error: 'Auth not configured' });
  }

  const expected = Buffer.from(expectedKey, 'utf8');
  const provided = Buffer.from(String(apiKey), 'utf8');

  if (expected.length !== provided.length || !crypto.timingSafeEqual(expected, provided)) {
    return res.status(403).json({ error: 'Invalid API key' });
  }

  next();
}

module.exports = { requireApiKey };
