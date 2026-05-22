const mongoose = require('mongoose');
const { v4: uuidv4 } = require('uuid');

const restaurantSchema = new mongoose.Schema({
  owner: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  shopId: {
    type: String,
    unique: true,
    default: () => uuidv4().replace(/-/g, '').substring(0, 12)
  },
  name: {
    type: String,
    required: [true, 'Restaurant name is required'],
    trim: true,
    maxlength: [150, 'Name cannot exceed 150 characters']
  },
  description: {
    type: String,
    trim: true,
    maxlength: [500, 'Description cannot exceed 500 characters']
  },
  logo: {
    type: String,
    default: null
  },
  banner: {
    type: String,
    default: null
  },
  cuisine: {
    type: String,
    trim: true
  },
  address: {
    street: String,
    city: String,
    state: String,
    pincode: String,
    country: { type: String, default: 'India' }
  },
  contact: {
    phone: String,
    email: String,
    website: String
  },
  timing: {
    open: { type: String, default: '09:00' },
    close: { type: String, default: '22:00' },
    days: { type: [String], default: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] }
  },
  gst: {
    number: String,
    percentage: { type: Number, default: 5 }
  },
  settings: {
    acceptOrders: { type: Boolean, default: true },
    tableService: { type: Boolean, default: true },
    takeaway: { type: Boolean, default: false },
    currency: { type: String, default: 'INR' },
    currencySymbol: { type: String, default: '₹' }
  },
  theme: {
    primaryColor: { type: String, default: '#F5B700' },
    accentColor: { type: String, default: '#1a1a1a' }
  },
  isActive: {
    type: Boolean,
    default: true
  },
  totalRevenue: {
    type: Number,
    default: 0
  },
  totalOrders: {
    type: Number,
    default: 0
  }
}, { timestamps: true });

module.exports = mongoose.model('Restaurant', restaurantSchema);
