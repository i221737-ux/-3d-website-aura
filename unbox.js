// AURA — scroll-driven unboxing made from realistic product photos.
// As you scroll, 4 photos cross-fade with a slow cinematic push-in:
//   1. box closed → 2. lid lifting → 3. bottle out beside the box → 4. cap off, mist
// Photos live in photos/stages/<product>-1.jpg … -4.jpg

/* ================= PRODUCT SETTINGS (edit here) ================= */
const PRODUCTS = {
  loveSpell:  { name: 'AURA Love Spell Perfume (50ml)', price: 3499, whatsapp: '923070055110', stages: 'love-spell' },
  legacy:     { name: 'AURA Legacy Perfume',            price: 3499, whatsapp: '923070055110', stages: 'legacy' },
  oudRoyale:  { name: 'AURA Oud Royale Perfume (50ml)', price: 3499, whatsapp: '923070055110', stages: 'oud-royale' },
};
const PRODUCT = PRODUCTS[document.body.dataset.product || 'loveSpell'];
/* =============================================================== */

const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const seg = (p, a, b) => ease(clamp((p - a) / (b - a), 0, 1));
const lerp = (a, b, t) => a + (b - a) * t;

// ---------- checkout ----------
$('yr').textContent = new Date().getFullYear();
let qty = 1;
const fmt = n => 'Rs ' + n.toLocaleString('en-PK');
function updateOrder() {
  $('qty').textContent = qty;
  $('total').textContent = fmt(qty * PRODUCT.price);
  if (typeof renderSummary === 'function') renderSummary();
}
$('plus').onclick = () => { qty = Math.min(20, qty + 1); updateOrder(); };
$('minus').onclick = () => { qty = Math.max(1, qty - 1); updateOrder(); };
updateOrder();

const orderForm = $('orderForm');
if (orderForm) {
  const submitButton = $('orderBtn');
  const orderStatus = $('orderStatus');
  const whatsappOrderLink = $('whatsappOrderLink');
  let submitting = false;

  // Live order table: fills in as the customer types. The same details are sent to AURA's WhatsApp.
  const summary = document.createElement('div');
  summary.className = 'order-summary';
  summary.innerHTML = '<p class="order-summary-title">Your order</p><table><tbody></tbody></table>';
  orderForm.insertBefore(summary, submitButton);
  const esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  window.renderSummary = function renderSummary() {
    const v = id => ($(id) && $(id).value.trim()) || '—';
    const rows = [
      ['Product', PRODUCT.name], ['Quantity', qty], ['Price', fmt(PRODUCT.price)], ['Total', fmt(qty * PRODUCT.price)],
      ['Name', v('customerName')], ['WhatsApp', v('customerPhone')], ['Email', v('customerEmail')], ['Address', v('deliveryAddress')],
    ];
    summary.querySelector('tbody').innerHTML = rows.map(([k, val], i) =>
      `<tr${i === 3 ? ' class="total-row"' : ''}><th>${k}</th><td>${esc(val)}</td></tr>`).join('');
  };
  orderForm.addEventListener('input', renderSummary);
  renderSummary();

  function showOrderForm() {
    orderForm.hidden = false;
    orderForm.scrollIntoView({ behavior: 'smooth', block: 'center' });
    $('customerName').focus({ preventScroll: true });
  }

  $('showOrderForm').addEventListener('click', showOrderForm);
  document.querySelectorAll('a[href="#buy"]').forEach(link => {
    link.addEventListener('click', showOrderForm);
  });

  orderForm.addEventListener('submit', async event => {
    event.preventDefault();
    if (submitting || !orderForm.reportValidity()) return;
    submitting = true;
    submitButton.disabled = true;
    whatsappOrderLink.hidden = true;
    orderStatus.dataset.tone = '';
    orderStatus.textContent = 'Submitting your order…';

    try {
      const response = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productKey: document.body.dataset.product,
          quantity: qty,
          customerName: $('customerName').value,
          phone: $('customerPhone').value,
          email: $('customerEmail').value,
          address: $('deliveryAddress').value,
          whatsappConsent: $('whatsappConsent').checked,
          website: orderForm.elements.website.value,
        }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok) throw new Error(result.error || 'We could not submit your order. Please try again.');

      const message = [
        'Hello AURA, I have placed an order on your website.',
        `Order: ${result.orderId}`,
        `Product: ${PRODUCT.name}`,
        `Quantity: ${qty}`,
        `Total: ${fmt(qty * PRODUCT.price)}`,
        `Name: ${$('customerName').value.trim()}`,
        `WhatsApp: ${$('customerPhone').value.trim()}`,
        `Email: ${$('customerEmail').value.trim()}`,
        `Delivery address: ${$('deliveryAddress').value.trim()}`,
      ].join('\n');
      whatsappOrderLink.href = `https://wa.me/${PRODUCT.whatsapp}?text=${encodeURIComponent(message)}`;
      whatsappOrderLink.hidden = false;
      if (result.ownerWhatsappStatus === 'sent') {
        orderStatus.dataset.tone = 'success';
        orderStatus.textContent = `Order ${result.orderId.slice(0, 8).toUpperCase()} received! AURA has been sent your order on WhatsApp and will contact you soon.`;
        whatsappOrderLink.textContent = 'Chat with AURA on WhatsApp';
      } else {
      orderStatus.dataset.tone = result.emailStatus === 'failed' ? 'warning' : 'success';
      orderStatus.textContent = result.emailStatus === 'failed'
        ? `Order ${result.orderId} was saved, but the store email notification failed. Send the order details to AURA on WhatsApp below.`
        : $('whatsappConsent').checked
          ? `Order ${result.orderId} saved. Send the order details to AURA on WhatsApp below. We’ll message you after reviewing it.`
          : `Order ${result.orderId} saved. Send the order details to AURA on WhatsApp below. WhatsApp status updates are off for this order.`;
      }
      orderForm.reset();
      qty = 1;
      updateOrder();
    } catch (error) {
      orderStatus.dataset.tone = 'error';
      orderStatus.textContent = error.message || 'We could not submit your order. Please try again.';
    } finally {
      submitting = false;
      submitButton.disabled = false;
    }
  });
}

// ---------- build the photo stage ----------
const stage = $('stage');
stage.classList.add('photo-stage');
const STAGES = [1, 2, 3, 4].map(n => {
  const img = new Image();
  img.src = `photos/stages/${PRODUCT.stages}-${n}.jpg`;
  img.alt = ['Gift box closed', 'Lid lifting off the box', 'Perfume bottle beside the open box', 'Cap off, perfume mist spraying'][n - 1];
  img.decoding = 'async';
  if (n > 1) img.loading = 'eager';
  stage.appendChild(img);
  return img;
});
const shade = document.createElement('div'); shade.className = 'photo-shade'; stage.appendChild(shade);

// When each photo is fully visible on the scroll (0 → 1). Between them they cross-fade.
//            box closed   lid lifting   bottle out   cap off
const PEAKS = [0,          .3,           .55,         .78];
const FADE = .09; // how long each cross-fade lasts

// hide the loader once the first photo is ready
const loader = $('loader');
const hideLoader = () => { if (loader) { loader.style.opacity = 0; setTimeout(() => loader.remove(), 900); } };
STAGES[0].complete ? hideLoader() : (STAGES[0].onload = hideLoader, STAGES[0].onerror = hideLoader);
setTimeout(hideLoader, 4000);

// hint text no longer about 3D
const hint = $('hint');
if (hint) hint.innerHTML = '<span>↓ Scroll to unbox</span><span>✨ Watch it open</span>';

// ---------- scroll-driven story ----------
const scrolly = $('top');
let progress = 0, target = 0;
function readScroll() {
  const r = scrolly.getBoundingClientRect();
  target = clamp(-r.top / (scrolly.offsetHeight - innerHeight), 0, 1);
}
addEventListener('scroll', readScroll, { passive: true });
addEventListener('resize', readScroll);
readScroll();
const scrollToProgress = p => window.scrollTo({ top: scrolly.offsetTop + p * (scrolly.offsetHeight - innerHeight), behavior: 'smooth' });
const openBtn = $('openBtn');
if (openBtn) openBtn.onclick = () => scrollToProgress(target < .95 ? 1 : 0);

const caps = [...document.querySelectorAll('.cap')].map(el => ({ el, a: +el.dataset.a, b: +el.dataset.b }));
const heroCopy = document.querySelector('.hero-copy'), bar = $('bar'), reveal = $('reveal');

function render(p) {
  // photos: weight of each stage based on distance to its peak
  STAGES.forEach((img, i) => {
    let o;
    if (i === 0) o = 1; // bottom layer always there
    else o = seg(p, PEAKS[i] - FADE, PEAKS[i] + FADE * .2);
    img.style.opacity = o;
    // slow push-in: each photo drifts closer while it's on screen, like a moving camera
    const local = clamp((p - (PEAKS[i] - FADE)) / ((PEAKS[i + 1] ?? 1) - PEAKS[i] + FADE), 0, 1);
    const s = lerp(1.04, 1.14, local);
    const y = lerp(0, -1.5, local);
    img.style.transform = `translate3d(0, ${y}%, 0) scale(${s})`;
  });
  // text panels
  caps.forEach(c => {
    const o = clamp(Math.min((p - c.a) / .05, (c.b - p) / .05), 0, 1);
    c.el.style.opacity = o; c.el.style.setProperty('--dy', ((1 - o) * 20) + 'px'); c.el.style.visibility = o > .001 ? 'visible' : 'hidden';
  });
  const h = clamp(1 - p / .08, 0, 1);
  if (heroCopy) { heroCopy.style.opacity = h; heroCopy.style.pointerEvents = h > .3 ? 'auto' : 'none'; }
  if (hint) hint.style.opacity = h;
  if (bar) bar.style.transform = `scaleX(${p})`;
  // darker edges while a text panel is showing, so the words stay readable
  const panel = caps.reduce((m, c) => Math.max(m, +c.el.style.opacity || 0), h);
  shade.style.opacity = .35 + panel * .35;
  // final reveal (poster + price) fades in at the end
  if (reveal) {
    const r = seg(p, .86, .95);
    reveal.style.opacity = r; reveal.style.visibility = r > .01 ? 'visible' : 'hidden';
    const inner = reveal.querySelector('.reveal-in');
    if (inner) inner.style.transform = `translateY(${(1 - r) * 40}px) scale(${.97 + r * .03})`;
  }
}

let last = performance.now();
function loop(now) {
  const dt = Math.min((now - last) / 1000, .05); last = now;
  const next = lerp(progress, target, 1 - Math.exp(-dt * 7));
  if (Math.abs(next - progress) > .00005 || Math.abs(target - progress) > .00005) { progress = next; render(progress); }
  requestAnimationFrame(loop);
}
render(0);
requestAnimationFrame(loop);
