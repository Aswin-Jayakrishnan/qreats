const express = require('express');
const router = express.Router();
const {
  getProfile, updateProfile, getDashboard, getPublicRestaurant
} = require('../controllers/restaurantController');
const { protect } = require('../middleware/auth');
const upload = require('../middleware/upload');

router.get('/dashboard', protect, getDashboard);
router.get('/profile', protect, getProfile);
router.put('/profile', protect, upload.fields([{ name: 'logo', maxCount: 1 }, { name: 'banner', maxCount: 1 }]), updateProfile);
router.get('/public/:shopId', getPublicRestaurant);

module.exports = router;
