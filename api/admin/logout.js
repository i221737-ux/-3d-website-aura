const { clearSession } = require('../../server/session');
const { methodNotAllowed, requireSameOrigin, sendJson } = require('../../server/http');

module.exports = function handler(req, res) {
  if (req.method !== 'POST') return methodNotAllowed(res, ['POST']);
  if (!requireSameOrigin(req, res)) return;
  clearSession(res);
  return sendJson(res, 200, { ok: true });
};
