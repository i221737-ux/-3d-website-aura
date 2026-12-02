const assert = require('node:assert/strict');
const test = require('node:test');
const { validateOrder, normalizePakistanPhone, ValidationError } = require('../server/validation');
const createOrder = require('../api/orders');
const adminOrders = require('../api/admin/orders');
const { issueSession } = require('../server/session');
const { sendWhatsAppStatus } = require('../server/notifications');

const validInput = {
  productKey: 'loveSpell',
  quantity: 2,
  customerName: 'Ayaan Customer',
  phone: '0307 0055110',
  email: 'customer@example.com',
  address: 'House 10, Main Street, Lahore',
  whatsappConsent: true,
};

function responseStub() {
  return {
    headers: {},
    setHeader(name, value) { this.headers[name] = value; },
    end(value) { this.body = value; },
  };
}

function withEnvironment(values, callback) {
  const previous = {};
  for (const [key, value] of Object.entries(values)) {
    previous[key] = process.env[key];
    process.env[key] = value;
  }
  return Promise.resolve()
    .then(callback)
    .finally(() => {
      for (const key of Object.keys(values)) {
        if (previous[key] === undefined) delete process.env[key];
        else process.env[key] = previous[key];
      }
    });
}

test('normalizes local and international Pakistani mobile numbers for WhatsApp', () => {
  assert.equal(normalizePakistanPhone('0307 0055110'), '+923070055110');
  assert.equal(normalizePakistanPhone('+92 307 0055110'), '+923070055110');
  assert.throws(() => normalizePakistanPhone('12345'), ValidationError);
});

test('uses server-owned prices and validates the order fields', () => {
  const order = validateOrder({ ...validInput, total: 1, unit_price: 1 });
  assert.equal(order.customer_phone, '+923070055110');
  assert.equal(order.unit_price, 3499);
  assert.equal(order.total, 6998);
  assert.throws(() => validateOrder({ ...validInput, quantity: 21 }), ValidationError);
  assert.throws(() => validateOrder({ ...validInput, email: 'not-an-email' }), ValidationError);
  assert.throws(() => validateOrder({ ...validInput, productKey: '__proto__' }), ValidationError);
});

test('creates an order and sends the admin email without calling WhatsApp yet', async () => {
  const originalFetch = global.fetch;
  const calls = [];
  global.fetch = async (url, options) => {
    calls.push({ url: String(url), options });
    if (String(url).includes('/rest/v1/orders') && options.method === 'POST') {
      const inserted = {
        ...JSON.parse(options.body),
        id: '550e8400-e29b-41d4-a716-446655440000',
        created_at: '2026-01-01T00:00:00.000Z',
      };
      return new Response(JSON.stringify([inserted]), { status: 201 });
    }
    if (String(url).includes('/rest/v1/orders') && options.method === 'PATCH') {
      return new Response('[]', { status: 200 });
    }
    if (String(url) === 'https://api.resend.com/emails') {
      return new Response('{}', { status: 200 });
    }
    throw new Error(`Unexpected request: ${url}`);
  };

  try {
    await withEnvironment({
      NODE_ENV: 'test',
      PUBLIC_SITE_URL: 'https://aura.example',
      SUPABASE_URL: 'https://project.supabase.co',
      SUPABASE_SERVICE_ROLE_KEY: 'test-service-role-key',
      RESEND_API_KEY: 'test-resend-key',
      ORDER_EMAIL_FROM: 'AURA <orders@example.com>',
      ORDER_ALERT_EMAIL: 'owner@example.com',
    }, async () => {
      const req = {
        method: 'POST',
        headers: { origin: 'https://aura.example' },
        body: validInput,
      };
      const res = responseStub();
      await createOrder(req, res);

      assert.equal(res.statusCode, 201);
      assert.equal(JSON.parse(res.body).emailStatus, 'sent');
      const databaseInsert = calls.find(call => call.options.method === 'POST' && call.url.includes('/rest/v1/orders'));
      const saved = JSON.parse(databaseInsert.options.body);
      assert.equal(saved.total, 6998);
      assert.equal(saved.status, 'pending');
      assert.equal(saved.customer_phone, '+923070055110');
      assert.equal(calls.some(call => call.url.includes('graph.facebook.com')), false);
    });
  } finally {
    global.fetch = originalFetch;
  }
});

test('blocks unauthenticated access to the owner orders API', async () => {
  const originalFetch = global.fetch;
  global.fetch = async () => {
    throw new Error('Database should not be reached without a session.');
  };
  try {
    await withEnvironment({
      NODE_ENV: 'test',
      ADMIN_EMAIL: 'owner@example.com',
      SESSION_SECRET: 'test-session-secret-with-at-least-32-characters',
    }, async () => {
      const req = { method: 'GET', headers: {}, url: '/api/admin/orders' };
      const res = responseStub();
      await adminOrders(req, res);
      assert.equal(res.statusCode, 401);
      assert.equal(JSON.parse(res.body).error, 'Please sign in to view orders.');
    });
  } finally {
    global.fetch = originalFetch;
  }
});

test('confirms an opted-in order and sends its WhatsApp status template', async () => {
  const originalFetch = global.fetch;
  const order = {
    id: '550e8400-e29b-41d4-a716-446655440000',
    customer_name: validInput.customerName,
    customer_phone: '+923070055110',
    customer_email: validInput.email,
    delivery_address: validInput.address,
    product_key: 'loveSpell',
    product_name: 'AURA Love Spell Perfume (50ml)',
    quantity: 1,
    unit_price: 3499,
    total: 3499,
    status: 'pending',
    whatsapp_consent: true,
    whatsapp_status: 'pending',
    email_status: 'sent',
  };
  let whatsappPayload;
  global.fetch = async (url, options) => {
    if (String(url).includes('/rest/v1/orders?id=eq.') && options.method === 'GET') {
      return new Response(JSON.stringify([order]), { status: 200 });
    }
    if (String(url).includes('/rest/v1/orders?id=eq.') && options.method === 'PATCH') {
      Object.assign(order, JSON.parse(options.body));
      return new Response(JSON.stringify([order]), { status: 200 });
    }
    if (String(url).includes('graph.facebook.com')) {
      whatsappPayload = JSON.parse(options.body);
      return new Response('{}', { status: 200 });
    }
    throw new Error(`Unexpected request: ${url}`);
  };

  try {
    await withEnvironment({
      NODE_ENV: 'test',
      PUBLIC_SITE_URL: 'https://aura.example',
      ADMIN_EMAIL: 'owner@example.com',
      SESSION_SECRET: 'test-session-secret-with-at-least-32-characters',
      SUPABASE_URL: 'https://project.supabase.co',
      SUPABASE_SERVICE_ROLE_KEY: 'test-service-role-key',
      WHATSAPP_ACCESS_TOKEN: 'test-whatsapp-token',
      WHATSAPP_PHONE_NUMBER_ID: '123456789012345',
      WHATSAPP_TEMPLATE_NAME: 'aura_order_update',
      WHATSAPP_TEMPLATE_LANGUAGE: 'en',
      WHATSAPP_GRAPH_API_VERSION: 'v26.0',
    }, async () => {
      const sessionResponse = responseStub();
      issueSession(sessionResponse, 'owner@example.com');
      const cookie = sessionResponse.headers['Set-Cookie'].split(';')[0];
      const req = {
        method: 'PATCH',
        headers: { origin: 'https://aura.example', cookie },
        url: '/api/admin/orders',
        body: { action: 'set_status', id: order.id, status: 'confirmed' },
      };
      const res = responseStub();
      await adminOrders(req, res);

      const result = JSON.parse(res.body);
      assert.equal(res.statusCode, 200);
      assert.equal(result.order.status, 'confirmed');
      assert.equal(result.whatsappStatus, 'sent');
      assert.equal(order.whatsapp_status, 'sent');
      assert.equal(whatsappPayload.to, '923070055110');
      assert.equal(whatsappPayload.template.components[0].parameters[2].text, 'confirmed');
    });
  } finally {
    global.fetch = originalFetch;
  }
});

test('sends WhatsApp status through the configured approved-template endpoint', async () => {
  const originalFetch = global.fetch;
  let request;
  global.fetch = async (url, options) => {
    request = { url: String(url), options };
    return new Response('{}', { status: 200 });
  };
  try {
    await withEnvironment({
      WHATSAPP_ACCESS_TOKEN: 'test-whatsapp-token',
      WHATSAPP_PHONE_NUMBER_ID: '123456789012345',
      WHATSAPP_TEMPLATE_NAME: 'aura_order_update',
      WHATSAPP_TEMPLATE_LANGUAGE: 'en',
      WHATSAPP_GRAPH_API_VERSION: 'v26.0',
    }, async () => {
      await sendWhatsAppStatus({
        id: '550e8400-e29b-41d4-a716-446655440000',
        customer_name: 'Ayaan Customer',
        customer_phone: '+923070055110',
      }, 'confirmed');
      const payload = JSON.parse(request.options.body);
      assert.equal(request.url, 'https://graph.facebook.com/v26.0/123456789012345/messages');
      assert.equal(payload.to, '923070055110');
      assert.equal(payload.template.components[0].parameters[2].text, 'confirmed');
    });
  } finally {
    global.fetch = originalFetch;
  }
});

test('sends the new order table to the owner WhatsApp via CallMeBot', async () => {
  const { sendOwnerWhatsApp, formatOwnerOrderMessage } = require('../server/notifications');
  const order = {
    id: '25bb27dc-9a25-4cbc-9640-40895c8c99cd', product_name: 'AURA Love Spell Perfume (50ml)', quantity: 2,
    unit_price: 3499, total: 6998, customer_name: 'Ali Khan', customer_phone: '+923001234567',
    customer_email: 'ali@example.com', delivery_address: 'House 1, Lahore', whatsapp_consent: false,
  };
  const text = formatOwnerOrderMessage(order);
  assert.match(text, /NEW AURA ORDER/);
  assert.match(text, /Total:\* Rs 6,998/);
  assert.match(text, /Ali Khan/);

  const saved = { key: process.env.CALLMEBOT_APIKEY, owner: process.env.OWNER_WHATSAPP, fetch: global.fetch };
  process.env.CALLMEBOT_APIKEY = 'test-key';
  process.env.OWNER_WHATSAPP = '+92 307 0055110';
  let calledUrl;
  global.fetch = async url => { calledUrl = new URL(url); return { ok: true, status: 200 }; };
  try {
    await sendOwnerWhatsApp(order);
    assert.equal(calledUrl.hostname, 'api.callmebot.com');
    assert.equal(calledUrl.searchParams.get('phone'), '+923070055110');
    assert.equal(calledUrl.searchParams.get('apikey'), 'test-key');
    assert.match(calledUrl.searchParams.get('text'), /House 1, Lahore/);
  } finally {
    global.fetch = saved.fetch;
    if (saved.key === undefined) delete process.env.CALLMEBOT_APIKEY; else process.env.CALLMEBOT_APIKEY = saved.key;
    if (saved.owner === undefined) delete process.env.OWNER_WHATSAPP; else process.env.OWNER_WHATSAPP = saved.owner;
  }
});
