import express from "express";
import Booking from "../models/Booking.js";
import ServiceProvider from "../models/ServiceProvider.js";

const router = express.Router();

// --- Bayesian helper ---
function bayesianScore(p, globalAvg, m = 5) {
  const v = p.ratingCount || 0;
  const R = p.averageRating || 0;
  const C = globalAvg || 0;
  return (v / (v + m)) * R + (m / (v + m)) * C;
}

// ✅ 1) Create booking
router.post("/", async (req, res) => {
  console.log("📩 Received booking request:", req.body);
  try {
    // Validation check
    if (!req.body.customerName || !req.body.services) {
      return res
        .status(400)
        .json({ error: "Missing required fields: customerName or services" });
    }

    const booking = await Booking.create(req.body);
    console.log("✅ Booking saved successfully:", booking);
    res.status(201).json(booking);
  } catch (e) {
    console.error("❌ Error saving booking:", e.message);
    res.status(400).json({ error: e.message });
  }
});

// ✅ 2) Get verified providers for services (Bayesian + Backtracking)
router.get("/candidates", async (req, res) => {
  try {
    const { services = "" } = req.query; // e.g. "Plumbing,Electrical Repairs"
    const requested = services.split(",").map((s) => s.trim()).filter(Boolean);

    if (!requested.length)
      return res.status(400).json({ error: "No services provided." });

    // Fetch verified providers with any of those skills
    const providers = await ServiceProvider.find({
      status: "verified",
      skills: { $in: requested },
    }).lean();

    if (providers.length === 0)
      return res.status(404).json({ message: "No verified providers found." });

    // --- Bayesian rating ---
    const globalAvg =
      providers.reduce((a, b) => a + (b.averageRating || 0), 0) /
      (providers.length || 1);

    const withScores = providers.map((p) => ({
      ...p,
      weightedScore: bayesianScore(p, globalAvg, 5),
    }));

    // --- Backtracking: find best combo that covers all requested services ---
    let bestCombo = [];
    let bestScore = 0;

    function coversAll(combo) {
      const covered = new Set();
      combo.forEach((p) => p.skills.forEach((s) => covered.add(s)));
      return requested.every((s) => covered.has(s));
    }

    function backtrack(start = 0, combo = []) {
      if (coversAll(combo)) {
        const score =
          combo.reduce((sum, p) => sum + p.weightedScore, 0) / combo.length;
        if (score > bestScore) {
          bestScore = score;
          bestCombo = [...combo];
        }
        return;
      }

      for (let i = start; i < withScores.length; i++) {
        combo.push(withScores[i]);
        backtrack(i + 1, combo);
        combo.pop();
      }
    }

    backtrack(); // Run the heavy search

    if (bestCombo.length === 0) {
      return res.json({
        message: "No full combination covers all services.",
        candidates: withScores.sort((a, b) => b.weightedScore - a.weightedScore),
      });
    }

    res.json({
      message: "✅ Best combination found using backtracking optimization.",
      bestScore,
      bestCombo,
    });
  } catch (e) {
    console.error("❌ Error in /candidates route:", e.message);
    res.status(500).json({ error: e.message });
  }
});

// ✅ 3) Provider accepts a booking
router.patch("/:id/provider-accept", async (req, res) => {
  try {
    const { providerId } = req.body;
    const booking = await Booking.findByIdAndUpdate(
      req.params.id,
      { status: "provider_accepted", providerId },
      { new: true }
    );
    res.json(booking);
  } catch (e) {
    console.error("❌ Error in provider-accept:", e.message);
    res.status(400).json({ error: e.message });
  }
});

// ✅ 4) Customer confirms
router.patch("/:id/customer-confirm", async (req, res) => {
  try {
    const booking = await Booking.findByIdAndUpdate(
      req.params.id,
      { status: "both_confirmed" },
      { new: true }
    );
    res.json(booking);
  } catch (e) {
    console.error("❌ Error in customer-confirm:", e.message);
    res.status(400).json({ error: e.message });
  }
});

// ✅ 5) Mark completed (called after service day)
router.patch("/:id/complete", async (req, res) => {
  try {
    const booking = await Booking.findByIdAndUpdate(
      req.params.id,
      { status: "completed" },
      { new: true }
    );
    res.json(booking);
  } catch (e) {
    console.error("❌ Error in mark-complete:", e.message);
    res.status(400).json({ error: e.message });
  }
});

export default router;
