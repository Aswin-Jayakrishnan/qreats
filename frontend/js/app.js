/* ==============================
   QR EATS - API Client
   ============================== */
const API_BASE = '/api';

const api = {
  getToken: () => localStorage.getItem('qreats_token'),

  headers(isFormData = false) {
    const token = this.getToken();
    const h = {};
    if (token) h['Authorization'] = `Bearer ${token}`;
    if (!isFormData) h['Content-Type'] = 'application/json';
    return h;
  },

  async request(method, endpoint, data = null, isFormData = false) {
    const config = {
      method,
      headers: this.headers(isFormData)
    };
    if (data) config.body = isFormData ? data : JSON.stringify(data);

    try {
      const res = await fetch(`${API_BASE}${endpoint}`, config);
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || 'Request failed');
      return json;
    } catch (err) {
      throw err;
    }
  },

  get: (endpoint) => api.request('GET', endpoint),
  post: (endpoint, data, isFormData) => api.request('POST', endpoint, data, isFormData),
  put: (endpoint, data, isFormData) => api.request('PUT', endpoint, data, isFormData),
  patch: (endpoint, data) => api.request('PATCH', endpoint, data),
  delete: (endpoint) => api.request('DELETE', endpoint),

  // Auth
  auth: {
    register: (data) => api.post('/auth/register', data),
    login: (data) => api.post('/auth/login', data),
    me: () => api.get('/auth/me'),
    updateProfile: (data) => api.put('/auth/profile', data, data instanceof FormData),
    changePassword: (data) => api.put('/auth/change-password', data)
  },

  // Restaurant
  restaurant: {
    dashboard: () => api.get('/restaurant/dashboard'),
    profile: () => api.get('/restaurant/profile'),
    updateProfile: (data) => api.put('/restaurant/profile', data, data instanceof FormData),
    public: (shopId) => api.get(`/restaurant/public/${shopId}`)
  },

  // Menu
  menu: {
    getAll: (params = '') => api.get(`/menu${params}`),
    add: (data) => api.post('/menu', data, data instanceof FormData),
    update: (id, data) => api.put(`/menu/${id}`, data, data instanceof FormData),
    delete: (id) => api.delete(`/menu/${id}`),
    toggle: (id) => api.patch(`/menu/${id}/toggle`),
    categories: () => api.get('/menu/categories')
  },

  // Orders
  orders: {
    place: (data) => api.post('/orders', data),
    getAll: (params = '') => api.get(`/orders${params}`),
    getLive: () => api.get('/orders/live'),
    getOne: (id) => api.get(`/orders/${id}`),
    track: (orderId) => api.get(`/orders/track/${orderId}`),
    updateStatus: (id, data) => api.put(`/orders/${id}/status`, data),
    cancel: (orderId) => api.put(`/orders/track/${orderId}/cancel`),
    getQueue: (shopId) => api.get(`/orders/queue/${shopId}`)
  },

  // Tables
  tables: {
    getAll: () => api.get('/tables'),
    create: (data) => api.post('/tables', data),
    update: (id, data) => api.put(`/tables/${id}`, data),
    delete: (id) => api.delete(`/tables/${id}`),
    regenerateQR: (id) => api.put(`/tables/${id}/regenerate-qr`),
    restaurantQR: () => api.post('/tables/restaurant-qr')
  }
};

// ==============================
// Auth helpers
// ==============================
const auth = {
  save(token, user, restaurant) {
    localStorage.setItem('qreats_token', token);
    localStorage.setItem('qreats_user', JSON.stringify(user));
    if (restaurant) localStorage.setItem('qreats_restaurant', JSON.stringify(restaurant));
  },
  getUser() {
    try { return JSON.parse(localStorage.getItem('qreats_user')); } catch { return null; }
  },
  getRestaurant() {
    try { return JSON.parse(localStorage.getItem('qreats_restaurant')); } catch { return null; }
  },
  clear() {
    localStorage.removeItem('qreats_token');
    localStorage.removeItem('qreats_user');
    localStorage.removeItem('qreats_restaurant');
  },
  isLoggedIn() { return !!localStorage.getItem('qreats_token'); },
  requireAuth() {
    if (!this.isLoggedIn()) {
      window.location.href = '/pages/login.html';
      return false;
    }
    return true;
  }
};

// ==============================
// Toast Notifications
// ==============================
const toast = {
  container: null,

  init() {
    if (!this.container) {
      this.container = document.createElement('div');
      this.container.className = 'toast-container';
      document.body.appendChild(this.container);
    }
  },

  show(message, type = 'info', title = '', duration = 4000) {
    this.init();
    const icons = { success: '✅', error: '❌', warning: '⚠️', info: 'ℹ️' };
    const titles = { success: 'Success', error: 'Error', warning: 'Warning', info: 'Info' };

    const el = document.createElement('div');
    el.className = `toast toast-${type}`;
    el.innerHTML = `
      <span class="toast-icon">${icons[type]}</span>
      <div class="toast-content">
        <div class="toast-title">${title || titles[type]}</div>
        <div class="toast-message">${message}</div>
      </div>
      <button class="toast-close" onclick="this.parentElement.remove()">✕</button>
    `;

    this.container.appendChild(el);
    setTimeout(() => el.style.transition = 'opacity 0.3s', duration - 300);
    setTimeout(() => { el.style.opacity = '0'; setTimeout(() => el.remove(), 300); }, duration);
  },

  success: (msg, title) => toast.show(msg, 'success', title),
  error: (msg, title) => toast.show(msg, 'error', title),
  warning: (msg, title) => toast.show(msg, 'warning', title),
  info: (msg, title) => toast.show(msg, 'info', title)
};

// ==============================
// Modal Helpers
// ==============================
const modal = {
  create(content, opts = {}) {
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.id = opts.id || 'modal-' + Date.now();

    const size = opts.size ? `modal-${opts.size}` : '';
    overlay.innerHTML = `
      <div class="modal ${size}">
        <div class="modal-header">
          <div>
            <h3 style="font-size:1.1rem;font-weight:700;">${opts.title || ''}</h3>
            ${opts.subtitle ? `<p style="font-size:0.8rem;color:var(--grey-3);margin-top:3px;">${opts.subtitle}</p>` : ''}
          </div>
          <button class="btn btn-icon btn-ghost" onclick="modal.close('${overlay.id}')">✕</button>
        </div>
        <div class="modal-body">${content}</div>
        ${opts.footer ? `<div class="modal-footer">${opts.footer}</div>` : ''}
      </div>
    `;

    overlay.addEventListener('click', (e) => { if (e.target === overlay) modal.close(overlay.id); });
    document.body.appendChild(overlay);
    document.body.style.overflow = 'hidden';
    return overlay.id;
  },

  close(id) {
    const el = document.getElementById(id);
    if (el) el.remove();
    if (!document.querySelector('.modal-overlay')) document.body.style.overflow = '';
  },

  closeAll() {
    document.querySelectorAll('.modal-overlay').forEach(el => el.remove());
    document.body.style.overflow = '';
  }
};

// ==============================
// Utility Functions
// ==============================
const utils = {
  formatCurrency(amount, symbol = '₹') {
    return `${symbol}${Number(amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  },

  formatDate(dateStr) {
    return new Date(dateStr).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  },

  formatTime(dateStr) {
    return new Date(dateStr).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
  },

  formatDateTime(dateStr) {
    return `${this.formatDate(dateStr)}, ${this.formatTime(dateStr)}`;
  },

  timeAgo(dateStr) {
    const diff = Date.now() - new Date(dateStr).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return 'Just now';
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    return `${Math.floor(hrs / 24)}d ago`;
  },

  getInitials(name) {
    return (name || 'U').split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase();
  },

  debounce(fn, delay = 300) {
    let timer;
    return (...args) => { clearTimeout(timer); timer = setTimeout(() => fn(...args), delay); };
  },

  getCategoryEmoji(category) {
    const map = {
      'Beverages': '🥤', 'Snacks': '🍟', 'Main Course': '🍛', 'Desserts': '🍰',
      'Special Offers': '⭐', 'Starters': '🥗', 'Breads': '🫓', 'Rice & Biryani': '🍚',
      'Soups': '🍲', 'Salads': '🥙'
    };
    return map[category] || '🍽️';
  },

  statusColor(status) {
    const map = {
      pending: 'warning', accepted: 'info', preparing: 'gold',
      ready: 'success', completed: 'grey', cancelled: 'danger'
    };
    return map[status] || 'grey';
  },

  buildQuery(params) {
    const q = Object.entries(params).filter(([,v]) => v !== undefined && v !== '').map(([k,v]) => `${k}=${encodeURIComponent(v)}`).join('&');
    return q ? `?${q}` : '';
  },

  showLoading(container, message = 'Loading...') {
    if (typeof container === 'string') container = document.querySelector(container);
    if (container) container.innerHTML = `
      <div class="empty-state">
        <div class="spinner spinner-lg"></div>
        <p style="color:var(--grey-3);margin-top:var(--sp-md);">${message}</p>
      </div>
    `;
  },

  showEmpty(container, icon, title, desc, action = '') {
    if (typeof container === 'string') container = document.querySelector(container);
    if (container) container.innerHTML = `
      <div class="empty-state">
        <div class="empty-state-icon">${icon}</div>
        <h3>${title}</h3>
        <p>${desc}</p>
        ${action}
      </div>
    `;
  },

  triggerNotificationAlert(type = 'notification') {
    // Play synthesized notification sound using Web Audio API
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx();
        const now = ctx.currentTime;

        if (type === 'ready') {
          // Play a bright double-tone success chime for "order ready": D5 followed by A5
          const osc1 = ctx.createOscillator();
          const gain1 = ctx.createGain();
          osc1.type = 'sine';
          osc1.frequency.setValueAtTime(587.33, now); // D5
          gain1.gain.setValueAtTime(0.12, now);
          gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
          osc1.connect(gain1);
          gain1.connect(ctx.destination);
          osc1.start(now);
          osc1.stop(now + 0.35);

          const osc2 = ctx.createOscillator();
          const gain2 = ctx.createGain();
          osc2.type = 'sine';
          osc2.frequency.setValueAtTime(880.00, now + 0.12); // A5
          gain2.gain.setValueAtTime(0.12, now + 0.12);
          gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
          osc2.connect(gain2);
          gain2.connect(ctx.destination);
          osc2.start(now + 0.12);
          osc2.stop(now + 0.5);
        } else {
          // Play a friendly alert for "new order": E5 followed by G5
          const osc1 = ctx.createOscillator();
          const gain1 = ctx.createGain();
          osc1.type = 'sine';
          osc1.frequency.setValueAtTime(659.25, now); // E5
          gain1.gain.setValueAtTime(0.1, now);
          gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
          osc1.connect(gain1);
          gain1.connect(ctx.destination);
          osc1.start(now);
          osc1.stop(now + 0.3);

          const osc2 = ctx.createOscillator();
          const gain2 = ctx.createGain();
          osc2.type = 'sine';
          osc2.frequency.setValueAtTime(783.99, now + 0.1); // G5
          gain2.gain.setValueAtTime(0.1, now + 0.1);
          gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
          osc2.connect(gain2);
          gain2.connect(ctx.destination);
          osc2.start(now + 0.1);
          osc2.stop(now + 0.4);
        }
      }
    } catch (e) {
      console.warn('Audio feedback not supported or blocked by browser policy:', e);
    }

    // Vibrate device if API is supported (e.g., Android devices)
    if (navigator.vibrate) {
      try {
        if (type === 'ready') {
          // Double buzz for order ready
          navigator.vibrate([150, 100, 150]);
        } else {
          // Single medium buzz for general notifications
          navigator.vibrate(200);
        }
      } catch (e) {
        console.warn('Vibration failed or blocked:', e);
      }
    }
  }
};

// ==============================
// Sidebar toggle (mobile)
// ==============================
function initSidebar() {
  const sidebar = document.getElementById('sidebar');
  const overlay = document.getElementById('sidebarOverlay');
  const hamburger = document.getElementById('hamburgerBtn');

  if (!sidebar) return;

  const open = () => { sidebar.classList.add('open'); overlay?.classList.add('show'); };
  const close = () => { sidebar.classList.remove('open'); overlay?.classList.remove('show'); };

  hamburger?.addEventListener('click', open);
  overlay?.addEventListener('click', close);

  // Nav item click on mobile
  document.querySelectorAll('.sidebar-nav-item').forEach(item => {
    item.addEventListener('click', () => { if (window.innerWidth < 768) close(); });
  });
}

// Make available globally
window.api = api;
window.auth = auth;
window.toast = toast;
window.modal = modal;
window.utils = utils;
window.initSidebar = initSidebar;
