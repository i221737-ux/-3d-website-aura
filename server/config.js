function required(name) {
  const value = process.env[name];
  if (!value) {
    const error = new Error(`Missing server configuration: ${name}`);
    error.code = 'CONFIG';
    throw error;
  }
  return value;
}

function getSupabaseBaseUrl() {
  const value = required('SUPABASE_URL').replace(/\/+$/, '');
  let url;
  try {
    url = new URL(value);
  } catch {
    const error = new Error('SUPABASE_URL is invalid.');
    error.code = 'CONFIG';
    throw error;
  }
  if (url.protocol !== 'https:' && url.hostname !== 'localhost' && url.hostname !== '127.0.0.1') {
    const error = new Error('SUPABASE_URL must use HTTPS.');
    error.code = 'CONFIG';
    throw error;
  }
  return value;
}

function getDatabaseConfig() {
  return {
    url: getSupabaseBaseUrl(),
    serviceKey: required('SUPABASE_SERVICE_ROLE_KEY'),
  };
}

function getSupabaseAuthConfig() {
  const publicKey = process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY;
  if (!publicKey) {
    const error = new Error('Missing server configuration: SUPABASE_PUBLISHABLE_KEY');
    error.code = 'CONFIG';
    throw error;
  }
  return {
    url: getSupabaseBaseUrl(),
    publicKey,
    adminEmail: required('ADMIN_EMAIL').trim().toLowerCase(),
  };
}

function getSessionSecret() {
  const secret = required('SESSION_SECRET');
  if (Buffer.byteLength(secret, 'utf8') < 32) {
    const error = new Error('SESSION_SECRET must contain at least 32 characters.');
    error.code = 'CONFIG';
    throw error;
  }
  return secret;
}

function getEmailConfig() {
  const config = {
    apiKey: required('RESEND_API_KEY'),
    from: required('ORDER_EMAIL_FROM'),
    recipient: required('ORDER_ALERT_EMAIL'),
  };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(config.recipient) || /[\r\n]/.test(config.from)) {
    const error = new Error('Email notification configuration is invalid.');
    error.code = 'CONFIG';
    throw error;
  }
  return config;
}

function getWhatsAppConfig() {
  const config = {
    accessToken: required('WHATSAPP_ACCESS_TOKEN'),
    phoneNumberId: required('WHATSAPP_PHONE_NUMBER_ID'),
    templateName: required('WHATSAPP_TEMPLATE_NAME'),
    language: required('WHATSAPP_TEMPLATE_LANGUAGE'),
    graphVersion: required('WHATSAPP_GRAPH_API_VERSION'),
  };
  if (
    !/^\d{6,30}$/.test(config.phoneNumberId)
    || !/^[a-z0-9_]{1,128}$/.test(config.templateName)
    || !/^[a-z]{2,3}(?:_[A-Z]{2})?$/.test(config.language)
    || !/^v\d+\.\d+$/.test(config.graphVersion)
  ) {
    const error = new Error('WhatsApp API configuration is invalid.');
    error.code = 'CONFIG';
    throw error;
  }
  return config;
}

module.exports = {
  getDatabaseConfig,
  getEmailConfig,
  getSessionSecret,
  getSupabaseAuthConfig,
  getWhatsAppConfig,
};
