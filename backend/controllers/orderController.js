const Order = require('../models/Order');
const Restaurant = require('../models/Restaurant');
const Table = require('../models/Table');

// @desc    Place a new order (customer)
// @route   POST /api/orders
// @access  Public
exports.placeOrder = async (req, res, next) => {
  try {
    const { shopId, tableId, items, customer, specialInstructions } = req.body;

    const restaurant = await Restaurant.findOne({ shopId, isActive: true });
    if (!restaurant) return res.status(404).json({ success: false, message: 'Restaurant not found' });

    if (!restaurant.settings.acceptOrders) {
      return res.status(400).json({ success: false, message: 'Restaurant is not accepting orders currently' });
    }

    const table = await Table.findOne({ tableId, restaurant: restaurant._id });

    // Calculate totals
    const subtotal = items.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    const gstPercentage = restaurant.gst?.percentage || 5;
    const gstAmount = (subtotal * gstPercentage) / 100;
    const totalAmount = subtotal + gstAmount;

    const orderItems = items.map(item => ({
      menuItem: item.menuItemId,
      name: item.name,
      price: item.price,
      quantity: item.quantity,
      image: item.image,
      specialInstructions: item.specialInstructions,
      subtotal: item.price * item.quantity
    }));

    const order = await Order.create({
      restaurant: restaurant._id,
      table: table?._id,
      tableNumber: table?.tableNumber || req.body.tableNumber,
      customer: customer || { name: 'Guest' },
      items: orderItems,
      subtotal,
      gst: { percentage: gstPercentage, amount: gstAmount },
      totalAmount,
      specialInstructions,
      statusHistory: [{ status: 'pending', note: 'Order placed by customer' }]
    });

    // Update table occupation
    if (table) {
      table.isOccupied = true;
      table.currentOrder = order._id;
      await table.save();
    }

    // Update restaurant stats
    await Restaurant.findByIdAndUpdate(restaurant._id, { $inc: { totalOrders: 1 } });

    // Emit socket event for real-time update
    if (req.app.get('io')) {
      req.app.get('io').to(`restaurant_${restaurant._id}`).emit('new_order', {
        order,
        tableNumber: table?.tableNumber
      });
      req.app.get('io').to(`shop_queue_${restaurant.shopId}`).emit('queue_updated');
    }

    res.status(201).json({
      success: true,
      message: 'Order placed successfully!',
      order: {
        _id: order._id,
        orderId: order.orderId,
        status: order.status,
        totalAmount: order.totalAmount,
        estimatedTime: 20
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get all orders for restaurant
// @route   GET /api/orders
// @access  Private
exports.getOrders = async (req, res, next) => {
  try {
    const restaurant = await Restaurant.findOne({ owner: req.user.id });
    const { status, page = 1, limit = 20, search } = req.query;

    let query = { restaurant: restaurant._id };
    if (status) query.status = status;
    if (search) query.orderId = { $regex: search, $options: 'i' };

    const total = await Order.countDocuments(query);
    const orders = await Order.find(query)
      .sort({ createdAt: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit)
      .populate('table', 'tableNumber location');

    res.status(200).json({
      success: true,
      count: orders.length,
      total,
      pages: Math.ceil(total / limit),
      currentPage: parseInt(page),
      orders
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get single order
// @route   GET /api/orders/:id
// @access  Public/Private
exports.getOrder = async (req, res, next) => {
  try {
    const order = await Order.findById(req.params.id)
      .populate('table', 'tableNumber location')
      .populate('restaurant', 'name logo settings');

    if (!order) return res.status(404).json({ success: false, message: 'Order not found' });

    res.status(200).json({ success: true, order });
  } catch (error) {
    next(error);
  }
};

// @desc    Get order by orderId (public tracking)
// @route   GET /api/orders/track/:orderId
// @access  Public
exports.trackOrder = async (req, res, next) => {
  try {
    const order = await Order.findOne({ orderId: req.params.orderId })
      .populate('table', 'tableNumber')
      .populate('restaurant', 'name logo');

    if (!order) return res.status(404).json({ success: false, message: 'Order not found' });

    res.status(200).json({ success: true, order });
  } catch (error) {
    next(error);
  }
};

// @desc    Update order status
// @route   PUT /api/orders/:id/status
// @access  Private
exports.updateOrderStatus = async (req, res, next) => {
  try {
    const { status, note, estimatedTime } = req.body;
    const restaurant = await Restaurant.findOne({ owner: req.user.id });

    const order = await Order.findOne({ _id: req.params.id, restaurant: restaurant._id });
    if (!order) return res.status(404).json({ success: false, message: 'Order not found' });

    order.status = status;
    order.statusHistory.push({ status, note: note || `Status updated to ${status}` });
    if (estimatedTime) order.estimatedTime = estimatedTime;

    // If completed, update revenue
    if (status === 'completed') {
      await Restaurant.findByIdAndUpdate(restaurant._id, {
        $inc: { totalRevenue: order.totalAmount }
      });
      // Free up table
      if (order.table) {
        await Table.findByIdAndUpdate(order.table, {
          isOccupied: false,
          currentOrder: null
        });
      }
    }

    await order.save();

    // Emit socket event
    if (req.app.get('io')) {
      req.app.get('io').to(`restaurant_${restaurant._id}`).emit('order_updated', { order });
      req.app.get('io').to(`order_${order._id}`).emit('status_update', { status, order });
      req.app.get('io').to(`shop_queue_${restaurant.shopId}`).emit('queue_updated');
    }

    res.status(200).json({ success: true, message: 'Order status updated', order });
  } catch (error) {
    next(error);
  }
};

// @desc    Get live orders (pending, accepted, preparing)
// @route   GET /api/orders/live
// @access  Private
exports.getLiveOrders = async (req, res, next) => {
  try {
    const restaurant = await Restaurant.findOne({ owner: req.user.id });
    const orders = await Order.find({
      restaurant: restaurant._id,
      status: { $in: ['pending', 'accepted', 'preparing', 'ready'] }
    })
      .sort({ createdAt: -1 })
      .populate('table', 'tableNumber location');

    res.status(200).json({ success: true, count: orders.length, orders });
  } catch (error) {
    next(error);
  }
};

// @desc    Cancel order by customer
// @route   PUT /api/orders/track/:orderId/cancel
// @access  Public
exports.cancelOrderCustomer = async (req, res, next) => {
  try {
    const order = await Order.findOne({ orderId: req.params.orderId }).populate('restaurant');
    if (!order) return res.status(404).json({ success: false, message: 'Order not found' });

    if (!['pending', 'accepted'].includes(order.status)) {
      return res.status(400).json({ success: false, message: 'Order cannot be cancelled at this stage' });
    }

    order.status = 'cancelled';
    order.statusHistory.push({ status: 'cancelled', note: 'Cancelled by customer' });
    await order.save();

    // Free up table if occupied by this order
    if (order.table) {
      await Table.findByIdAndUpdate(order.table, { isOccupied: false, currentOrder: null });
    }

    // Emit socket event to dashboard
    if (req.app.get('io')) {
      req.app.get('io').to(`restaurant_${order.restaurant._id}`).emit('order_updated', { order });
      req.app.get('io').to(`order_${order._id}`).emit('status_update', { status: 'cancelled', order });
      req.app.get('io').to(`shop_queue_${order.restaurant.shopId}`).emit('queue_updated');
    }

    res.status(200).json({ success: true, message: 'Order cancelled successfully', order });
  } catch (error) {
    next(error);
  }
};

// @desc    Get live queue for a shop
// @route   GET /api/orders/queue/:shopId
// @access  Public
exports.getShopQueue = async (req, res, next) => {
  try {
    const restaurant = await Restaurant.findOne({ shopId: req.params.shopId });
    if (!restaurant) return res.status(404).json({ success: false, message: 'Restaurant not found' });

    // Find all active orders (not completed, not cancelled)
    const activeOrders = await Order.find({
      restaurant: restaurant._id,
      status: { $in: ['pending', 'accepted', 'preparing', 'ready'] }
    })
    .sort({ createdAt: 1 })
    .select('orderId status items createdAt customer'); // only select necessary safe info

    res.status(200).json({ success: true, count: activeOrders.length, queue: activeOrders });
  } catch (error) {
    next(error);
  }
};
