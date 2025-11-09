import React, { useState } from "react";
import axios from "axios";

const API = "http://localhost:5000";

export default function ReviewPage() {
  const [email, setEmail] = useState("");
  const [bookings, setBookings] = useState([]);
  const [reviews, setReviews] = useState({}); // stores { bookingId: {rating, comment} }

  async function fetchEligible() {
    try {
      const { data } = await axios.get(`${API}/api/reviews/eligible?email=${email}`);
      setBookings(data);
      if (!data.length) alert("No completed bookings found for this email.");
    } catch (e) {
      alert("Error loading eligible bookings.");
    }
  }

  async function submitReview(bookingId, providerId) {
    const { rating, comment } = reviews[bookingId] || {};
    if (!rating) return alert("Please select a rating first!");

    try {
      await axios.post(`${API}/api/reviews`, {
        bookingId,
        providerId,
        rating,
        comment,
      });
      alert("✅ Review submitted successfully!");
      // refresh list after review
      fetchEligible();
    } catch (e) {
      alert("Error submitting review.");
    }
  }

  return (
    <section className="min-h-screen py-16 px-6 bg-gradient-to-br from-[#021138] via-[#0A2C70] to-[#133F9A] text-white">
      <div className="max-w-4xl mx-auto bg-white/10 p-8 rounded-2xl shadow-2xl backdrop-blur-sm border border-white/10">
        <h1 className="text-3xl font-bold mb-6 text-center">⭐ Review Your Completed Bookings</h1>

        {/* Email input */}
        <div className="flex gap-3 mb-6">
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Enter your booking email"
            className="flex-1 px-4 py-2 rounded-lg text-black"
          />
          <button
            onClick={fetchEligible}
            className="px-6 py-2 bg-[#1778F2] hover:bg-[#0A54C1] rounded-lg font-semibold"
          >
            Search
          </button>
        </div>

        {/* List of bookings */}
        {bookings.length > 0 && (
          <div className="space-y-6">
            {bookings.map((b) => (
              <div key={b._id} className="bg-white/20 p-5 rounded-lg shadow-lg border border-white/20">
                <h2 className="text-lg font-semibold text-white mb-1">
                  {b.providerId?.fullName || "Service Provider"}
                </h2>
                <p className="text-sm text-gray-200 mb-3">
                  Services: {b.providerId?.skills?.join(", ")} <br />
                  Average Rating: {b.providerId?.averageRating?.toFixed(1) || "N/A"}
                </p>

                {/* Rating stars */}
                <div className="flex items-center mb-3">
                  {[1, 2, 3, 4, 5].map((num) => (
                    <button
                      key={num}
                      onClick={() =>
                        setReviews((prev) => ({
                          ...prev,
                          [b._id]: { ...prev[b._id], rating: num },
                        }))
                      }
                      className={`text-2xl ${
                        reviews[b._id]?.rating >= num ? "text-yellow-400" : "text-gray-400"
                      }`}
                    >
                      ★
                    </button>
                  ))}
                </div>

                {/* Comment box */}
                <textarea
                  placeholder="Write a comment (optional)"
                  value={reviews[b._id]?.comment || ""}
                  onChange={(e) =>
                    setReviews((prev) => ({
                      ...prev,
                      [b._id]: { ...prev[b._id], comment: e.target.value },
                    }))
                  }
                  className="w-full p-2 rounded-md text-black mb-3"
                />

                <button
                  onClick={() => submitReview(b._id, b.providerId?._id)}
                  className="bg-green-600 hover:bg-green-700 px-6 py-2 rounded-lg text-white font-semibold"
                >
                  Submit Review
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
