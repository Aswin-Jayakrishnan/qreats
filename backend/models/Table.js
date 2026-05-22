const mongoose = require('mongoose');

const tableSchema = new mongoose.Schema({
  restaurant: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Restaurant',
    required: true
  },
  tableNumber: {
    type: String,
    required: [true, 'Table number is required'],
    trim: true
  },
  tableId: {
    type: String,
    unique: true,
    required: true
  },
  capacity: {
    type: Number,
    default: 4
  },
  qrCode: {
    type: String, // base64 or URL
    default: null
  },
  qrUrl: {
    type: String,
    default: null
  },
  isActive: {
    type: Boolean,
    default: true
  },
  isOccupied: {
    type: Boolean,
    default: false
  },
  currentOrder: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Order',
    default: null
  },
  location: {
    type: String, // e.g., "Indoor", "Outdoor", "Rooftop"
    default: 'Indoor'
  }
}, { timestamps: true });

module.exports = mongoose.model('Table', tableSchema);
