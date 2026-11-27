import Order from "../models/Order.js";
import calcTotal from "../utils/calcTotal.js";

// POST /api/orders (protected) - called after Razorpay payment succeeds
export const createOrder = async (req, res) => {
  const { items, shippingAddress, paymentId } = req.body;
  if (!items?.length) return res.status(400).json({ message: "No order items" });

  const { lines, total } = await calcTotal(items);
  const order = await Order.create({
    user: req.user._id,
    items: lines,
    shippingAddress,
    totalPrice: total,
    paymentId,
    isPaid: Boolean(paymentId),
  });
  res.status(201).json(order);
};

// GET /api/orders/mine (protected)
export const getMyOrders = async (req, res) => {
  res.json(await Order.find({ user: req.user._id }).sort({ createdAt: -1 }));
};
