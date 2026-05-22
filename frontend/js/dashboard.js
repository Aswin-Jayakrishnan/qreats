// Dashboard JS
document.addEventListener('DOMContentLoaded', async () => {
  if (!auth.requireAuth()) return;

  const user = auth.getUser();
  const restaurant = auth.getRestaurant();

  // Set user info in sidebar
  document.getElementById('sidebarUserName').textContent = user?.name || 'Owner';
  document.getElementById('sidebarUserRole').textContent = restaurant?.name || 'Restaurant';
  if (user) {
    document.getElementById('sidebarAvatar').textContent = utils.getInitials(user.name);
  }

  initSidebar();
  setActivePage();
  await loadDashboard();

  // Socket.io Real-time connection
  if (restaurant && window.io) {
    const socket = io();
    socket.emit('join_restaurant', restaurant._id);
    
    socket.on('new_order', (data) => {
      // Trigger notification sound and vibration
      utils.triggerNotificationAlert('new_order');
      
      // Show notification
      toast.success(`
        <div>🔔 New Order! Table ${data.tableNumber || 'N/A'} - ₹${data.order.totalAmount}</div>
        <button class="btn btn-sm btn-ghost mt-sm" onclick="navigate('live')" style="padding:4px 8px">View Live Orders →</button>
      `, 'New Order Received', 10000);
      
      // Update badge
      const badge = document.getElementById('liveBadge');
      if (badge) {
        badge.style.display = 'inline-block';
        badge.textContent = parseInt(badge.textContent || 0) + 1;
      }
      
      // Increment pending orders stat
      const pendingEl = document.getElementById('statPending');
      if (pendingEl && pendingEl.textContent !== '—') {
        pendingEl.textContent = parseInt(pendingEl.textContent) + 1;
      }
      
      // Auto refresh live orders if on that page
      const livePage = document.getElementById('page-live');
      if (livePage && !livePage.classList.contains('hidden')) {
        loadLiveOrders();
      }
    });

    socket.on('order_updated', () => {
      const livePage = document.getElementById('page-live');
      if (livePage && !livePage.classList.contains('hidden')) {
        loadLiveOrders();
      }
    });
  }

  // Logout
  document.getElementById('logoutBtn')?.addEventListener('click', () => {
    auth.clear();
    window.location.href = '/pages/login.html';
  });
});

function setActivePage() {
  const page = new URLSearchParams(window.location.search).get('page') || 'overview';
  document.querySelectorAll('.sidebar-nav-item').forEach(el => {
    el.classList.toggle('active', el.dataset.page === page);
  });
  document.querySelectorAll('.dash-page').forEach(el => {
    el.classList.toggle('hidden', el.id !== `page-${page}`);
  });
  const pageNames = {
    overview: 'Dashboard', orders: 'Orders', menu: 'Menu Management',
    tables: 'Tables & QR', settings: 'Settings', live: 'Live Orders'
  };
  document.getElementById('topbarTitle').textContent = pageNames[page] || 'Dashboard';

  if (page === 'orders') loadOrders();
  else if (page === 'menu') loadMenu();
  else if (page === 'tables') loadTables();
  else if (page === 'live') loadLiveOrders();
  else if (page === 'settings') loadSettings();
}

async function loadDashboard() {
  try {
    const data = await api.restaurant.dashboard();
    const { stats, recentOrders, weeklyOrders, restaurant } = data;

    // Update stat cards
    const setEl = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
    setEl('statTotalOrders', stats.totalOrders);
    setEl('statTodayOrders', stats.todayOrders);
    setEl('statPending', stats.pendingOrders);
    setEl('statRevenue', utils.formatCurrency(stats.todayRevenue));
    setEl('statTotalRevenue', utils.formatCurrency(stats.totalRevenue));
    setEl('statMenuItems', stats.totalMenuItems);
    setEl('statTables', stats.totalTables);

    renderRecentOrders(recentOrders);
    renderWeeklyChart(weeklyOrders);
  } catch (err) {
    toast.error(err.message);
  }
}

function renderRecentOrders(orders) {
  const tbody = document.getElementById('recentOrdersBody');
  if (!tbody) return;
  if (!orders?.length) {
    tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;padding:40px;color:var(--grey-3)">No orders yet</td></tr>`;
    return;
  }
  tbody.innerHTML = orders.map(o => `
    <tr>
      <td><span class="order-id">${o.orderId}</span></td>
      <td>${o.tableNumber || 'N/A'}</td>
      <td>${o.customer?.name || 'Guest'}</td>
      <td>${o.items?.length || 0} items</td>
      <td>${utils.formatCurrency(o.totalAmount)}</td>
      <td><span class="status-badge ${o.status}">${o.status}</span></td>
      <td style="color:var(--grey-3);font-size:0.8rem">${utils.timeAgo(o.createdAt)}</td>
    </tr>
  `).join('');
}

function renderWeeklyChart(data) {
  const container = document.getElementById('weeklyChart');
  if (!container) return;
  const days = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
  const max = Math.max(...(data?.map(d => d.count) || [1]), 1);
  const bars = (data || []).map(d => {
    const h = Math.max(8, (d.count / max) * 140);
    return `<div class="chart-bar-wrapper">
      <div class="chart-bar" style="height:${h}px" title="${d.count} orders"></div>
      <span class="chart-bar-label">${days[d._id - 1] || '?'}</span>
    </div>`;
  });
  container.innerHTML = bars.join('') || '<p style="color:var(--grey-3);margin:auto">No data</p>';
}

// ---- ORDERS ----
async function loadOrders(status = '', page = 1) {
  const container = document.getElementById('ordersTableBody');
  if (!container) return;
  utils.showLoading('#ordersTableBody', 'Loading orders...');
  try {
    const q = utils.buildQuery({ status, page, limit: 15 });
    const data = await api.orders.getAll(q);
    container.innerHTML = '';
    if (!data.orders?.length) {
      container.innerHTML = `<tr><td colspan="7" style="text-align:center;padding:40px;color:var(--grey-3)">No orders found</td></tr>`;
      return;
    }
    container.innerHTML = data.orders.map(o => `
      <tr>
        <td><span class="order-id">${o.orderId}</span></td>
        <td>${o.tableNumber || '—'}</td>
        <td>${o.customer?.name || 'Guest'}</td>
        <td>${o.items?.length} items</td>
        <td>${utils.formatCurrency(o.totalAmount)}</td>
        <td><span class="status-badge ${o.status}">${o.status}</span></td>
        <td>
          <div class="flex gap-sm">
            <button class="btn btn-sm btn-ghost" onclick="viewOrder('${o._id}')">View</button>
            ${o.status !== 'completed' && o.status !== 'cancelled' ? `<button class="btn btn-sm btn-primary" onclick="updateStatus('${o._id}','${o.status}')">Update</button>` : ''}
          </div>
        </td>
      </tr>
    `).join('');
  } catch (err) { toast.error(err.message); }
}

async function viewOrder(id) {
  try {
    const data = await api.orders.getOne(id);
    const o = data.order;
    const itemsHTML = o.items.map(i => `
      <div class="flex justify-between" style="padding:8px 0;border-bottom:1px solid var(--dark-3)">
        <span>${i.name} × ${i.quantity}</span>
        <span style="color:var(--gold)">${utils.formatCurrency(i.subtotal)}</span>
      </div>`).join('');
    modal.create(`
      <div class="flex flex-col gap-md">
        <div class="flex justify-between"><span style="color:var(--grey-3)">Order ID</span><strong class="text-gold">${o.orderId}</strong></div>
        <div class="flex justify-between"><span style="color:var(--grey-3)">Table</span><span>${o.tableNumber || 'N/A'}</span></div>
        <div class="flex justify-between"><span style="color:var(--grey-3)">Customer</span><span>${o.customer?.name || 'Guest'}</span></div>
        <div class="flex justify-between"><span style="color:var(--grey-3)">Status</span><span class="status-badge ${o.status}">${o.status}</span></div>
        <div class="divider"></div>
        ${itemsHTML}
        <div class="flex justify-between mt-md"><span style="color:var(--grey-3)">Subtotal</span><span>${utils.formatCurrency(o.subtotal)}</span></div>
        <div class="flex justify-between"><span style="color:var(--grey-3)">GST (${o.gst?.percentage}%)</span><span>${utils.formatCurrency(o.gst?.amount)}</span></div>
        <div class="flex justify-between" style="font-size:1.1rem;font-weight:800;"><span>Total</span><span class="text-gold">${utils.formatCurrency(o.totalAmount)}</span></div>
      </div>
    `, { title: 'Order Details', subtitle: utils.formatDateTime(o.createdAt) });
  } catch (err) { toast.error(err.message); }
}

async function updateStatus(id, currentStatus) {
  const statuses = ['pending','accepted','preparing','ready','completed','cancelled'];
  const nextIdx = statuses.indexOf(currentStatus) + 1;
  const nextStatus = statuses[nextIdx] || currentStatus;
  const modalId = modal.create(`
    <div class="flex flex-col gap-md">
      <p style="color:var(--grey-3)">Current: <span class="status-badge ${currentStatus}">${currentStatus}</span></p>
      <div class="form-group">
        <label class="form-label">New Status</label>
        <select class="form-control" id="newStatusSelect">
          ${statuses.map(s => `<option value="${s}" ${s === nextStatus ? 'selected' : ''}>${s}</option>`).join('')}
        </select>
      </div>
      <div class="form-group">
        <label class="form-label">Note (optional)</label>
        <input class="form-control" id="statusNote" placeholder="e.g. Ready in 10 minutes">
      </div>
      <button class="btn btn-primary btn-full" onclick="confirmUpdateStatus('${id}')">Update Status</button>
    </div>
  `, { title: 'Update Order Status' });
  window._activeModalId = modalId;
}

async function confirmUpdateStatus(id) {
  const status = document.getElementById('newStatusSelect')?.value;
  const note = document.getElementById('statusNote')?.value;
  try {
    await api.orders.updateStatus(id, { status, note });
    toast.success(`Order status updated to ${status}`);
    modal.closeAll();
    loadOrders();
  } catch (err) { toast.error(err.message); }
}

// ---- MENU ----
let allMenuItems = [];

async function loadMenu() {
  const grid = document.getElementById('menuGrid');
  if (!grid) return;
  utils.showLoading('#menuGrid', 'Loading menu...');
  try {
    const data = await api.menu.getAll();
    allMenuItems = data.items || [];
    renderMenuGrid(allMenuItems);
  } catch (err) { toast.error(err.message); }
}

function renderMenuGrid(items) {
  const grid = document.getElementById('menuGrid');
  if (!items?.length) {
    utils.showEmpty(grid, '🍽️', 'No menu items', 'Add your first menu item to get started', `<button class="btn btn-primary" onclick="openAddMenuModal()">+ Add Item</button>`);
    return;
  }
  grid.innerHTML = items.map(item => `
    <div class="menu-card" id="menuCard-${item._id}">
      <div class="menu-card-img">${item.image ? `<img src="${item.image}" alt="${item.name}" style="width:100%;height:100%;object-fit:cover">` : utils.getCategoryEmoji(item.category)}</div>
      <div class="menu-card-body">
        <div class="menu-card-category">${utils.getCategoryEmoji(item.category)} ${item.category}</div>
        <div class="menu-card-name">${item.name}</div>
        <div class="menu-card-desc">${item.description || ''}</div>
        <div class="menu-card-footer">
          <span class="menu-card-price">${utils.formatCurrency(item.price)}</span>
          <div class="menu-card-actions">
            <label class="toggle-switch" title="${item.isAvailable ? 'Available' : 'Unavailable'}">
              <input type="checkbox" ${item.isAvailable ? 'checked' : ''} onchange="toggleItem('${item._id}',this)">
              <span class="toggle-slider"></span>
            </label>
            <button class="btn btn-icon btn-ghost btn-sm" onclick="openEditMenuModal('${item._id}')" title="Edit">✏️</button>
            <button class="btn btn-icon btn-danger btn-sm" onclick="deleteMenuItem('${item._id}')" title="Delete">🗑️</button>
          </div>
        </div>
      </div>
    </div>
  `).join('');
}

async function toggleItem(id, checkbox) {
  try {
    await api.menu.toggle(id);
    toast.success(checkbox.checked ? 'Item enabled' : 'Item disabled');
  } catch (err) { toast.error(err.message); checkbox.checked = !checkbox.checked; }
}

async function deleteMenuItem(id) {
  if (!confirm('Delete this menu item?')) return;
  try {
    await api.menu.delete(id);
    toast.success('Menu item deleted');
    loadMenu();
  } catch (err) { toast.error(err.message); }
}

function openAddMenuModal() {
  const modalId = modal.create(menuItemForm(), { title: 'Add Menu Item', size: 'lg' });
  document.getElementById('menuItemForm')?.addEventListener('submit', (e) => submitMenuItemForm(e, null));
}

function openEditMenuModal(id) {
  const item = allMenuItems.find(i => i._id === id);
  if (!item) return;
  modal.create(menuItemForm(item), { title: 'Edit Menu Item', size: 'lg' });
  document.getElementById('menuItemForm')?.addEventListener('submit', (e) => submitMenuItemForm(e, id));
}

function menuItemForm(item = {}) {
  const cats = ['Beverages','Snacks','Main Course','Desserts','Special Offers','Starters','Breads','Rice & Biryani','Soups','Salads'];
  return `
    <form id="menuItemForm" class="flex flex-col gap-md">
      <div class="grid-2 grid gap-md">
        <div class="form-group">
          <label class="form-label">Item Name *</label>
          <input class="form-control" name="name" value="${item.name||''}" placeholder="e.g. Chicken Biryani" required>
        </div>
        <div class="form-group">
          <label class="form-label">Price (₹) *</label>
          <input class="form-control" name="price" type="number" value="${item.price||''}" placeholder="0.00" required min="0">
        </div>
      </div>
      <div class="form-group">
        <label class="form-label">Description</label>
        <textarea class="form-control" name="description" rows="2" placeholder="Short description...">${item.description||''}</textarea>
      </div>
      <div class="grid-2 grid gap-md">
        <div class="form-group">
          <label class="form-label">Category *</label>
          <select class="form-control" name="category" required>
            ${cats.map(c => `<option value="${c}" ${item.category===c?'selected':''}>${c}</option>`).join('')}
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">Prep Time (minutes)</label>
          <input class="form-control" name="preparationTime" type="number" value="${item.preparationTime||15}" min="1">
        </div>
      </div>
      <div class="flex gap-xl">
        <label class="flex items-center gap-sm" style="cursor:pointer">
          <input type="checkbox" name="isVeg" ${item.isVeg!==false?'checked':''}>
          <span style="font-size:0.875rem">Vegetarian</span>
        </label>
        <label class="flex items-center gap-sm" style="cursor:pointer">
          <input type="checkbox" name="isSpicy" ${item.isSpicy?'checked':''}>
          <span style="font-size:0.875rem">🌶️ Spicy</span>
        </label>
        <label class="flex items-center gap-sm" style="cursor:pointer">
          <input type="checkbox" name="isFeatured" ${item.isFeatured?'checked':''}>
          <span style="font-size:0.875rem">⭐ Featured</span>
        </label>
      </div>
      <div class="form-group">
        <label class="form-label">Food Image</label>
        <input class="form-control" name="image" type="file" accept="image/*">
      </div>
      <button type="submit" class="btn btn-primary btn-full">Save Menu Item</button>
    </form>
  `;
}

async function submitMenuItemForm(e, id) {
  e.preventDefault();
  const form = e.target;
  const fd = new FormData(form);
  fd.set('isVeg', form.elements.isVeg.checked);
  fd.set('isSpicy', form.elements.isSpicy?.checked || false);
  fd.set('isFeatured', form.elements.isFeatured?.checked || false);
  const btn = form.querySelector('[type=submit]');
  btn.textContent = 'Saving...'; btn.disabled = true;
  try {
    if (id) { await api.menu.update(id, fd); toast.success('Menu item updated!'); }
    else { await api.menu.add(fd); toast.success('Menu item added!'); }
    modal.closeAll();
    loadMenu();
  } catch (err) { toast.error(err.message); btn.textContent = 'Save Menu Item'; btn.disabled = false; }
}

// ---- TABLES ----
async function loadTables() {
  const container = document.getElementById('tablesGrid');
  if (!container) return;
  utils.showLoading('#tablesGrid');
  try {
    const data = await api.tables.getAll();
    if (!data.tables?.length) {
      utils.showEmpty(container, '🪑', 'No tables yet', 'Add tables to generate QR codes', `<button class="btn btn-primary" onclick="openAddTableModal()">+ Add Table</button>`);
      return;
    }
    container.innerHTML = data.tables.map(t => `
      <div class="card card-gold" style="text-align:center">
        <div style="font-size:0.8rem;color:var(--gold);font-weight:700;margin-bottom:8px">TABLE ${t.tableNumber}</div>
        <div style="font-size:0.75rem;color:var(--grey-3);margin-bottom:12px">${t.location} · Cap: ${t.capacity}</div>
        ${t.qrCode ? `<div class="qr-card-code" style="width:140px;height:140px;margin:0 auto 12px"><img src="${t.qrCode}" alt="QR"></div>` : '<div style="height:140px;display:flex;align-items:center;justify-content:center;color:var(--grey-3)">No QR</div>'}
        <div class="flex gap-sm justify-center flex-wrap mt-sm">
          <button class="btn btn-sm btn-outline" onclick="downloadQR('${t._id}','${t.tableNumber}')">⬇️ Download</button>
          <button class="btn btn-sm btn-ghost" onclick="regenerateQR('${t._id}')">🔄 Regen</button>
          <button class="btn btn-sm btn-danger" onclick="deleteTable('${t._id}')">🗑️</button>
        </div>
      </div>
    `).join('');
  } catch (err) { toast.error(err.message); }
}

function openAddTableModal() {
  modal.create(`
    <form id="addTableForm" class="flex flex-col gap-md" onsubmit="submitAddTable(event)">
      <div class="form-group"><label class="form-label">Table Number *</label><input class="form-control" name="tableNumber" placeholder="e.g. 1, A1, T01" required></div>
      <div class="grid-2 grid gap-md">
        <div class="form-group"><label class="form-label">Capacity</label><input class="form-control" name="capacity" type="number" value="4" min="1"></div>
        <div class="form-group"><label class="form-label">Location</label>
          <select class="form-control" name="location">
            <option>Indoor</option><option>Outdoor</option><option>Rooftop</option><option>VIP</option>
          </select>
        </div>
      </div>
      <button type="submit" class="btn btn-primary btn-full">Create Table & Generate QR</button>
    </form>
  `, { title: 'Add New Table' });
}

async function submitAddTable(e) {
  e.preventDefault();
  const form = e.target;
  const data = { tableNumber: form.tableNumber.value, capacity: form.capacity.value, location: form.location.value };
  const btn = form.querySelector('[type=submit]'); btn.textContent = 'Generating...'; btn.disabled = true;
  try {
    await api.tables.create(data);
    toast.success('Table created with QR code!');
    modal.closeAll();
    loadTables();
  } catch (err) { toast.error(err.message); btn.textContent = 'Create Table & Generate QR'; btn.disabled = false; }
}

async function regenerateQR(id) {
  try {
    await api.tables.regenerateQR(id);
    toast.success('QR code regenerated');
    loadTables();
  } catch (err) { toast.error(err.message); }
}

function downloadQR(id, tableNumber) {
  const img = document.querySelector(`#tablesGrid img[alt="QR"]`);
  const a = document.createElement('a');
  a.href = img?.src || '#';
  a.download = `QR-Table-${tableNumber}.png`;
  a.click();
}

async function deleteTable(id) {
  if (!confirm('Delete this table?')) return;
  try { await api.tables.delete(id); toast.success('Table deleted'); loadTables(); }
  catch (err) { toast.error(err.message); }
}

// ---- LIVE ORDERS ----
async function loadLiveOrders() {
  const grid = document.getElementById('liveOrdersGrid');
  if (!grid) return;
  utils.showLoading('#liveOrdersGrid');
  try {
    const data = await api.orders.getLive();
    if (!data.orders?.length) {
      utils.showEmpty(grid, '🟢', 'No Live Orders', 'New orders will appear here in real-time');
      return;
    }
    grid.innerHTML = data.orders.map(o => `
      <div class="live-order-card ${o.status}" id="liveOrder-${o._id}">
        <div class="live-order-header">
          <div>
            <span class="order-id" style="font-size:0.9rem">${o.orderId}</span>
            <div style="font-size:0.75rem;color:var(--grey-3)">Table ${o.tableNumber||'N/A'} · ${utils.timeAgo(o.createdAt)}</div>
          </div>
          <span class="status-badge ${o.status}">${o.status}</span>
        </div>
        <div class="live-order-items">
          ${o.items.map(i => `<div class="live-order-item"><span class="live-order-item-name">${i.name}</span><span class="live-order-item-qty">×${i.quantity}</span></div>`).join('')}
        </div>
        <div class="live-order-footer">
          <span class="live-order-total">${utils.formatCurrency(o.totalAmount)}</span>
          ${o.status !== 'completed' && o.status !== 'cancelled' ? `<button class="btn btn-sm btn-primary" onclick="updateStatus('${o._id}','${o.status}')">Update Status</button>` : ''}
        </div>
      </div>
    `).join('');
  } catch (err) { toast.error(err.message); }
}

// ---- SETTINGS ----
async function loadSettings() {
  try {
    const data = await api.restaurant.profile();
    const r = data.restaurant;
    if (!r) return;
    const setVal = (id, val) => { const el = document.getElementById(id); if (el) el.value = val || ''; };
    setVal('settingName', r.name); setVal('settingDesc', r.description);
    setVal('settingCuisine', r.cuisine); setVal('settingPhone', r.contact?.phone);
    setVal('settingEmail', r.contact?.email); setVal('settingWebsite', r.contact?.website);
    setVal('settingOpen', r.timing?.open); setVal('settingClose', r.timing?.close);
    setVal('settingGST', r.gst?.number); setVal('settingGSTPercent', r.gst?.percentage);
    setVal('settingStreet', r.address?.street); setVal('settingCity', r.address?.city);
    setVal('settingState', r.address?.state); setVal('settingPin', r.address?.pincode);
  } catch (err) { toast.error(err.message); }
}

async function saveSettings(e) {
  e.preventDefault();
  const form = e.target;
  const data = {
    name: form.settingName?.value, description: form.settingDesc?.value,
    cuisine: form.settingCuisine?.value,
    contact: JSON.stringify({ phone: form.settingPhone?.value, email: form.settingEmail?.value, website: form.settingWebsite?.value }),
    timing: JSON.stringify({ open: form.settingOpen?.value, close: form.settingClose?.value }),
    gst: JSON.stringify({ number: form.settingGST?.value, percentage: form.settingGSTPercent?.value }),
    address: JSON.stringify({ street: form.settingStreet?.value, city: form.settingCity?.value, state: form.settingState?.value, pincode: form.settingPin?.value })
  };
  const fd = new FormData();
  Object.entries(data).forEach(([k,v]) => fd.append(k, v));
  if (form.logoFile?.files[0]) fd.append('logo', form.logoFile.files[0]);
  if (form.bannerFile?.files[0]) fd.append('banner', form.bannerFile.files[0]);
  const btn = form.querySelector('[type=submit]'); btn.textContent = 'Saving...'; btn.disabled = true;
  try {
    await api.restaurant.updateProfile(fd);
    toast.success('Settings saved successfully!');
  } catch (err) { toast.error(err.message); }
  btn.textContent = 'Save Settings'; btn.disabled = false;
}

// Expose globals
window.loadOrders = loadOrders;
window.viewOrder = viewOrder;
window.updateStatus = updateStatus;
window.confirmUpdateStatus = confirmUpdateStatus;
window.toggleItem = toggleItem;
window.deleteMenuItem = deleteMenuItem;
window.openAddMenuModal = openAddMenuModal;
window.openEditMenuModal = openEditMenuModal;
window.loadTables = loadTables;
window.openAddTableModal = openAddTableModal;
window.submitAddTable = submitAddTable;
window.regenerateQR = regenerateQR;
window.downloadQR = downloadQR;
window.deleteTable = deleteTable;
window.loadLiveOrders = loadLiveOrders;
window.saveSettings = saveSettings;
