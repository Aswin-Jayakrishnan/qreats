const express = require('express');
const router = express.Router();
const {
  placeOrder, getOrders, getOrder, trackOrder, updateOrderStatus, getLiveOrders
} = require('../controllers/orderController');
const { protect } = require('../middleware/auth');

router.post('/', placeOrder);                       // Public: customer places order
router.get('/live', protect, getLiveOrders);        // Private: live dashboard orders
router.get('/queue/:shopId', require('../controllers/orderController').getShopQueue); // Public: live queue for shop
router.get('/track/:orderId', trackOrder);          // Public: customer order tracking
router.put('/track/:orderId/cancel', require('../controllers/orderController').cancelOrderCustomer); // Public: customer cancel order
router.get('/', protect, getOrders);                // Private: all orders
router.get('/:id', getOrder);                       // Public: single order
router.put('/:id/status', protect, updateOrderStatus); // Private: update status

module.exports = router;
