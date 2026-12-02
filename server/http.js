const MAX_BODY_BYTES = 16 * 1024;

function sendJson(res, status, value) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(value));
}

function methodNotAllowed(res, allowed) {
  res.setHeader('Allow', allowed.join(', '));
  sendJson(res, 405, { error: 'Method not allowed.' });
}

function requireSameOrigin(req, res) {
  const origin = req.headers.origin;
  const allowed = new Set();
  const addOrigin = value => {
    if (!value) return;
    try {
      allowed.add(new URL(value).origin);
    } catch {
      return;
    }
  };

  addOrigin(process.env.PUBLIC_SITE_URL);
  if (process.env.VERCEL_URL) addOrigin(`https://${process.env.VERCEL_URL}`);
  // Vercel's main production address (e.g. aura-by-ayaan.vercel.app) and any custom domain
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) addOrigin(`https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`);
  if (process.env.VERCEL_BRANCH_URL) addOrigin(`https://${process.env.VERCEL_BRANCH_URL}`);
  // The page and the API are served by the same site, so the request's own host is always trusted
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  if (host && process.env.VERCEL) addOrigin(`https://${host}`);
  for (const value of (process.env.ALLOWED_ORIGINS || '').split(',')) addOrigin(value.trim());
  if (process.env.NODE_ENV !== 'production') {
    for (const host of ['localhost', '127.0.0.1']) {
      for (const port of ['3000', '5173']) allowed.add(`http://${host}:${port}`);
    }
  }

  let requestOrigin;
  try {
    requestOrigin = new URL(origin).origin;
  } catch {
    requestOrigin = '';
  }
  if (!requestOrigin || !allowed.has(requestOrigin)) {
    sendJson(res, 403, { error: 'Request origin is not allowed.' });
    return false;
  }
  return true;
}

async function readJsonBody(req) {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
    if (Buffer.byteLength(JSON.stringify(req.body), 'utf8') > MAX_BODY_BYTES) {
      const error = new Error('Request body is too large.');
      error.code = 'BAD_REQUEST';
      throw error;
    }
    return req.body;
  }

  let raw = req.body;
  if (Buffer.isBuffer(raw)) raw = raw.toString('utf8');
  if (typeof raw !== 'string') {
    const chunks = [];
    let size = 0;
    for await (const chunk of req) {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        const error = new Error('Request body is too large.');
        error.code = 'BAD_REQUEST';
        throw error;
      }
      chunks.push(chunk);
    }
    raw = Buffer.concat(chunks).toString('utf8');
  }
  if (Buffer.byteLength(raw, 'utf8') > MAX_BODY_BYTES) {
    const error = new Error('Request body is too large.');
    error.code = 'BAD_REQUEST';
    throw error;
  }
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error();
    return parsed;
  } catch {
    const error = new Error('Request body must be a JSON object.');
    error.code = 'BAD_REQUEST';
    throw error;
  }
}

module.exports = { methodNotAllowed, readJsonBody, requireSameOrigin, sendJson };
