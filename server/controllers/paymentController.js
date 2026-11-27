import crypto from "crypto";
import Razorpay from "razorpay";
import calcTotal from "../utils/calcTotal.js";

// POST /api/payment/create-order (protected)
// Body: { items: [{ product, qty }] } -> returns a Razorpay order
export const createPaymentOrder = async (req, res) => {
  const razorpay = new Razorpay({
    key_id: process.env.RAZORPAY_KEY_ID,
    key_secret: process.env.RAZORPAY_KEY_SECRET,
  });
  const { total } = await calcTotal(req.body.items);
  const order = await razorpay.orders.create({
    amount: Math.round(total * 100), // Razorpay uses paise
    currency: "INR",
    receipt: `rcpt_${Date.now()}`,
  });
  res.json(order);
};

// POST /api/payment/verify (protected) - checks the signature Razorpay returns
export const verifyPayment = (req, res) => {
  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;
  const expected = crypto
    .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
    .update(`${razorpay_order_id}|${razorpay_payment_id}`)
    .digest("hex");
  if (expected !== razorpay_signature) {
    return res.status(400).json({ message: "Invalid payment signature" });
  }
  res.json({ verified: true });
};
