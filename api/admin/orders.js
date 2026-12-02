const { listOrders, getOrder, updateOrder } = require('../../server/database');
const { methodNotAllowed, readJsonBody, requireSameOrigin, sendJson } = require('../../server/http');
const { requireAdmin } = require('../../server/session');
const { sendOrderAlert, sendWhatsAppStatus } = require('../../server/notifications');

const ORDER_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const PAGE_SIZE = 50;

function getOffset(req) {
  const url = new URL(req.url, 'https://aura.invalid');
  const value = Number(url.searchParams.get('offset') || 0);
  if (!Number.isInteger(value) || value < 0 || value > 100000) return null;
  return value;
}

function failureMessage(error) {
  if (error.code === 'CONFIG') return 'Notification service is not configured. Check the Vercel environment variables.';
  if (error.channel === 'WhatsApp') return 'WhatsApp could not send the approved template. Check its approval, language, and API settings.';
  if (error.channel === 'Email') return 'The order email could not be sent. Check the email provider configuration.';
  return 'The requested order could not be updated.';
}

async function updateWhatsAppStatus(order, status) {
  if (!order.whatsapp_consent) {
    try {
      const updated = await updateOrder(order.id, {
        whatsapp_status: 'not_opted_in',
        whatsapp_error: null,
      });
      return { order: updated || order, notification: 'not_opted_in', warning: null };
    } catch {
      return { order, notification: 'not_opted_in', warning: 'Order status was saved, but WhatsApp preference tracking could not be updated.' };
    }
  }

  try {
    await sendWhatsAppStatus(order, status);
  } catch (error) {
    try {
      await updateOrder(order.id, {
        whatsapp_status: 'failed',
        whatsapp_error: failureMessage(error),
      });
    } catch {
      return { order, notification: 'failed', warning: `${failureMessage(error)} Status was saved, but notification tracking could not be updated.` };
    }
    return { order, notification: 'failed', warning: failureMessage(error) };
  }

  try {
    const updated = await updateOrder(order.id, {
      whatsapp_status: 'sent',
      whatsapp_error: null,
    });
    return { order: updated || order, notification: 'sent', warning: null };
  } catch {
    return { order, notification: 'sent_untracked', warning: 'WhatsApp was sent, but its delivery status could not be recorded.' };
  }
}

module.exports = async function handler(req, res) {
  if (!['GET', 'PATCH'].includes(req.method)) return methodNotAllowed(res, ['GET', 'PATCH']);
  if (req.method === 'PATCH' && !requireSameOrigin(req, res)) return;
  const adminEmail = requireAdmin(req, res);
  if (!adminEmail) return;

  if (req.method === 'GET') {
    const offset = getOffset(req);
    if (offset === null) return sendJson(res, 400, { error: 'Invalid page offset.' });
    try {
      const result = await listOrders(offset, PAGE_SIZE);
      return sendJson(res, 200, {
        orders: result.orders,
        offset,
        total: result.total,
        nextOffset: offset + result.orders.length < result.total ? offset + result.orders.length : null,
      });
    } catch (error) {
      if (error.code === 'CONFIG') return sendJson(res, 503, { error: 'Order database is not configured yet.' });
      return sendJson(res, 502, { error: 'Could not load orders. Please try again.' });
    }
  }

  let body;
  try {
    body = await readJsonBody(req);
  } catch (error) {
    return sendJson(res, 400, { error: error.message });
  }
  if (typeof body.id !== 'string' || !ORDER_ID.test(body.id)) {
    return sendJson(res, 400, { error: 'Invalid order ID.' });
  }

  let order;
  try {
    order = await getOrder(body.id);
  } catch (error) {
    if (error.code === 'CONFIG') return sendJson(res, 503, { error: 'Order database is not configured yet.' });
    return sendJson(res, 502, { error: 'Could not load this order.' });
  }
  if (!order) return sendJson(res, 404, { error: 'Order not found.' });

  if (body.action === 'set_status') {
    if (!['confirmed', 'cancelled'].includes(body.status)) {
      return sendJson(res, 400, { error: 'Choose confirmed or cancelled.' });
    }
    if (order.status !== 'pending') {
      return sendJson(res, 409, { error: 'Only pending orders can be confirmed or cancelled.' });
    }

    let updated;
    try {
      updated = await updateOrder(body.id, {
        status: body.status,
        status_changed_at: new Date().toISOString(),
        status_changed_by: adminEmail,
      }, 'pending');
    } catch {
      return sendJson(res, 502, { error: 'Could not update the order status.' });
    }
    if (!updated) return sendJson(res, 409, { error: 'This order was updated by another session. Refresh and try again.' });

    const notification = await updateWhatsAppStatus(updated, body.status);
    return sendJson(res, 200, {
      order: notification.order,
      whatsappStatus: notification.notification,
      warning: notification.warning,
    });
  }

  if (body.action === 'resend_whatsapp') {
    if (!['confirmed', 'cancelled'].includes(order.status) || !order.whatsapp_consent) {
      return sendJson(res, 409, { error: 'This order is not eligible for a WhatsApp status message.' });
    }
    const notification = await updateWhatsAppStatus(order, order.status);
    return sendJson(res, 200, {
      order: notification.order,
      whatsappStatus: notification.notification,
      warning: notification.warning,
    });
  }

  if (body.action === 'resend_email') {
    try {
      await sendOrderAlert(order);
    } catch (error) {
      const warning = failureMessage(error);
      try {
        const updated = await updateOrder(order.id, { email_status: 'failed', email_error: warning });
        return sendJson(res, 200, { order: updated || order, emailStatus: 'failed', warning });
      } catch {
        return sendJson(res, 502, { error: `${warning} The status could not be recorded.` });
      }
    }
    try {
      const updated = await updateOrder(order.id, { email_status: 'sent', email_error: null });
      return sendJson(res, 200, { order: updated || order, emailStatus: 'sent' });
    } catch {
      return sendJson(res, 200, {
        order,
        emailStatus: 'sent_untracked',
        warning: 'Email was sent, but its delivery status could not be recorded.',
      });
    }
  }

  return sendJson(res, 400, { error: 'Unsupported order action.' });
};
