import express from "express";
import Review from "../models/Review.js";
import ServiceProvider from "../models/ServiceProvider.js";
import Booking from "../models/Booking.js";

const router = express.Router();

/** ✅ Create a review (only if booking is completed) */
router.post("/", async (req, res) => {
  try {
    const { bookingId, providerId, rating, comment } = req.body;
    const booking = await Booking.findById(bookingId);

    if (!booking || booking.status !== "completed") {
      return res.status(400).json({ error: "Booking not completed yet" });
    }

    // Create the review
    const review = await Review.create({
      bookingId,
      providerId,
      rating,
      comment,
    });

    // Incrementally update provider’s rating
    const p = await ServiceProvider.findById(providerId);
    if (!p) return res.status(404).json({ error: "Provider not found" });

    const total = (p.averageRating || 0) * (p.ratingCount || 0) + rating;
    const count = (p.ratingCount || 0) + 1;

    p.averageRating = total / count;
    p.ratingCount = count;
    await p.save();

    res.status(201).json(review);
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

/** ✅ Instantly get eligible bookings for review */
router.get("/eligible", async (req, res) => {
  try {
    const { email, phone } = req.query;
    const q = { status: "completed" };
    if (email) q.customerEmail = email;
    if (phone) q.customerPhone = phone;

    // Return all completed bookings by this user
    const list = await Booking.find(q)
      .populate("providerId", "fullName skills averageRating")
      .sort({ updatedAt: -1 })
      .lean();

    res.json(list);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

export default router;
