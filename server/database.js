const { getDatabaseConfig } = require('./config');

class DatabaseError extends Error {
  constructor(status) {
    super(`Order database request failed (HTTP ${status}).`);
    this.name = 'DatabaseError';
    this.status = status;
  }
}

async function databaseRequest(path, { method = 'GET', body, headers = {} } = {}) {
  const { url, serviceKey } = getDatabaseConfig();
  const requestHeaders = {
    apikey: serviceKey,
    Authorization: `Bearer ${serviceKey}`,
    Accept: 'application/json',
    ...headers,
  };
  if (body !== undefined) requestHeaders['Content-Type'] = 'application/json';

  let response;
  try {
    response = await fetch(`${url}/rest/v1/${path}`, {
      method,
      headers: requestHeaders,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new DatabaseError(502);
  }

  const text = await response.text();
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      if (response.ok) throw new DatabaseError(502);
    }
  }
  if (!response.ok) throw new DatabaseError(response.status);
  return { data, contentRange: response.headers.get('content-range') };
}

async function insertOrder(order) {
  const { data } = await databaseRequest('orders', {
    method: 'POST',
    body: order,
    headers: { Prefer: 'return=representation' },
  });
  if (!Array.isArray(data) || !data[0]) throw new DatabaseError(502);
  return data[0];
}

async function listOrders(offset, limit) {
  const columns = [
    'id', 'created_at', 'customer_name', 'customer_phone', 'customer_email',
    'delivery_address', 'product_key', 'product_name', 'quantity', 'unit_price',
    'total', 'status', 'whatsapp_consent', 'whatsapp_status', 'whatsapp_error',
    'email_status', 'email_error', 'status_changed_at', 'status_changed_by',
  ].join(',');
  const { data, contentRange } = await databaseRequest(
    `orders?select=${columns}&order=created_at.desc`,
    {
      headers: {
        'Range-Unit': 'items',
        Range: `${offset}-${offset + limit - 1}`,
        Prefer: 'count=exact',
      },
    },
  );
  const total = Number((contentRange || '').split('/')[1]);
  return { orders: Array.isArray(data) ? data : [], total: Number.isFinite(total) ? total : 0 };
}

async function getOrder(id) {
  const { data } = await databaseRequest(`orders?id=eq.${encodeURIComponent(id)}&select=*`);
  return Array.isArray(data) ? data[0] || null : null;
}

async function updateOrder(id, values, expectedStatus) {
  let path = `orders?id=eq.${encodeURIComponent(id)}`;
  if (expectedStatus) path += `&status=eq.${encodeURIComponent(expectedStatus)}`;
  const { data } = await databaseRequest(path, {
    method: 'PATCH',
    body: values,
    headers: { Prefer: 'return=representation' },
  });
  return Array.isArray(data) ? data[0] || null : null;
}

module.exports = { DatabaseError, getOrder, insertOrder, listOrders, updateOrder };
