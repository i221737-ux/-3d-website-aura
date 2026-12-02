const { PRODUCTS } = require('./products');

class ValidationError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ValidationError';
    this.code = 'VALIDATION';
  }
}

function requiredText(value, label, min, max) {
  if (typeof value !== 'string') throw new ValidationError(`${label} is required.`);
  const result = value.trim();
  if (result.length < min || result.length > max) {
    throw new ValidationError(`${label} must be between ${min} and ${max} characters.`);
  }
  return result;
}

function normalizePakistanPhone(value) {
  if (typeof value !== 'string' || !/^[+\d()\s-]+$/.test(value)) {
    throw new ValidationError('Enter a valid Pakistani mobile number.');
  }
  const digits = value.replace(/\D/g, '');
  const normalized = /^0\d{10}$/.test(digits)
    ? `92${digits.slice(1)}`
    : digits;
  if (!/^923\d{9}$/.test(normalized)) {
    throw new ValidationError('Enter a valid Pakistani mobile number, such as 0307 0055110.');
  }
  return `+${normalized}`;
}

function validateOrder(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new ValidationError('Order details are invalid.');
  }
  if (typeof input.website === 'string' && input.website.trim()) {
    throw new ValidationError('Order could not be submitted.');
  }

  if (typeof input.productKey !== 'string' || !Object.hasOwn(PRODUCTS, input.productKey)) {
    throw new ValidationError('Choose a valid product.');
  }
  const product = PRODUCTS[input.productKey];
  if (!Number.isInteger(input.quantity) || input.quantity < 1 || input.quantity > 20) {
    throw new ValidationError('Quantity must be between 1 and 20.');
  }

  const name = requiredText(input.customerName, 'Full name', 2, 100);
  const phone = normalizePakistanPhone(input.phone);
  const email = requiredText(input.email, 'Email address', 5, 254).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new ValidationError('Enter a valid email address.');
  }
  const address = requiredText(input.address, 'Delivery address', 8, 500);

  return {
    customer_name: name,
    customer_phone: phone,
    customer_email: email,
    delivery_address: address,
    product_key: input.productKey,
    product_name: product.name,
    quantity: input.quantity,
    unit_price: product.price,
    total: product.price * input.quantity,
    whatsapp_consent: input.whatsappConsent === true,
  };
}

module.exports = { PRODUCTS, ValidationError, normalizePakistanPhone, validateOrder };
