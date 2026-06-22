/**
 * ReceiptCraft — Application Logic
 * PDF Receipt Generator
 */

// ─── State ─────────────────────────────────
let items = [];
let logoDataURL = null;
let accentColor = '#6C63FF';
let itemCounter = 0;

// ─── Business Info Field IDs ─────────────────
const BIZ_FIELDS = ['biz-name','biz-email','biz-phone','biz-website','biz-address','biz-taxid','biz-regnum'];

// ─── Init ───────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  // Set today's date
  const today = new Date().toISOString().split('T')[0];
  document.getElementById('receipt-date').value = today;

  // Auto-generate receipt number
  const lastNum = localStorage.getItem('rc_last_num') || 0;
  document.getElementById('receipt-number').value = `REC-${String(parseInt(lastNum) + 1).padStart(4, '0')}`;

  // Restore saved business info
  loadBusinessInfo();

  // Wire business fields to auto-save on change
  BIZ_FIELDS.forEach(id => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('input', () => { saveBusinessInfo(); updatePreview(); });
  });

  // Restore saved business logo
  const savedLogo = localStorage.getItem('rc_biz_logo');
  if (savedLogo) {
    logoDataURL = savedLogo;
    document.getElementById('logo-preview').src = savedLogo;
    document.getElementById('logo-preview').style.display = 'block';
    document.getElementById('upload-placeholder').style.display = 'none';
    document.getElementById('remove-logo-btn').style.display = 'inline-block';
  }

  // Generate initial serial
  refreshSerial();

  // Add initial item
  addItem();

  // Initial preview
  updatePreview();
});

// ─── Business Info Persistence ───────────────
function saveBusinessInfo() {
  const data = {};
  BIZ_FIELDS.forEach(id => { data[id] = document.getElementById(id)?.value || ''; });
  localStorage.setItem('rc_biz_info', JSON.stringify(data));
  // Show saved dot indicator
  const dot = document.getElementById('biz-saved-dot');
  if (dot) dot.style.display = 'inline';
}

function loadBusinessInfo() {
  const raw = localStorage.getItem('rc_biz_info');
  if (!raw) return;
  try {
    const data = JSON.parse(raw);
    BIZ_FIELDS.forEach(id => {
      const el = document.getElementById(id);
      if (el && data[id] !== undefined) el.value = data[id];
    });
    const dot = document.getElementById('biz-saved-dot');
    if (dot) dot.style.display = 'inline';
  } catch(e) {}
}

// ─── Receipt Serial ──────────────────────────
function generateSerial() {
  const now = new Date();
  const dd   = String(now.getDate()).padStart(2,'0');
  const hh   = String(now.getHours()).padStart(2,'0');
  const mm   = String(now.getMinutes()).padStart(2,'0');
  const ss   = String(now.getSeconds()).padStart(2,'0');
  const rNum = document.getElementById('receipt-number')?.value?.replace(/[^a-zA-Z0-9]/g,'') || '0001';
  return `${dd}-${hh}-${mm}-${ss}-${rNum}`;
}

function refreshSerial() {
  const serial = generateSerial();
  const el = document.getElementById('receipt-serial');
  if (el) el.value = serial;
  return serial;
}

function onReceiptNumChange() {
  refreshSerial();
  updatePreview();
}

// ─── Tab Navigation ─────────────────────────
function switchTab(name, el) {
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
  document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
  el.classList.add('active');
  document.getElementById(`tab-${name}`).classList.add('active');
}

// ─── Logo Upload ────────────────────────────
function handleLogoUpload(event) {
  const file = event.target.files[0];
  if (!file) return;
  if (file.size > 2 * 1024 * 1024) {
    showToast('Logo must be under 2MB', 'error');
    return;
  }
  const reader = new FileReader();
  reader.onload = (e) => {
    logoDataURL = e.target.result;
    document.getElementById('logo-preview').src = logoDataURL;
    document.getElementById('logo-preview').style.display = 'block';
    document.getElementById('upload-placeholder').style.display = 'none';
    document.getElementById('remove-logo-btn').style.display = 'inline-block';
    // Persist logo with business info
    localStorage.setItem('rc_biz_logo', logoDataURL);
    updatePreview();
  };
  reader.readAsDataURL(file);
}

function removeLogo() {
  logoDataURL = null;
  document.getElementById('logo-preview').src = '';
  document.getElementById('logo-preview').style.display = 'none';
  document.getElementById('upload-placeholder').style.display = 'flex';
  document.getElementById('remove-logo-btn').style.display = 'none';
  document.getElementById('logo-input').value = '';
  localStorage.removeItem('rc_biz_logo');
  updatePreview();
}

// ─── Items Management ────────────────────────
function addItem() {
  itemCounter++;
  const id = itemCounter;
  items.push({ id, name: '', description: '', qty: 1, price: 0 });
  renderItems();
  updatePreview();
}

function removeItem(id) {
  items = items.filter(i => i.id !== id);
  renderItems();
  updatePreview();
}

function updateItem(id, field, value) {
  const item = items.find(i => i.id === id);
  if (!item) return;
  item[field] = field === 'qty' || field === 'price' ? parseFloat(value) || 0 : value;
  // Update line total display
  const totalEl = document.getElementById(`item-total-${id}`);
  if (totalEl) {
    const currency = document.getElementById('currency').value;
    totalEl.textContent = formatCurrency(item.qty * item.price, currency);
  }
  updatePreview();
}

function renderItems() {
  const list = document.getElementById('items-list');
  const countEl = document.getElementById('items-count');
  countEl.textContent = `${items.length} item${items.length !== 1 ? 's' : ''}`;

  list.innerHTML = '';
  items.forEach((item, index) => {
    const currency = document.getElementById('currency').value;
    const card = document.createElement('div');
    card.className = 'item-card';
    card.innerHTML = `
      <div class="item-card-header">
        <span class="item-num">#${String(index + 1).padStart(2, '0')}</span>
        <button class="item-remove" onclick="removeItem(${item.id})" title="Remove item">
          <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
            <polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4h6v2"/>
          </svg>
        </button>
      </div>
      <div class="form-group">
        <label class="form-label">Item Name</label>
        <input type="text" class="form-input" value="${escapeHtml(item.name)}" placeholder="Product or Service"
          oninput="updateItem(${item.id}, 'name', this.value)" />
      </div>
      <div class="form-group">
        <label class="form-label">Description (optional)</label>
        <input type="text" class="form-input" value="${escapeHtml(item.description)}" placeholder="Brief description..."
          oninput="updateItem(${item.id}, 'description', this.value)" />
      </div>
      <div class="item-row">
        <div class="form-group">
          <label class="form-label">Unit Price</label>
          <input type="number" class="form-input" value="${item.price}" min="0" step="0.01" placeholder="0.00"
            oninput="updateItem(${item.id}, 'price', this.value)" />
        </div>
        <div class="form-group">
          <label class="form-label">Qty</label>
          <input type="number" class="form-input" value="${item.qty}" min="1" step="1" placeholder="1"
            oninput="updateItem(${item.id}, 'qty', this.value)" />
        </div>
        <div class="form-group">
          <label class="form-label">Total</label>
          <div class="item-total" id="item-total-${item.id}">${formatCurrency(item.qty * item.price, currency)}</div>
        </div>
      </div>
    `;
    list.appendChild(card);
  });
}

// ─── Calculations ────────────────────────────
function getSubtotal() {
  return items.reduce((sum, item) => sum + item.qty * item.price, 0);
}

function getDiscount(subtotal) {
  const val = parseFloat(document.getElementById('discount-value').value) || 0;
  const type = document.getElementById('discount-type').value;
  if (type === 'percent') return subtotal * (val / 100);
  return Math.min(val, subtotal);
}

function getTax(afterDiscount) {
  const rate = parseFloat(document.getElementById('tax-rate').value) || 0;
  return afterDiscount * (rate / 100);
}

function getTotal() {
  const sub = getSubtotal();
  const disc = getDiscount(sub);
  const tax = getTax(sub - disc);
  return sub - disc + tax;
}

// ─── Formatting ─────────────────────────────
function formatCurrency(amount, currency) {
  const cur = currency || document.getElementById('currency').value || '$';
  return `${cur}${amount.toFixed(2)}`;
}

function formatDate(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr + 'T12:00:00');
  return d.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.appendChild(document.createTextNode(str || ''));
  return div.innerHTML;
}

// ─── Accent Color ────────────────────────────
function updateAccentColor(color) {
  accentColor = color;
  document.documentElement.style.setProperty('--accent', color);
  document.documentElement.style.setProperty('--accent-light', hexToRgba(color, 0.12));
  document.documentElement.style.setProperty('--accent-glow', hexToRgba(color, 0.3));
  updatePreview();
}

function setAccentColor(color) {
  document.getElementById('accent-color').value = color;
  updateAccentColor(color);
}

function hexToRgba(hex, alpha) {
  const r = parseInt(hex.slice(1,3), 16);
  const g = parseInt(hex.slice(3,5), 16);
  const b = parseInt(hex.slice(5,7), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

function autoIncrementReceiptNum() {
  const current = document.getElementById('receipt-number').value;
  const match = current.match(/(\d+)$/);
  if (match) {
    const num = parseInt(match[1]) + 1;
    document.getElementById('receipt-number').value = current.replace(/\d+$/, String(num).padStart(match[1].length, '0'));
  }
  refreshSerial();
  updatePreview();
}
// ─── Watermark Helpers ───────────────────────
function setWatermark(text) {
  const el = document.getElementById('watermark-text');
  if (el) { el.value = text; updatePreview(); }
}

function onWmOpacityChange(val) {
  const label = document.getElementById('wm-opacity-val');
  if (label) label.textContent = val + '%';
  updatePreview();
}

// ─── Preview Rendering ───────────────────────
function updatePreview() {
  const preview = document.getElementById('receipt-preview');
  const currency = document.getElementById('currency').value;
  const subtotal = getSubtotal();
  const discount = getDiscount(subtotal);
  const taxRate = parseFloat(document.getElementById('tax-rate').value) || 0;
  const taxLabel = document.getElementById('tax-label').value || 'Tax';
  const taxAmount = getTax(subtotal - discount);
  const total = subtotal - discount + taxAmount;
  const discountType = document.getElementById('discount-type').value;
  const discountVal = parseFloat(document.getElementById('discount-value').value) || 0;
  const paymentMethod = document.getElementById('payment-method').value;
  const notes = document.getElementById('receipt-notes').value;
  const receiptNum = document.getElementById('receipt-number').value;
  const receiptDate = document.getElementById('receipt-date').value;
  const receiptSerial = document.getElementById('receipt-serial')?.value || generateSerial();
  const wmText    = (document.getElementById('watermark-text')?.value || '').trim().toUpperCase();
  const wmOpacity = (parseInt(document.getElementById('watermark-opacity')?.value) || 8) / 100;
  const useLogoWm = document.getElementById('watermark-use-logo')?.checked;

  const bizName = document.getElementById('biz-name').value;
  const bizEmail = document.getElementById('biz-email').value;
  const bizPhone = document.getElementById('biz-phone').value;
  const bizWebsite = document.getElementById('biz-website').value;
  const bizAddress = document.getElementById('biz-address').value;
  const bizTaxId = document.getElementById('biz-taxid').value;

  const custName = document.getElementById('cust-name').value;
  const custEmail = document.getElementById('cust-email').value;
  const custPhone = document.getElementById('cust-phone').value;
  const custCompany = document.getElementById('cust-company').value;
  const custAddress = document.getElementById('cust-address').value;

  // Payment badge styling
  const paymentColors = {
    'Cash': { bg: '#d1fae5', color: '#065f46', border: '#34d399' },
    'Credit Card': { bg: '#ede9fe', color: '#5b21b6', border: '#8b5cf6' },
    'Debit Card': { bg: '#ede9fe', color: '#5b21b6', border: '#8b5cf6' },
    'Bank Transfer': { bg: '#dbeafe', color: '#1e40af', border: '#3b82f6' },
    'PayPal': { bg: '#dbeafe', color: '#1d4ed8', border: '#60a5fa' },
    'Stripe': { bg: '#ede9fe', color: '#4f46e5', border: '#6366f1' },
    'Check': { bg: '#fef9c3', color: '#92400e', border: '#fbbf24' },
    'Crypto': { bg: '#fff7ed', color: '#7c2d12', border: '#fb923c' },
  };
  const pStyle = paymentColors[paymentMethod] || { bg: '#f3f4f6', color: '#374151', border: '#d1d5db' };

  const accentHex = accentColor;

  // Items rows
  const itemRows = items.length === 0
    ? `<tr><td colspan="4" style="text-align:center;color:#9ca3af;padding:20px;font-size:13px;">No items added yet</td></tr>`
    : items.map((item, i) => `
        <tr>
          <td>
            <div style="font-weight:600;color:#1a1a2e;">${escapeHtml(item.name) || '<span style="color:#d1d5db">Unnamed item</span>'}</div>
            ${item.description ? `<div class="rp-item-desc">${escapeHtml(item.description)}</div>` : ''}
          </td>
          <td style="text-align:center;color:#6b7280;">${item.price > 0 ? formatCurrency(item.price, currency) : '—'}</td>
          <td style="text-align:center;color:#6b7280;">${item.qty}</td>
          <td style="text-align:right;font-weight:600;font-family:'JetBrains Mono',monospace;color:#1a1a2e;">${formatCurrency(item.qty * item.price, currency)}</td>
        </tr>
      `).join('');

  preview.innerHTML = `
    <!-- Watermark -->
    ${(wmText || (useLogoWm && logoDataURL)) ? `
    <div class="rp-watermark" aria-hidden="true" style="display:flex;align-items:center;justify-content:center;">
      ${(useLogoWm && logoDataURL) ? `
      <img src="${logoDataURL}" style="max-width:80%;max-height:80%;object-fit:contain;opacity:${wmOpacity};pointer-events:none;" />
      ` : `
      <svg width="100%" height="100%" xmlns="http://www.w3.org/2000/svg" style="position:absolute;inset:0;pointer-events:none;">
        <text
          x="50%" y="52%"
          text-anchor="middle"
          dominant-baseline="middle"
          transform="rotate(-42, 50%, 50%)"
          fill="${accentHex}"
          opacity="${wmOpacity}"
          font-size="130"
          font-weight="900"
          font-family="Inter,Arial,sans-serif"
          letter-spacing="8"
        >${escapeHtml(wmText)}</text>
      </svg>
      `}
    </div>` : ''}
    <!-- Receipt Header -->
    <div class="rp-header">
      <div class="rp-logo-area">
        ${logoDataURL ? `<img class="rp-logo" src="${logoDataURL}" alt="logo" style="display:block;" />` : ''}
        <div>
          <div class="rp-biz-name">${escapeHtml(bizName) || 'Your Business'}</div>
          ${bizAddress ? `<div class="rp-biz-tagline">${escapeHtml(bizAddress.split('\n')[0])}</div>` : ''}
        </div>
      </div>
      <div class="rp-receipt-badge">
        <div class="rp-receipt-title" style="color:${accentHex};">RECEIPT</div>
        <div class="rp-receipt-num">${escapeHtml(receiptNum) || 'REC-0001'}</div>
      </div>
    </div>

    <!-- Accent Bar -->
    <div class="rp-accent-bar" style="background:${accentHex};"></div>

    <!-- Info Section -->
    <div class="rp-info-section">
      <div class="rp-info-block">
        <div class="rp-info-label">Billed To</div>
        <div class="rp-info-value">${escapeHtml(custName) || 'Customer Name'}</div>
        ${custCompany ? `<div class="rp-info-sub">${escapeHtml(custCompany)}</div>` : ''}
        ${custEmail ? `<div class="rp-info-sub">${escapeHtml(custEmail)}</div>` : ''}
        ${custPhone ? `<div class="rp-info-sub">${escapeHtml(custPhone)}</div>` : ''}
        ${custAddress ? `<div class="rp-info-sub" style="white-space:pre-line;">${escapeHtml(custAddress)}</div>` : ''}
      </div>
      <div class="rp-info-block">
        <div class="rp-info-label">From</div>
        <div class="rp-info-value">${escapeHtml(bizName) || 'Your Business'}</div>
        ${bizEmail ? `<div class="rp-info-sub">${escapeHtml(bizEmail)}</div>` : ''}
        ${bizPhone ? `<div class="rp-info-sub">${escapeHtml(bizPhone)}</div>` : ''}
        ${bizWebsite ? `<div class="rp-info-sub">${escapeHtml(bizWebsite)}</div>` : ''}
        ${bizTaxId ? `<div class="rp-info-sub">Tax ID: ${escapeHtml(bizTaxId)}</div>` : ''}
      </div>
      <div class="rp-info-block">
        <div class="rp-info-label">Details</div>
        <div class="rp-info-value">${formatDate(receiptDate) || 'Date'}</div>
        <div class="rp-info-sub">Receipt No: <strong>${escapeHtml(receiptNum)}</strong></div>
        <div class="rp-info-sub" style="font-family:'JetBrains Mono',monospace;font-size:11px;color:#9ca3af;">Serial: ${escapeHtml(receiptSerial)}</div>
        <div class="rp-info-sub" style="margin-top:8px;">
          <span style="background:${pStyle.bg};color:${pStyle.color};border:1px solid ${pStyle.border};padding:3px 10px;border-radius:12px;font-size:11px;font-weight:700;">
            ${escapeHtml(paymentMethod)}
          </span>
        </div>
      </div>
    </div>

    <!-- Items Table -->
    <div class="rp-table-section">
      <table class="rp-table">
        <thead>
          <tr>
            <th style="background:${accentHex};">Description</th>
            <th style="background:${accentHex};text-align:center;">Unit Price</th>
            <th style="background:${accentHex};text-align:center;">Qty</th>
            <th style="background:${accentHex};text-align:right;">Amount</th>
          </tr>
        </thead>
        <tbody>
          ${itemRows}
        </tbody>
      </table>
    </div>

    <!-- Totals -->
    <div class="rp-totals-section">
      <div class="rp-totals-box">
        <div class="rp-total-row">
          <span class="label">Subtotal</span>
          <span class="value">${formatCurrency(subtotal, currency)}</span>
        </div>
        ${discount > 0 ? `
        <div class="rp-total-row discount">
          <span class="label">Discount (${discountType === 'percent' ? discountVal + '%' : formatCurrency(discountVal, currency)})</span>
          <span class="value">−${formatCurrency(discount, currency)}</span>
        </div>` : ''}
        ${taxRate > 0 ? `
        <div class="rp-total-row tax">
          <span class="label">${escapeHtml(taxLabel)} (${taxRate}%)</span>
          <span class="value">${formatCurrency(taxAmount, currency)}</span>
        </div>` : ''}
        <hr class="rp-divider" />
        <div class="rp-grand-total" style="background:${accentHex};">
          <span class="label">TOTAL DUE</span>
          <span class="value">${formatCurrency(total, currency)}</span>
        </div>
      </div>
    </div>

    ${notes ? `
    <!-- Notes -->
    <div class="rp-notes-section">
      <div class="rp-notes-title">Notes & Terms</div>
      <div class="rp-notes-text">${escapeHtml(notes)}</div>
    </div>` : ''}

    <!-- Footer -->
    <div class="rp-footer">
      <div class="rp-footer-brand" style="color:${accentHex};opacity:0.4;">RECEIPTCRAFT</div>
      <div class="rp-footer-date">${formatDate(receiptDate)}</div>
    </div>
  `;
}

// ─── PDF Download ────────────────────────────
async function downloadPDF() {
  const btn = document.getElementById('download-btn');
  const originalHTML = btn.innerHTML;
  btn.innerHTML = `<svg class="spin-icon" width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" opacity="0.3"/><path d="M12 3a9 9 0 019 9"/></svg> Generating...`;
  btn.disabled = true;

  try {
    const preview = document.getElementById('receipt-preview');

    // Save current scroll and ensure full content visible
    const originalStyle = {
      maxHeight: preview.style.maxHeight,
      overflow: preview.style.overflow,
    };
    preview.style.maxHeight = 'none';
    preview.style.overflow = 'visible';

    await new Promise(r => setTimeout(r, 100));

    const canvas = await html2canvas(preview, {
      scale: 2,
      useCORS: true,
      backgroundColor: '#ffffff',
      logging: false,
    });

    // Restore
    preview.style.maxHeight = originalStyle.maxHeight;
    preview.style.overflow = originalStyle.overflow;

    const { jsPDF } = window.jspdf;
    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
    });

    const pdfW = pdf.internal.pageSize.getWidth();
    const pdfH = pdf.internal.pageSize.getHeight();
    const imgW = canvas.width;
    const imgH = canvas.height;
    const ratio = pdfW / (imgW / 2 * 0.264583);
    const imgHeightMM = (imgH / 2) * 0.264583;

    const imgData = canvas.toDataURL('image/jpeg', 0.95);

    let y = 0;
    while (y < imgHeightMM) {
      if (y > 0) pdf.addPage();
      pdf.addImage(imgData, 'JPEG', 0, -y, pdfW, imgHeightMM);
      y += pdfH;
    }

    const receiptNum = document.getElementById('receipt-number').value || 'receipt';
    const bizName = document.getElementById('biz-name').value || 'receipt';
    const filename = `${bizName.replace(/\s+/g,'-')}_${receiptNum}.pdf`.toLowerCase();
    pdf.save(filename);

    showToast('✓ PDF downloaded successfully!', 'success');

    // Save last receipt number to localStorage
    const numMatch = receiptNum.match(/(\d+)$/);
    if (numMatch) localStorage.setItem('rc_last_num', parseInt(numMatch[1]));

  } catch (err) {
    console.error(err);
    showToast('Failed to generate PDF. Try again.', 'error');
  }

  btn.innerHTML = originalHTML;
  btn.disabled = false;
}

// ─── Print ───────────────────────────────────
function printReceipt() {
  const preview = document.getElementById('receipt-preview');
  const w = window.open('', '_blank');
  w.document.write(`
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <title>Receipt</title>
      <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet">
      <link rel="stylesheet" href="style.css">
      <style>
        body { background: white; margin: 0; padding: 20px; }
        .receipt-preview { box-shadow: none; max-width: 100%; }
      </style>
    </head>
    <body>
      <div class="receipt-preview">${preview.innerHTML}</div>
      <script>window.onload = () => { window.print(); window.close(); }<\/script>
    </body>
    </html>
  `);
  w.document.close();
}

// ─── Save / Load Receipts ────────────────────
function saveReceipt() {
  const data = collectFormData();
  const receipts = JSON.parse(localStorage.getItem('rc_receipts') || '[]');

  // Check for existing receipt with same number
  const existingIdx = receipts.findIndex(r => r.receiptNumber === data.receiptNumber);
  if (existingIdx >= 0) {
    receipts[existingIdx] = { ...data, savedAt: new Date().toISOString() };
  } else {
    receipts.unshift({ ...data, savedAt: new Date().toISOString() });
  }

  localStorage.setItem('rc_receipts', JSON.stringify(receipts.slice(0, 50)));
  showToast('✓ Receipt saved!', 'success');
}

function loadSavedReceipts() {
  const receipts = JSON.parse(localStorage.getItem('rc_receipts') || '[]');
  const list = document.getElementById('saved-list');

  if (receipts.length === 0) {
    list.innerHTML = '<p class="empty-state">No saved receipts yet.<br>Fill out the form and click "Save Receipt".</p>';
  } else {
    list.innerHTML = receipts.map((r, i) => `
      <div class="saved-item">
        <div class="saved-item-title">${escapeHtml(r.receiptNumber)} — ${escapeHtml(r.bizName || 'Unnamed')}</div>
        <div class="saved-item-meta">
          <span>${escapeHtml(r.custName || 'No customer')}</span>
          <span>${r.currency}${r.total ? r.total.toFixed(2) : '0.00'}</span>
        </div>
        <div class="saved-item-meta">
          <span>${new Date(r.savedAt).toLocaleDateString()}</span>
        </div>
        <div class="saved-item-actions">
          <button class="btn-load" onclick="loadReceipt(${i})">Load</button>
          <button class="btn-delete" onclick="deleteReceipt(${i})">Delete</button>
        </div>
      </div>
    `).join('');
  }

  document.getElementById('drawer-overlay').classList.add('open');
  document.getElementById('saved-drawer').classList.add('open');
}

function closeSavedDrawer() {
  document.getElementById('drawer-overlay').classList.remove('open');
  document.getElementById('saved-drawer').classList.remove('open');
}

function loadReceipt(index) {
  const receipts = JSON.parse(localStorage.getItem('rc_receipts') || '[]');
  const data = receipts[index];
  if (!data) return;

  applyFormData(data);
  closeSavedDrawer();
  showToast('✓ Receipt loaded!', 'success');
  updatePreview();
}

function deleteReceipt(index) {
  if (!confirm('Delete this receipt?')) return;
  const receipts = JSON.parse(localStorage.getItem('rc_receipts') || '[]');
  receipts.splice(index, 1);
  localStorage.setItem('rc_receipts', JSON.stringify(receipts));
  loadSavedReceipts();
  showToast('Receipt deleted', 'error');
}

function collectFormData() {
  const subtotal = getSubtotal();
  const discount = getDiscount(subtotal);
  const taxAmount = getTax(subtotal - discount);
  const total = subtotal - discount + taxAmount;

  return {
    receiptNumber: document.getElementById('receipt-number').value,
    receiptSerial: document.getElementById('receipt-serial')?.value || generateSerial(),
    receiptDate: document.getElementById('receipt-date').value,
    currency: document.getElementById('currency').value,
    paymentMethod: document.getElementById('payment-method').value,
    taxRate: document.getElementById('tax-rate').value,
    taxLabel: document.getElementById('tax-label').value,
    discountValue: document.getElementById('discount-value').value,
    discountType: document.getElementById('discount-type').value,
    watermarkText: document.getElementById('watermark-text')?.value,
    watermarkOpacity: document.getElementById('watermark-opacity')?.value,
    watermarkUseLogo: document.getElementById('watermark-use-logo')?.checked,
    accentColor: accentColor,
    notes: document.getElementById('receipt-notes').value,
    bizName: document.getElementById('biz-name').value,
    bizEmail: document.getElementById('biz-email').value,
    bizPhone: document.getElementById('biz-phone').value,
    bizWebsite: document.getElementById('biz-website').value,
    bizAddress: document.getElementById('biz-address').value,
    bizTaxId: document.getElementById('biz-taxid').value,
    bizRegnum: document.getElementById('biz-regnum').value,
    custName: document.getElementById('cust-name').value,
    custEmail: document.getElementById('cust-email').value,
    custPhone: document.getElementById('cust-phone').value,
    custCompany: document.getElementById('cust-company').value,
    custAddress: document.getElementById('cust-address').value,
    logo: logoDataURL,
    items: JSON.parse(JSON.stringify(items)),
    total,
  };
}

function applyFormData(data) {
  setField('receipt-number', data.receiptNumber);
  setField('receipt-date', data.receiptDate);
  setField('currency', data.currency);
  setField('payment-method', data.paymentMethod);
  setField('tax-rate', data.taxRate);
  setField('tax-label', data.taxLabel);
  setField('discount-value', data.discountValue);
  setField('discount-type', data.discountType);
  setField('watermark-text', data.watermarkText);
  setField('watermark-opacity', data.watermarkOpacity);
  if (document.getElementById('watermark-opacity')) {
    onWmOpacityChange(data.watermarkOpacity || 8);
  }
  if (document.getElementById('watermark-use-logo')) {
    document.getElementById('watermark-use-logo').checked = !!data.watermarkUseLogo;
  }
  setField('receipt-notes', data.notes);
  setField('biz-name', data.bizName);
  setField('biz-email', data.bizEmail);
  setField('biz-phone', data.bizPhone);
  setField('biz-website', data.bizWebsite);
  setField('biz-address', data.bizAddress);
  setField('biz-taxid', data.bizTaxId);
  setField('biz-regnum', data.bizRegnum);
  setField('cust-name', data.custName);
  setField('cust-email', data.custEmail);
  setField('cust-phone', data.custPhone);
  setField('cust-company', data.custCompany);
  setField('cust-address', data.custAddress);
  // Restore saved serial if present, otherwise regenerate
  if (data.receiptSerial) setField('receipt-serial', data.receiptSerial);
  else refreshSerial();

  if (data.accentColor) {
    document.getElementById('accent-color').value = data.accentColor;
    updateAccentColor(data.accentColor);
  }

  if (data.logo) {
    logoDataURL = data.logo;
    document.getElementById('logo-preview').src = data.logo;
    document.getElementById('logo-preview').style.display = 'block';
    document.getElementById('upload-placeholder').style.display = 'none';
    document.getElementById('remove-logo-btn').style.display = 'inline-block';
  } else {
    removeLogo();
  }

  items = data.items || [];
  itemCounter = Math.max(...items.map(i => i.id), 0);
  renderItems();
}

function setField(id, value) {
  const el = document.getElementById(id);
  if (el && value !== undefined) el.value = value;
}

// ─── Clear Form ───────────────────────────────
function clearForm() {
  if (!confirm('Start a new receipt? Current data will be cleared.')) return;

  // Clear only non-business fields
  const bizSet = new Set(BIZ_FIELDS);
  document.querySelectorAll('.form-input, .form-textarea').forEach(el => {
    if (bizSet.has(el.id)) return; // keep business info
    if (el.id === 'receipt-serial') return; // regenerated below
    if (el.readOnly) return;
    if (el.type === 'number') el.value = el.id === 'tax-rate' || el.id === 'discount-value' ? '0' : '';
    else if (el.tagName === 'SELECT') el.selectedIndex = 0;
    else el.value = '';
  });

  const today = new Date().toISOString().split('T')[0];
  document.getElementById('receipt-date').value = today;

  const lastNum = localStorage.getItem('rc_last_num') || 0;
  document.getElementById('receipt-number').value = `REC-${String(parseInt(lastNum) + 1).padStart(4, '0')}`;

  // Logo stays (it's business info)
  items = [];
  itemCounter = 0;
  renderItems();
  setAccentColor('#6C63FF');
  refreshSerial();
  addItem();
  updatePreview();
}

// ─── Toast ────────────────────────────────────
function showToast(message, type = '') {
  const toast = document.getElementById('toast');
  toast.textContent = message;
  toast.className = `toast show ${type}`;
  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => {
    toast.classList.remove('show');
  }, 3000);
}

// ─── CSS Spin Animation for Download Btn ──────
const style = document.createElement('style');
style.textContent = `
  @keyframes spin { to { transform: rotate(360deg); } }
  .spin-icon { animation: spin 0.8s linear infinite; }
  #download-btn:disabled { opacity: 0.7; cursor: not-allowed; }
`;
document.head.appendChild(style);
