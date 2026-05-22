// Customer Menu Page JS
const state = {
  restaurant: null,
  menuItems: [],
  cart: [],
  shopId: null,
  tableId: null,
  filteredCategory: 'all',
  searchQuery: ''
};

let customerSocket = null;

document.addEventListener('DOMContentLoaded', async () => {
  const params = new URLSearchParams(window.location.search);
  state.shopId = params.get('shop');
  state.tableId = params.get('table');

  if (!state.shopId) {
    document.body.innerHTML = `<div style="display:flex;align-items:center;justify-content:center;min-height:100vh;color:var(--grey-3);font-family:Inter,sans-serif;flex-direction:column;gap:16px"><div style="font-size:3rem">😕</div><h2>Invalid QR Code</h2><p>Please scan a valid QR code at your table.</p></div>`;
    return;
  }

  if (window.io) {
    customerSocket = io();
    customerSocket.emit('join_shop_queue', state.shopId);
    customerSocket.on('queue_updated', () => {
      if (document.getElementById('cartDrawer')?.classList.contains('open')) {
        if (!document.getElementById('ordersTabContent').classList.contains('hidden')) loadMyOrders(true);
        if (!document.getElementById('queueTabContent').classList.contains('hidden')) loadShopQueue(true);
      }
    });
  }

  initCartFromStorage();
  await loadRestaurantMenu();
  initSearch();
  initCartDrawer();
  renderCart();

  // Pre-fill customer details
  try {
    const cust = JSON.parse(localStorage.getItem('qreats_customer'));
    if (cust) {
      if (document.getElementById('customerName')) document.getElementById('customerName').value = cust.name || '';
      if (document.getElementById('customerPhone')) document.getElementById('customerPhone').value = cust.phone || '';
    }
  } catch(e){}
});

function switchCartTab(tab) {
  ['cart', 'orders', 'queue'].forEach(t => {
    document.getElementById(`tab${t.charAt(0).toUpperCase() + t.slice(1)}`).style.borderBottom = (t === tab) ? '2px solid var(--gold)' : 'none';
    document.getElementById(`tab${t.charAt(0).toUpperCase() + t.slice(1)}`).style.color = (t === tab) ? 'var(--gold)' : 'var(--grey-3)';
    document.getElementById(`${t}TabContent`).classList.toggle('hidden', t !== tab);
  });
  if (tab === 'orders') loadMyOrders();
  if (tab === 'queue') loadShopQueue();
}

async function loadRestaurantMenu() {
  try {
    document.getElementById('loadingScreen').classList.remove('hidden');
    const data = await api.restaurant.public(state.shopId);
    state.restaurant = data.restaurant;
    state.menuItems = data.menuItems;

    document.getElementById('loadingScreen').classList.add('hidden');
    document.getElementById('mainContent').classList.remove('hidden');

    renderRestaurantHeader();
    renderCategories();
    renderMenuItems();

    if (state.tableId) {
      document.getElementById('tableIndicator').textContent = `Table ${state.tableId.split('_T')[1] || state.tableId}`;
      document.getElementById('tableIndicatorWrap').classList.remove('hidden');
    }

    document.title = `${state.restaurant.name} — QR EATS`;
  } catch (err) {
    document.getElementById('loadingScreen').innerHTML = `<div style="display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:100vh;gap:16px;padding:24px;text-align:center"><div style="font-size:3rem">⚠️</div><h2 style="font-family:Inter,sans-serif">Restaurant Not Found</h2><p style="color:var(--grey-3);font-family:Inter,sans-serif">${err.message}</p></div>`;
  }
}

function renderRestaurantHeader() {
  const r = state.restaurant;
  const bannerEl = document.getElementById('restaurantBanner');
  if (r.banner) bannerEl.style.backgroundImage = `url(${r.banner})`;

  document.getElementById('restaurantName').textContent = r.name;
  document.getElementById('restaurantCuisine').textContent = r.cuisine || 'Restaurant';
  document.getElementById('restaurantTiming').textContent = `${r.timing?.open || '9:00'} – ${r.timing?.close || '22:00'}`;

  const logoEl = document.getElementById('restaurantLogo');
  if (r.logo) { logoEl.innerHTML = `<img src="${r.logo}" alt="${r.name}">`; }
  else { logoEl.textContent = r.name.charAt(0); }

  const badge = document.getElementById('acceptOrdersBadge');
  if (!r.settings?.acceptOrders) {
    badge.textContent = '🔴 Not accepting orders';
    badge.style.background = 'var(--danger-dim)';
    badge.style.color = 'var(--danger)';
    document.getElementById('checkoutBtn')?.setAttribute('disabled', true);
  } else {
    badge.textContent = '🟢 Open & accepting orders';
  }
}

function renderCategories() {
  const cats = ['all', ...new Set(state.menuItems.map(i => i.category))];
  const container = document.getElementById('categoryFilter');
  container.innerHTML = cats.map(c => `
    <button class="cat-btn ${c === 'all' ? 'active' : ''}" data-cat="${c}" onclick="filterCategory('${c}')">
      ${c === 'all' ? '🍽️ All' : `${utils.getCategoryEmoji(c)} ${c}`}
    </button>
  `).join('');
}

function filterCategory(cat) {
  state.filteredCategory = cat;
  document.querySelectorAll('.cat-btn').forEach(b => b.classList.toggle('active', b.dataset.cat === cat));
  renderMenuItems();
}

function renderMenuItems() {
  const container = document.getElementById('menuItemsList');
  let items = state.menuItems;

  if (state.filteredCategory !== 'all') items = items.filter(i => i.category === state.filteredCategory);
  if (state.searchQuery) items = items.filter(i => i.name.toLowerCase().includes(state.searchQuery) || (i.description || '').toLowerCase().includes(state.searchQuery));

  if (!items.length) {
    container.innerHTML = `<div class="empty-state"><div class="empty-state-icon">🔍</div><h3>No items found</h3><p>Try a different category or search term</p></div>`;
    return;
  }

  const grouped = {};
  items.forEach(i => { if (!grouped[i.category]) grouped[i.category] = []; grouped[i.category].push(i); });

  container.innerHTML = Object.entries(grouped).map(([cat, catItems]) => `
    <div class="menu-section">
      <div class="menu-section-title">${utils.getCategoryEmoji(cat)} ${cat}</div>
      <div class="menu-items-list">
        ${catItems.map(item => foodCardHTML(item)).join('')}
      </div>
    </div>
  `).join('');
}

function foodCardHTML(item) {
  const cartItem = state.cart.find(c => c._id === item._id);
  const qty = cartItem?.quantity || 0;

  return `
    <div class="food-card ${!item.isAvailable ? 'unavailable' : ''}" id="foodCard-${item._id}">
      <div class="food-img-wrap">
        ${item.image ? `<img src="${item.image}" alt="${item.name}" loading="lazy">` : utils.getCategoryEmoji(item.category)}
      </div>
      <div class="food-info">
        <div class="flex items-center gap-sm">
          <div class="food-type-badge ${item.isVeg ? 'veg' : 'non-veg'}"></div>
          ${item.isSpicy ? '<span class="food-tag food-spicy-tag">🌶️ Spicy</span>' : ''}
          ${item.isFeatured ? '<span class="food-tag" style="background:var(--gold-dim);color:var(--gold)">⭐ Chef\'s pick</span>' : ''}
        </div>
        <div class="food-name">${item.name}</div>
        ${item.description ? `<div class="food-desc">${item.description}</div>` : ''}
        <div class="food-footer">
          <div>
            <div class="food-price">₹${item.price}</div>
            <div class="food-prep-time">⏱ ${item.preparationTime || 15} min</div>
          </div>
          ${!item.isAvailable
            ? `<span class="badge badge-danger">Unavailable</span>`
            : qty > 0
              ? `<div class="qty-controls" id="qtyCtrl-${item._id}">
                  <button class="qty-btn" onclick="updateQty('${item._id}',-1)">−</button>
                  <span class="qty-count">${qty}</span>
                  <button class="qty-btn" onclick="updateQty('${item._id}',1)">+</button>
                </div>`
              : `<button class="add-to-cart-btn" onclick="addToCart('${item._id}')" title="Add to cart">+</button>`
          }
        </div>
      </div>
    </div>
  `;
}

function addToCart(id) {
  const item = state.menuItems.find(i => i._id === id);
  if (!item || !item.isAvailable) return;
  const existing = state.cart.find(c => c._id === id);
  if (existing) existing.quantity++;
  else state.cart.push({ ...item, quantity: 1 });
  saveCart();
  renderMenuItems();
  renderCart();
  updateCartBtn();
}

function updateQty(id, delta) {
  const idx = state.cart.findIndex(c => c._id === id);
  if (idx === -1) return;
  state.cart[idx].quantity += delta;
  if (state.cart[idx].quantity <= 0) state.cart.splice(idx, 1);
  saveCart();
  renderMenuItems();
  renderCart();
  updateCartBtn();
}

function saveCart() { localStorage.setItem('qreats_cart', JSON.stringify(state.cart)); }
function initCartFromStorage() {
  try { state.cart = JSON.parse(localStorage.getItem('qreats_cart')) || []; } catch { state.cart = []; }
  updateCartBtn();
}

function updateCartBtn() {
  const totalItems = state.cart.reduce((s, i) => s + i.quantity, 0);
  const totalAmt = state.cart.reduce((s, i) => s + i.price * i.quantity, 0);
  const btn = document.getElementById('stickyCartBtn');
  const countEl = document.getElementById('cartCount');
  const textEl = document.getElementById('cartBtnText');
  const amtEl = document.getElementById('cartAmount');

  // We no longer hide the button, we repurpose it based on the state.
  if (totalItems > 0) {
    if (countEl) { countEl.style.display = 'flex'; countEl.textContent = totalItems; }
    if (textEl) textEl.textContent = 'View Cart';
    if (amtEl) { amtEl.style.display = 'block'; amtEl.textContent = `₹${totalAmt.toFixed(2)}`; }
  } else {
    // When empty, it acts as a quick access to Orders & Queue
    if (countEl) countEl.style.display = 'none';
    if (textEl) textEl.textContent = '📋 View Orders & Queue';
    if (amtEl) amtEl.style.display = 'none';
  }
}

function renderCart() {
  const container = document.getElementById('cartItemsList');
  if (!container) return;
  if (!state.cart.length) {
    container.innerHTML = `<div class="empty-state"><div class="empty-state-icon">🛒</div><h3>Cart is empty</h3><p>Add items from the menu</p></div>`;
    document.getElementById('cartSummary').classList.add('hidden');
    return;
  }
  container.innerHTML = state.cart.map(item => `
    <div class="cart-item">
      <div class="cart-item-img">${item.image ? `<img src="${item.image}" alt="${item.name}">` : utils.getCategoryEmoji(item.category)}</div>
      <div class="cart-item-info">
        <div class="cart-item-name">${item.name}</div>
        <div class="qty-controls" style="margin-top:6px;width:fit-content">
          <button class="qty-btn" onclick="updateQty('${item._id}',-1)">−</button>
          <span class="qty-count">${item.quantity}</span>
          <button class="qty-btn" onclick="updateQty('${item._id}',1)">+</button>
        </div>
        <div class="cart-item-price">₹${(item.price * item.quantity).toFixed(2)}</div>
      </div>
      <button class="cart-item-remove" onclick="updateQty('${item._id}',-(${item.quantity}))">✕</button>
    </div>
  `).join('');

  const subtotal = state.cart.reduce((s, i) => s + i.price * i.quantity, 0);
  const gst = subtotal * 0.05;
  const total = subtotal + gst;

  document.getElementById('cartSubtotal').textContent = `₹${subtotal.toFixed(2)}`;
  document.getElementById('cartGST').textContent = `₹${gst.toFixed(2)}`;
  document.getElementById('cartTotal').textContent = `₹${total.toFixed(2)}`;
  document.getElementById('cartSummary').classList.remove('hidden');
}

function initCartDrawer() {
  const drawer = document.getElementById('cartDrawer');
  const overlay = document.getElementById('cartOverlay');
  document.getElementById('stickyCartBtn')?.addEventListener('click', () => { 
    drawer.classList.add('open'); 
    overlay.classList.remove('hidden'); 
    if (state.cart.length === 0) {
      switchCartTab('orders');
    } else {
      switchCartTab('cart');
    }
  });
  document.getElementById('closeCartBtn')?.addEventListener('click', closeCart);
  overlay?.addEventListener('click', closeCart);
}

function closeCart() {
  document.getElementById('cartDrawer')?.classList.remove('open');
  document.getElementById('cartOverlay')?.classList.add('hidden');
}

function initSearch() {
  const input = document.getElementById('menuSearch');
  if (!input) return;
  input.addEventListener('input', utils.debounce(() => {
    state.searchQuery = input.value.toLowerCase().trim();
    renderMenuItems();
  }, 300));
}

function proceedToCheckout() {
  if (!state.cart.length) return;
  closeCart();
  document.getElementById('checkoutModal')?.classList.remove('hidden');
}

async function placeOrder(e) {
  e.preventDefault();
  const name = document.getElementById('customerName')?.value || 'Guest';
  const phone = document.getElementById('customerPhone')?.value;
  const instructions = document.getElementById('orderInstructions')?.value;
  const btn = document.getElementById('placeOrderBtn');
  btn.textContent = 'Placing Order...'; btn.disabled = true;

  const items = state.cart.map(i => ({
    menuItemId: i._id, name: i.name, price: i.price,
    quantity: i.quantity, image: i.image
  }));

  try {
    const data = await api.orders.place({
      shopId: state.shopId, tableId: state.tableId,
      items, customer: { name, phone },
      specialInstructions: instructions
    });
    state.cart = [];
    saveCart();
    document.getElementById('checkoutModal')?.classList.add('hidden');
    
    // Save customer memory
    localStorage.setItem('qreats_customer', JSON.stringify({ name, phone }));
    
    // Save order memory
    let myOrders = [];
    try { myOrders = JSON.parse(localStorage.getItem('qreats_my_orders')) || []; } catch(e){}
    myOrders.unshift(data.order.orderId);
    localStorage.setItem('qreats_my_orders', JSON.stringify(myOrders));

    toast.success('Order placed successfully! 🎉');
    
    // Open drawer to My Orders tab
    document.getElementById('cartDrawer').classList.add('open');
    document.getElementById('cartOverlay').classList.remove('hidden');
    switchCartTab('orders');

  } catch (err) {
    toast.error(err.message);
    btn.textContent = 'Place Order'; btn.disabled = false;
  }
}

async function loadMyOrders(isSilentRefresh = false) {
  const container = document.getElementById('myOrdersList');
  if (!container) return;
  
  let myOrders = [];
  try { myOrders = JSON.parse(localStorage.getItem('qreats_my_orders')) || []; } catch(e){}
  
  if (!myOrders.length) {
    container.innerHTML = `<div class="empty-state"><div class="empty-state-icon">📦</div><h3>No active orders</h3><p>Place an order to see it here</p></div>`;
    return;
  }

  if (!isSilentRefresh) container.innerHTML = '<div class="spinner spinner-sm" style="margin:20px auto"></div>';
  
  try {
    // Fetch details for all orders
    const ordersData = await Promise.all(
      myOrders.map(orderId => api.orders.track(orderId).catch(() => null))
    );
    
    const validOrders = ordersData.filter(d => d && d.success).map(d => d.order);
    
    if (!validOrders.length) {
      container.innerHTML = `<div class="empty-state"><div class="empty-state-icon">📦</div><h3>No active orders</h3></div>`;
      return;
    }

    // Connect to specific order rooms for toasts
    if (customerSocket) {
      validOrders.forEach(o => {
        if (o.status !== 'completed' && o.status !== 'cancelled') {
          customerSocket.emit('track_order', o._id);
        }
      });
      
      // Ensure we only register the listener once
      if (!customerSocket.hasListeners('status_update')) {
        customerSocket.on('status_update', (data) => {
          if (data.status === 'ready') {
            utils.triggerNotificationAlert('ready');
            toast.success(`Order ${data.order.orderId} is ready to be served!`, 'Order Ready', 8000);
          }
          else if (data.status === 'completed') toast.info(`Order ${data.order.orderId} completed.`, 'Enjoy your meal!');
          else if (data.status === 'cancelled') toast.error(`Order ${data.order.orderId} was cancelled.`, 'Order Cancelled');
        });
      }
    }

    container.innerHTML = validOrders.map(o => `
      <div style="background:var(--dark-2);border-radius:12px;padding:16px;margin-bottom:12px;border:1px solid var(--dark-3)">
        <div class="flex justify-between items-center" style="margin-bottom:12px">
          <div>
            <div style="font-weight:700">${o.orderId}</div>
            <div style="font-size:0.75rem;color:var(--grey-3)">${utils.timeAgo(o.createdAt)}</div>
          </div>
          <span class="status-badge ${o.status}">${o.status}</span>
        </div>
        <div style="margin-bottom:12px;font-size:0.9rem">
          ${o.items.map(i => `<div class="flex justify-between"><span>${i.name} ×${i.quantity}</span><span>₹${i.subtotal}</span></div>`).join('')}
        </div>
        <div class="flex justify-between items-center pt-sm" style="border-top:1px solid var(--dark-3)">
          <div style="font-weight:800;color:var(--gold)">₹${o.totalAmount}</div>
          ${(o.status === 'pending' || o.status === 'accepted') ? 
            `<button class="btn btn-sm btn-danger" onclick="cancelCustomerOrder('${o.orderId}')">Cancel</button>` : 
            `<span style="font-size:0.8rem;color:var(--success)">Cooking...</span>`}
        </div>
      </div>
    `).join('');
    
  } catch (err) {
    container.innerHTML = `<div style="color:var(--danger)">Failed to load orders.</div>`;
  }
}

async function cancelCustomerOrder(orderId) {
  if (!confirm('Are you sure you want to cancel this order?')) return;
  try {
    await api.orders.cancel(orderId);
    toast.success('Order cancelled successfully.');
    loadMyOrders();
  } catch (err) {
    toast.error(err.message);
  }
}

async function loadShopQueue(isSilentRefresh = false) {
  const container = document.getElementById('shopQueueList');
  if (!container || !state.shopId) return;
  
  if (!isSilentRefresh) container.innerHTML = '<div class="spinner spinner-sm" style="margin:20px auto"></div>';
  
  try {
    const data = await api.orders.getQueue(state.shopId);
    if (!data.queue || !data.queue.length) {
      container.innerHTML = `<div class="empty-state"><div class="empty-state-icon">👨‍🍳</div><h3>Queue is empty!</h3><p>Your order will be prepared instantly.</p></div>`;
      return;
    }

    container.innerHTML = `
      <div style="margin-bottom:16px;text-align:center;font-size:0.9rem;color:var(--grey-3)">
        There are currently <strong class="text-gold">${data.queue.length}</strong> active order(s) ahead.
      </div>
      ${data.queue.map((o, idx) => `
        <div style="background:var(--dark-2);border-radius:12px;padding:12px 16px;margin-bottom:8px;display:flex;justify-content:space-between;align-items:center;border-left:4px solid var(--${utils.statusColor(o.status)})">
          <div class="flex items-center gap-md">
            <div style="font-size:1.2rem;font-weight:800;color:var(--dark-3);width:24px">#${idx+1}</div>
            <div>
              <div style="font-weight:700">${o.orderId}</div>
              <div style="font-size:0.75rem;color:var(--grey-3)">${o.items.length} items</div>
            </div>
          </div>
          <span class="status-badge ${o.status}">${o.status}</span>
        </div>
      `).join('')}
    `;
  } catch (err) {
    container.innerHTML = `<div style="color:var(--danger)">Failed to load queue.</div>`;
  }
}

function showOrderSuccess(order) {
  // Legacy function no longer used as we open the orders tab directly
}

function startOrderTracking(orderId) {
  const steps = ['pending', 'accepted', 'preparing', 'ready', 'completed'];
  const updateTracker = (status) => {
    const currentIdx = steps.indexOf(status);
    document.querySelectorAll('.tracker-dot').forEach((dot, i) => {
      dot.classList.remove('done', 'active');
      if (i < currentIdx) dot.classList.add('done');
      else if (i === currentIdx) dot.classList.add('active');
    });
  };
  updateTracker('pending');
  
  if (window.io) {
    const socket = io();
    socket.emit('track_order', orderId);
    
    socket.on('status_update', (data) => {
      updateTracker(data.status);
      if (data.status === 'ready') {
        utils.triggerNotificationAlert('ready');
        toast.success('Your order is ready to be served!', 'Order Ready', 8000);
      } else if (data.status === 'completed') {
        toast.info('Hope you enjoyed your meal!', 'Order Completed');
        socket.disconnect();
      } else if (data.status === 'cancelled') {
        toast.error('Your order was cancelled.', 'Order Cancelled');
        socket.disconnect();
      }
    });
  }
}

window.filterCategory = filterCategory;
window.addToCart = addToCart;
window.updateQty = updateQty;
window.proceedToCheckout = proceedToCheckout;
window.placeOrder = placeOrder;
window.closeCart = closeCart;
window.switchCartTab = switchCartTab;
window.cancelCustomerOrder = cancelCustomerOrder;
