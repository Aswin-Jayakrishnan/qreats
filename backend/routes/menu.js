const express = require('express');
const router = express.Router();
const {
  getMenuItems, addMenuItem, updateMenuItem, deleteMenuItem, toggleAvailability, getCategoriesSummary
} = require('../controllers/menuController');
const { protect } = require('../middleware/auth');
const upload = require('../middleware/upload');

router.get('/categories', protect, getCategoriesSummary);
router.get('/', protect, getMenuItems);
router.post('/', protect, upload.single('image'), addMenuItem);
router.put('/:id', protect, upload.single('image'), updateMenuItem);
router.delete('/:id', protect, deleteMenuItem);
router.patch('/:id/toggle', protect, toggleAvailability);

module.exports = router;
