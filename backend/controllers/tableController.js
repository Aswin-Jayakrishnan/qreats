const QRCode = require('qrcode');
const Table = require('../models/Table');
const Restaurant = require('../models/Restaurant');
const { v4: uuidv4 } = require('uuid');

const getBaseUrl = (req) => {
  if (process.env.FRONTEND_URL && !process.env.FRONTEND_URL.includes('localhost') && !process.env.FRONTEND_URL.includes('127.0.0.1')) {
    return process.env.FRONTEND_URL;
  }
  const protocol = req.headers['x-forwarded-proto'] || req.protocol || 'http';
  const host = req.headers['x-forwarded-host'] || req.get('host') || 'localhost:5000';
  return `${protocol}://${host}`;
};

// @desc    Get all tables for restaurant
// @route   GET /api/tables
// @access  Private
exports.getTables = async (req, res, next) => {
  try {
    const restaurant = await Restaurant.findOne({ owner: req.user.id });
    const tables = await Table.find({ restaurant: restaurant._id }).sort({ tableNumber: 1 });

    const baseUrl = getBaseUrl(req);
    const updatedTables = await Promise.all(tables.map(async (table) => {
      const expectedQrUrl = `${baseUrl}/menu?shop=${restaurant.shopId}&table=${table.tableId}`;
      if (table.qrUrl === expectedQrUrl) {
        return table;
      }
      try {
        const newQrCode = await QRCode.toDataURL(expectedQrUrl, {
          errorCorrectionLevel: 'M',
          type: 'image/png',
          quality: 0.92,
          margin: 2,
          color: {
            dark: '#1a1a1a',
            light: '#FFFFFF'
          },
          width: 300
        });
        const tableObj = table.toObject();
        tableObj.qrUrl = expectedQrUrl;
        tableObj.qrCode = newQrCode;
        return tableObj;
      } catch (err) {
        return table;
      }
    }));

    res.status(200).json({ success: true, count: updatedTables.length, tables: updatedTables });
  } catch (error) {
    next(error);
  }
};

// @desc    Create a table and generate QR
// @route   POST /api/tables
// @access  Private
exports.createTable = async (req, res, next) => {
  try {
    const { tableNumber, capacity, location } = req.body;
    const restaurant = await Restaurant.findOne({ owner: req.user.id });

    const baseUrl = getBaseUrl(req);
    const tableId = `${restaurant.shopId}_T${uuidv4().replace(/-/g, '').substring(0, 8)}`;
    const qrUrl = `${baseUrl}/menu?shop=${restaurant.shopId}&table=${tableId}`;

    // Generate QR code as data URL
    const qrCode = await QRCode.toDataURL(qrUrl, {
      errorCorrectionLevel: 'M',
      type: 'image/png',
      quality: 0.92,
      margin: 2,
      color: {
        dark: '#1a1a1a',
        light: '#FFFFFF'
      },
      width: 300
    });

    const table = await Table.create({
      restaurant: restaurant._id,
      tableNumber,
      tableId,
      capacity: capacity || 4,
      location: location || 'Indoor',
      qrCode,
      qrUrl
    });

    res.status(201).json({ success: true, message: 'Table created with QR code', table });
  } catch (error) {
    next(error);
  }
};

// @desc    Regenerate QR code for a table
// @route   PUT /api/tables/:id/regenerate-qr
// @access  Private
exports.regenerateQR = async (req, res, next) => {
  try {
    const restaurant = await Restaurant.findOne({ owner: req.user.id });
    const table = await Table.findOne({ _id: req.params.id, restaurant: restaurant._id });
    if (!table) return res.status(404).json({ success: false, message: 'Table not found' });

    const baseUrl = getBaseUrl(req);
    const qrUrl = `${baseUrl}/menu?shop=${restaurant.shopId}&table=${table.tableId}`;
    const qrCode = await QRCode.toDataURL(qrUrl, {
      errorCorrectionLevel: 'M',
      width: 300,
      color: { dark: '#1a1a1a', light: '#FFFFFF' }
    });

    table.qrCode = qrCode;
    table.qrUrl = qrUrl;
    await table.save();

    res.status(200).json({ success: true, message: 'QR code regenerated', table });
  } catch (error) {
    next(error);
  }
};

// @desc    Generate restaurant-wide QR (no specific table)
// @route   POST /api/tables/restaurant-qr
// @access  Private
exports.generateRestaurantQR = async (req, res, next) => {
  try {
    const restaurant = await Restaurant.findOne({ owner: req.user.id });
    const baseUrl = getBaseUrl(req);
    const qrUrl = `${baseUrl}/menu?shop=${restaurant.shopId}`;

    const qrCode = await QRCode.toDataURL(qrUrl, {
      errorCorrectionLevel: 'H',
      width: 400,
      color: { dark: '#1a1a1a', light: '#FFFFFF' }
    });

    res.status(200).json({ success: true, qrCode, qrUrl });
  } catch (error) {
    next(error);
  }
};

// @desc    Update table
// @route   PUT /api/tables/:id
// @access  Private
exports.updateTable = async (req, res, next) => {
  try {
    const restaurant = await Restaurant.findOne({ owner: req.user.id });
    const table = await Table.findOneAndUpdate(
      { _id: req.params.id, restaurant: restaurant._id },
      req.body,
      { new: true }
    );
    if (!table) return res.status(404).json({ success: false, message: 'Table not found' });
    res.status(200).json({ success: true, table });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete table
// @route   DELETE /api/tables/:id
// @access  Private
exports.deleteTable = async (req, res, next) => {
  try {
    const restaurant = await Restaurant.findOne({ owner: req.user.id });
    const table = await Table.findOne({ _id: req.params.id, restaurant: restaurant._id });
    if (!table) return res.status(404).json({ success: false, message: 'Table not found' });
    await table.deleteOne();
    res.status(200).json({ success: true, message: 'Table deleted' });
  } catch (error) {
    next(error);
  }
};
