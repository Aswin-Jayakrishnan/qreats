const Restaurant = require('../models/Restaurant');
const MenuItem = require('../models/MenuItem');
const Order = require('../models/Order');
const Table = require('../models/Table');

// @desc    Get restaurant profile
// @route   GET /api/restaurant/profile
// @access  Private
exports.getProfile = async (req, res, next) => {
  try {
    const restaurant = await Restaurant.findOne({ owner: req.user.id });
    if (!restaurant) {
      return res.status(404).json({ success: false, message: 'Restaurant not found' });
    }
    res.status(200).json({ success: true, restaurant });
  } catch (error) {
    next(error);
  }
};

// @desc    Update restaurant profile
// @route   PUT /api/restaurant/profile
// @access  Private
exports.updateProfile = async (req, res, next) => {
  try {
    const updateData = { ...req.body };

    if (req.files) {
      if (req.files.logo) updateData.logo = `/uploads/logos/${req.files.logo[0].filename}`;
      if (req.files.banner) updateData.banner = `/uploads/banners/${req.files.banner[0].filename}`;
    }

    // Parse nested objects from form data
    if (typeof updateData.address === 'string') updateData.address = JSON.parse(updateData.address);
    if (typeof updateData.contact === 'string') updateData.contact = JSON.parse(updateData.contact);
    if (typeof updateData.timing === 'string') updateData.timing = JSON.parse(updateData.timing);
    if (typeof updateData.gst === 'string') updateData.gst = JSON.parse(updateData.gst);
    if (typeof updateData.settings === 'string') updateData.settings = JSON.parse(updateData.settings);

    const restaurant = await Restaurant.findOneAndUpdate(
      { owner: req.user.id },
      updateData,
      { new: true, runValidators: true }
    );

    res.status(200).json({ success: true, restaurant });
  } catch (error) {
    next(error);
  }
};

// @desc    Get dashboard stats
// @route   GET /api/restaurant/dashboard
// @access  Private
exports.getDashboard = async (req, res, next) => {
  try {
    const restaurant = await Restaurant.findOne({ owner: req.user.id });
    if (!restaurant) {
      return res.status(404).json({ success: false, message: 'Restaurant not found' });
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const [
      totalOrders,
      todayOrders,
      pendingOrders,
      completedOrders,
      recentOrders,
      totalMenuItems,
      totalTables,
      todayRevenue,
      weeklyOrders
    ] = await Promise.all([
      Order.countDocuments({ restaurant: restaurant._id }),
      Order.countDocuments({ restaurant: restaurant._id, createdAt: { $gte: today, $lt: tomorrow } }),
      Order.countDocuments({ restaurant: restaurant._id, status: { $in: ['pending', 'accepted', 'preparing'] } }),
      Order.countDocuments({ restaurant: restaurant._id, status: 'completed' }),
      Order.find({ restaurant: restaurant._id })
        .sort({ createdAt: -1 })
        .limit(10)
        .populate('table', 'tableNumber'),
      MenuItem.countDocuments({ restaurant: restaurant._id }),
      Table.countDocuments({ restaurant: restaurant._id }),
      Order.aggregate([
        { $match: { restaurant: restaurant._id, createdAt: { $gte: today, $lt: tomorrow }, status: 'completed' } },
        { $group: { _id: null, total: { $sum: '$totalAmount' } } }
      ]),
      Order.aggregate([
        {
          $match: {
            restaurant: restaurant._id,
            createdAt: { $gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) }
          }
        },
        {
          $group: {
            _id: { $dayOfWeek: '$createdAt' },
            count: { $sum: 1 },
            revenue: { $sum: '$totalAmount' }
          }
        },
        { $sort: { '_id': 1 } }
      ])
    ]);

    res.status(200).json({
      success: true,
      stats: {
        totalOrders,
        todayOrders,
        pendingOrders,
        completedOrders,
        totalMenuItems,
        totalTables,
        todayRevenue: todayRevenue[0]?.total || 0,
        totalRevenue: restaurant.totalRevenue
      },
      recentOrders,
      weeklyOrders,
      restaurant
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get public restaurant info (for customers)
// @route   GET /api/restaurant/public/:shopId
// @access  Public
exports.getPublicRestaurant = async (req, res, next) => {
  try {
    const restaurant = await Restaurant.findOne({ shopId: req.params.shopId, isActive: true })
      .select('-owner -totalRevenue -__v');

    if (!restaurant) {
      return res.status(404).json({ success: false, message: 'Restaurant not found' });
    }

    const menuItems = await MenuItem.find({ restaurant: restaurant._id, isAvailable: true })
      .sort({ category: 1, sortOrder: 1 });

    res.status(200).json({
      success: true,
      restaurant,
      menuItems
    });
  } catch (error) {
    next(error);
  }
};
