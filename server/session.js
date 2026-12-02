const { createHmac, timingSafeEqual } = require('node:crypto');
const { getSessionSecret, getSupabaseAuthConfig } = require('./config');

const COOKIE_NAME = 'aura_admin_session';
const SESSION_TTL_SECONDS = 8 * 60 * 60;

function createSignature(payload, secret) {
  return createHmac('sha256', secret).update(payload).digest('base64url');
}

function issueSession(res, email) {
  const secret = getSessionSecret();
  const payload = Buffer.from(JSON.stringify({
    email,
    expiresAt: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
  })).toString('base64url');
  const value = `${payload}.${createSignature(payload, secret)}`;
  const secure = process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL);
  res.setHeader('Set-Cookie', `${COOKIE_NAME}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${SESSION_TTL_SECONDS}${secure ? '; Secure' : ''}`);
}

function clearSession(res) {
  const secure = process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL);
  res.setHeader('Set-Cookie', `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0${secure ? '; Secure' : ''}`);
}

function readCookie(req) {
  const cookies = (req.headers.cookie || '').split(';');
  for (const cookie of cookies) {
    const separator = cookie.indexOf('=');
    if (separator < 0 || cookie.slice(0, separator).trim() !== COOKIE_NAME) continue;
    return cookie.slice(separator + 1).trim();
  }
  return '';
}

function getSessionEmail(req) {
  const value = readCookie(req);
  const separator = value.lastIndexOf('.');
  if (separator <= 0) return null;
  const payload = value.slice(0, separator);
  const signature = value.slice(separator + 1);
  const expected = createSignature(payload, getSessionSecret());
  const providedBytes = Buffer.from(signature);
  const expectedBytes = Buffer.from(expected);
  if (providedBytes.length !== expectedBytes.length || !timingSafeEqual(providedBytes, expectedBytes)) return null;

  let session;
  try {
    session = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
  } catch {
    return null;
  }
  const adminEmail = process.env.ADMIN_EMAIL;
  if (!adminEmail || session.email !== adminEmail.trim().toLowerCase()) return null;
  if (!Number.isInteger(session.expiresAt) || session.expiresAt <= Math.floor(Date.now() / 1000)) return null;
  return session.email;
}

async function authenticateAdmin(email, password) {
  const config = getSupabaseAuthConfig();
  if (email.trim().toLowerCase() !== config.adminEmail) return false;

  let response;
  try {
    response = await fetch(`${config.url}/auth/v1/token?grant_type=password`, {
      method: 'POST',
      headers: {
        apikey: config.publicKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ email: config.adminEmail, password }),
    });
  } catch {
    const error = new Error('Admin authentication service is unavailable.');
    error.code = 'AUTH_UNAVAILABLE';
    throw error;
  }
  if (response.status === 429) {
    const error = new Error('Too many sign-in attempts. Try again later.');
    error.code = 'AUTH_RATE_LIMIT';
    throw error;
  }
  if (response.status >= 500) {
    const error = new Error('Admin authentication service is unavailable.');
    error.code = 'AUTH_UNAVAILABLE';
    throw error;
  }
  if (!response.ok) return false;

  let result;
  try {
    result = await response.json();
  } catch {
    const error = new Error('Admin authentication service returned an invalid response.');
    error.code = 'AUTH_UNAVAILABLE';
    throw error;
  }
  return Boolean(result.user && result.user.email && result.user.email.toLowerCase() === config.adminEmail);
}

function requireAdmin(req, res) {
  try {
    const email = getSessionEmail(req);
    if (email) return email;
  } catch (error) {
    if (error.code === 'CONFIG') {
      res.statusCode = 503;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      res.end(JSON.stringify({ error: 'Admin dashboard is not configured.' }));
      return null;
    }
    throw error;
  }
  res.statusCode = 401;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify({ error: 'Please sign in to view orders.' }));
  return null;
}

module.exports = { authenticateAdmin, clearSession, issueSession, requireAdmin };
