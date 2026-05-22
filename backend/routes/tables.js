const express = require('express');
const router = express.Router();
const {
  getTables, createTable, regenerateQR, generateRestaurantQR, updateTable, deleteTable
} = require('../controllers/tableController');
const { protect } = require('../middleware/auth');

router.get('/', protect, getTables);
router.post('/', protect, createTable);
router.post('/restaurant-qr', protect, generateRestaurantQR);
router.put('/:id', protect, updateTable);
router.put('/:id/regenerate-qr', protect, regenerateQR);
router.delete('/:id', protect, deleteTable);

module.exports = router;
