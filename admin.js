const $ = id => document.getElementById(id);
const loginPanel = $('loginPanel');
const ordersPanel = $('ordersPanel');
const loginForm = $('loginForm');
const loginMessage = $('loginMessage');
const dashboardMessage = $('dashboardMessage');
const ordersBody = $('ordersBody');
const loadMoreButton = $('loadMoreButton');
let nextOffset = null;
let loading = false;

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, character => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character]);
}

function showLogin(message = '') {
  loginPanel.hidden = false;
  ordersPanel.hidden = true;
  loginMessage.textContent = message;
}

function showOrders() {
  loginPanel.hidden = true;
  ordersPanel.hidden = false;
}

function formatDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Unknown date' : date.toLocaleString();
}

function renderOrder(order) {
  const safeId = escapeHtml(order.id);
  const actions = [];
  if (order.status === 'pending') {
    actions.push(`<button type="button" data-action="set_status" data-status="confirmed" data-id="${safeId}">Confirm</button>`);
    actions.push(`<button class="danger" type="button" data-action="set_status" data-status="cancelled" data-id="${safeId}">Cancel</button>`);
  }
  if (order.whatsapp_status === 'failed' && order.whatsapp_consent && order.status !== 'pending') {
    actions.push(`<button type="button" data-action="resend_whatsapp" data-id="${safeId}">Retry WhatsApp</button>`);
  }
  if (order.email_status === 'failed') {
    actions.push(`<button type="button" data-action="resend_email" data-id="${safeId}">Retry email</button>`);
  }

  const phone = escapeHtml(order.customer_phone);
  const email = escapeHtml(order.customer_email);
  const whatsappState = order.whatsapp_consent
    ? `WhatsApp: ${escapeHtml(order.whatsapp_status)}`
    : 'WhatsApp: not opted in';
  return `<tr>
    <td><span class="order-main">#${safeId.slice(0, 8)}</span><span class="order-muted">${escapeHtml(formatDate(order.created_at))}</span></td>
    <td><span class="order-main">${escapeHtml(order.customer_name)}</span><span class="order-muted"><a href="tel:${phone}">${phone}</a><br>${email}</span></td>
    <td><span class="order-main">${escapeHtml(order.product_name)}</span><span class="order-muted">Qty ${escapeHtml(order.quantity)} × Rs ${Number(order.unit_price).toLocaleString('en-PK')}<br>Total: Rs ${Number(order.total).toLocaleString('en-PK')}</span></td>
    <td class="order-address">${escapeHtml(order.delivery_address)}</td>
    <td><span class="order-status-chip">${escapeHtml(order.status)}</span><span class="order-muted">${whatsappState}<br>Email: ${escapeHtml(order.email_status)}</span>
      ${order.whatsapp_error ? `<span class="order-error">${escapeHtml(order.whatsapp_error)}</span>` : ''}
      ${order.email_error ? `<span class="order-error">${escapeHtml(order.email_error)}</span>` : ''}
    </td>
    <td><div class="order-actions">${actions.join('') || '<span class="order-muted">No actions</span>'}</div></td>
  </tr>`;
}

async function responseJson(response) {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

async function loadOrders(offset = 0, append = false) {
  if (loading) return;
  loading = true;
  loadMoreButton.disabled = true;
  try {
    const response = await fetch(`/api/admin/orders?offset=${offset}`, { credentials: 'same-origin' });
    const result = await responseJson(response);
    if (response.status === 401) {
      showLogin();
      return;
    }
    if (response.status === 503 && !loginPanel.hidden) {
      showLogin(result?.error || 'Admin dashboard is not configured yet.');
      return;
    }
    if (!response.ok) throw new Error(result?.error || 'Could not load orders.');
    if (!result || !Array.isArray(result.orders)) throw new Error('The orders service returned an invalid response.');

    showOrders();
    if (!append) ordersBody.innerHTML = '';
    if (result.orders.length) {
      ordersBody.insertAdjacentHTML('beforeend', result.orders.map(renderOrder).join(''));
    } else if (!append) {
      ordersBody.innerHTML = '<tr><td class="empty-orders" colspan="6">No orders yet.</td></tr>';
    }
    const shown = offset + result.orders.length;
    $('orderCount').textContent = `Showing ${shown} of ${result.total} orders`;
    nextOffset = result.nextOffset;
    loadMoreButton.hidden = nextOffset === null;
  } catch (error) {
    dashboardMessage.textContent = error.message || 'Could not load orders.';
    dashboardMessage.dataset.tone = 'error';
  } finally {
    loading = false;
    loadMoreButton.disabled = false;
  }
}

loginForm.addEventListener('submit', async event => {
  event.preventDefault();
  if (!loginForm.reportValidity()) return;
  const button = loginForm.querySelector('button[type="submit"]');
  button.disabled = true;
  loginMessage.textContent = 'Signing in…';
  const form = new FormData(loginForm);
  try {
    const response = await fetch('/api/admin/login', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: form.get('email'),
        password: form.get('password'),
      }),
    });
    const result = await responseJson(response);
    if (!response.ok) throw new Error(result?.error || 'Sign in failed.');
    loginForm.reset();
    await loadOrders();
  } catch (error) {
    loginMessage.textContent = error.message || 'Sign in failed.';
  } finally {
    button.disabled = false;
  }
});

$('logoutButton').addEventListener('click', async () => {
  try {
    const response = await fetch('/api/admin/logout', {
      method: 'POST',
      credentials: 'same-origin',
    });
    if (!response.ok) throw new Error('Could not sign out. Please try again.');
    ordersBody.innerHTML = '';
    showLogin('You have signed out.');
  } catch (error) {
    dashboardMessage.textContent = error.message;
    dashboardMessage.dataset.tone = 'error';
  }
});

$('refreshButton').addEventListener('click', () => loadOrders());
loadMoreButton.addEventListener('click', () => {
  if (nextOffset !== null) loadOrders(nextOffset, true);
});

ordersBody.addEventListener('click', async event => {
  const button = event.target.closest('button[data-action]');
  if (!button || button.disabled) return;
  const action = button.dataset.action;
  const status = button.dataset.status;
  if (action === 'set_status' && status === 'cancelled' && !confirm('Cancel this order and notify the customer if they opted in?')) return;

  button.disabled = true;
  dashboardMessage.textContent = 'Updating order…';
  dashboardMessage.dataset.tone = '';
  try {
    const response = await fetch('/api/admin/orders', {
      method: 'PATCH',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, id: button.dataset.id, status }),
    });
    const result = await responseJson(response);
    if (!response.ok) throw new Error(result?.error || 'Could not update this order.');
    if (result.warning) {
      dashboardMessage.textContent = `Order updated. ${result.warning}`;
      dashboardMessage.dataset.tone = 'warning';
    } else {
      dashboardMessage.textContent = action === 'set_status'
        ? `Order ${status}. WhatsApp status: ${result.whatsappStatus}.`
        : 'Notification sent.';
      dashboardMessage.dataset.tone = 'success';
    }
    await loadOrders();
  } catch (error) {
    dashboardMessage.textContent = error.message || 'Could not update this order.';
    dashboardMessage.dataset.tone = 'error';
  } finally {
    button.disabled = false;
  }
});

loadOrders();
