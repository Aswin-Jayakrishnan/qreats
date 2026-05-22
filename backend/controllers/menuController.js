const MenuItem = require('../models/MenuItem');
const Restaurant = require('../models/Restaurant');

// @desc    Get all menu items for a restaurant
// @route   GET /api/menu
// @access  Private
exports.getMenuItems = async (req, res, next) => {
  try {
    const restaurant = await Restaurant.findOne({ owner: req.user.id });
    if (!restaurant) return res.status(404).json({ success: false, message: 'Restaurant not found' });

    const { category, search, isAvailable } = req.query;
    let query = { restaurant: restaurant._id };

    if (category) query.category = category;
    if (isAvailable !== undefined) query.isAvailable = isAvailable === 'true';
    if (search) query.name = { $regex: search, $options: 'i' };

    const items = await MenuItem.find(query).sort({ category: 1, sortOrder: 1, createdAt: -1 });

    res.status(200).json({ success: true, count: items.length, items });
  } catch (error) {
    next(error);
  }
};

// @desc    Add menu item
// @route   POST /api/menu
// @access  Private
exports.addMenuItem = async (req, res, next) => {
  try {
    const restaurant = await Restaurant.findOne({ owner: req.user.id });
    if (!restaurant) return res.status(404).json({ success: false, message: 'Restaurant not found' });

    const itemData = {
      ...req.body,
      restaurant: restaurant._id
    };

    if (req.file) {
      itemData.image = `/uploads/menu/${req.file.filename}`;
    }

    // Convert string booleans
    if (typeof itemData.isVeg === 'string') itemData.isVeg = itemData.isVeg === 'true';
    if (typeof itemData.isAvailable === 'string') itemData.isAvailable = itemData.isAvailable === 'true';
    if (typeof itemData.isFeatured === 'string') itemData.isFeatured = itemData.isFeatured === 'true';
    if (typeof itemData.isSpicy === 'string') itemData.isSpicy = itemData.isSpicy === 'true';

    const item = await MenuItem.create(itemData);

    res.status(201).json({ success: true, message: 'Menu item added successfully', item });
  } catch (error) {
    next(error);
  }
};

// @desc    Update menu item
// @route   PUT /api/menu/:id
// @access  Private
exports.updateMenuItem = async (req, res, next) => {
  try {
    const restaurant = await Restaurant.findOne({ owner: req.user.id });

    let item = await MenuItem.findOne({ _id: req.params.id, restaurant: restaurant._id });
    if (!item) return res.status(404).json({ success: false, message: 'Menu item not found' });

    const updateData = { ...req.body };

    if (req.file) {
      updateData.image = `/uploads/menu/${req.file.filename}`;
    }

    if (typeof updateData.isVeg === 'string') updateData.isVeg = updateData.isVeg === 'true';
    if (typeof updateData.isAvailable === 'string') updateData.isAvailable = updateData.isAvailable === 'true';
    if (typeof updateData.isFeatured === 'string') updateData.isFeatured = updateData.isFeatured === 'true';
    if (typeof updateData.isSpicy === 'string') updateData.isSpicy = updateData.isSpicy === 'true';

    item = await MenuItem.findByIdAndUpdate(req.params.id, updateData, { new: true, runValidators: true });

    res.status(200).json({ success: true, message: 'Menu item updated successfully', item });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete menu item
// @route   DELETE /api/menu/:id
// @access  Private
exports.deleteMenuItem = async (req, res, next) => {
  try {
    const restaurant = await Restaurant.findOne({ owner: req.user.id });
    const item = await MenuItem.findOne({ _id: req.params.id, restaurant: restaurant._id });
    if (!item) return res.status(404).json({ success: false, message: 'Menu item not found' });

    await item.deleteOne();

    res.status(200).json({ success: true, message: 'Menu item deleted successfully' });
  } catch (error) {
    next(error);
  }
};

// @desc    Toggle item availability
// @route   PATCH /api/menu/:id/toggle
// @access  Private
exports.toggleAvailability = async (req, res, next) => {
  try {
    const restaurant = await Restaurant.findOne({ owner: req.user.id });
    const item = await MenuItem.findOne({ _id: req.params.id, restaurant: restaurant._id });
    if (!item) return res.status(404).json({ success: false, message: 'Menu item not found' });

    item.isAvailable = !item.isAvailable;
    await item.save();

    res.status(200).json({ success: true, message: `Item ${item.isAvailable ? 'enabled' : 'disabled'}`, item });
  } catch (error) {
    next(error);
  }
};

// @desc    Get menu categories summary
// @route   GET /api/menu/categories
// @access  Private
exports.getCategoriesSummary = async (req, res, next) => {
  try {
    const restaurant = await Restaurant.findOne({ owner: req.user.id });
    const summary = await MenuItem.aggregate([
      { $match: { restaurant: restaurant._id } },
      { $group: { _id: '$category', count: { $sum: 1 }, available: { $sum: { $cond: ['$isAvailable', 1, 0] } } } },
      { $sort: { '_id': 1 } }
    ]);
    res.status(200).json({ success: true, categories: summary });
  } catch (error) {
    next(error);
  }
};
