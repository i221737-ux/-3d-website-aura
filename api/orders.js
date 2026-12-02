const { getDatabaseConfig } = require('../server/config');
const { insertOrder, updateOrder } = require('../server/database');
const { methodNotAllowed, readJsonBody, requireSameOrigin, sendJson } = require('../server/http');
const { sendOrderAlert, sendOwnerWhatsApp, ownerWhatsAppConfigured } = require('../server/notifications');
const { validateOrder, ValidationError } = require('../server/validation');

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') return methodNotAllowed(res, ['POST']);
  if (!requireSameOrigin(req, res)) return;

  let orderInput;
  try {
    orderInput = validateOrder(await readJsonBody(req));
    getDatabaseConfig(); // email alerts are optional: an order still saves without them
  } catch (error) {
    if (error instanceof ValidationError || error.code === 'BAD_REQUEST') {
      return sendJson(res, 400, { error: error.message });
    }
    if (error.code === 'CONFIG') {
      return sendJson(res, 503, { error: 'Order service is not configured yet.' });
    }
    throw error;
  }

  let order;
  try {
    order = await insertOrder({
      ...orderInput,
      status: 'pending',
      email_status: 'pending',
      email_error: null,
      whatsapp_status: orderInput.whatsapp_consent ? 'pending' : 'not_opted_in',
      whatsapp_error: null,
    });
  } catch (error) {
    if (error.code === 'CONFIG') {
      return sendJson(res, 503, { error: 'Order service is not configured yet.' });
    }
    return sendJson(res, 502, { error: 'We could not save your order. Please try again or call 0307 0055110.' });
  }

  // Send the order to the owner's WhatsApp and email at the same time; neither blocks the order.
  const [whatsappResult, emailResult] = await Promise.allSettled([
    ownerWhatsAppConfigured() ? sendOwnerWhatsApp(order) : Promise.reject(new Error('not configured')),
    sendOrderAlert(order),
  ]);
  const ownerWhatsappStatus = whatsappResult.status === 'fulfilled' ? 'sent'
    : ownerWhatsAppConfigured() ? 'failed' : 'not_configured';
  let emailStatus = emailResult.status === 'fulfilled' ? 'sent' : 'failed';

  try {
    await updateOrder(order.id, {
      email_status: emailStatus,
      email_error: emailStatus === 'sent' ? null : 'Order notification email could not be delivered.',
    });
  } catch {
    emailStatus = emailStatus === 'sent' ? 'sent_untracked' : 'failed';
  }

  return sendJson(res, 201, {
    orderId: order.id,
    status: order.status,
    emailStatus,
    ownerWhatsappStatus,
    whatsappStatus: order.whatsapp_status,
  });
};
