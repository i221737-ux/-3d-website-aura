const { getEmailConfig, getWhatsAppConfig } = require('./config');

class NotificationError extends Error {
  constructor(channel, status) {
    super(`${channel} notification failed (HTTP ${status}).`);
    this.name = 'NotificationError';
    this.channel = channel;
    this.status = status;
  }
}

async function sendOrderAlert(order) {
  const config = getEmailConfig();
  const lines = [
    `Order: ${order.id}`,
    `Status: ${order.status}`,
    `Product: ${order.product_name}`,
    `Quantity: ${order.quantity}`,
    `Total: Rs ${order.total.toLocaleString('en-PK')}`,
    '',
    `Customer: ${order.customer_name}`,
    `WhatsApp: ${order.customer_phone}`,
    `Email: ${order.customer_email}`,
    `Delivery address: ${order.delivery_address}`,
    `WhatsApp updates consented: ${order.whatsapp_consent ? 'Yes' : 'No'}`,
  ];

  let response;
  try {
    response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${config.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: config.from,
        to: [config.recipient],
        subject: `New AURA order ${order.id.slice(0, 8).toUpperCase()}`,
        text: lines.join('\n'),
      }),
    });
  } catch {
    throw new NotificationError('Email', 502);
  }
  if (!response.ok) throw new NotificationError('Email', response.status);
}

async function sendWhatsAppStatus(order, status) {
  const config = getWhatsAppConfig();
  const phone = order.customer_phone.replace(/\D/g, '');
  if (!/^923\d{9}$/.test(phone)) {
    throw new NotificationError('WhatsApp', 400);
  }

  let response;
  try {
    response = await fetch(`https://graph.facebook.com/${config.graphVersion}/${config.phoneNumberId}/messages`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${config.accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: phone,
        type: 'template',
        template: {
          name: config.templateName,
          language: { code: config.language },
          components: [{
            type: 'body',
            parameters: [
              { type: 'text', text: order.customer_name },
              { type: 'text', text: order.id.slice(0, 8).toUpperCase() },
              { type: 'text', text: status },
            ],
          }],
        },
      }),
    });
  } catch {
    throw new NotificationError('WhatsApp', 502);
  }
  if (!response.ok) throw new NotificationError('WhatsApp', response.status);
}

module.exports = { NotificationError, sendOrderAlert, sendWhatsAppStatus };
