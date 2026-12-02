const { authenticateAdmin, issueSession } = require('../../server/session');
const { methodNotAllowed, readJsonBody, requireSameOrigin, sendJson } = require('../../server/http');

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') return methodNotAllowed(res, ['POST']);
  if (!requireSameOrigin(req, res)) return;

  let body;
  try {
    body = await readJsonBody(req);
  } catch (error) {
    return sendJson(res, 400, { error: error.message });
  }
  if (typeof body.email !== 'string' || typeof body.password !== 'string' || !body.password) {
    return sendJson(res, 400, { error: 'Enter your admin email and password.' });
  }

  try {
    const authenticated = await authenticateAdmin(body.email, body.password);
    if (!authenticated) return sendJson(res, 401, { error: 'Email or password is incorrect.' });
    issueSession(res, body.email.trim().toLowerCase());
    return sendJson(res, 200, { ok: true });
  } catch (error) {
    if (error.code === 'CONFIG') return sendJson(res, 503, { error: 'Admin login is not configured yet.' });
    if (error.code === 'AUTH_RATE_LIMIT') return sendJson(res, 429, { error: error.message });
    if (error.code === 'AUTH_UNAVAILABLE') return sendJson(res, 502, { error: error.message });
    throw error;
  }
};
