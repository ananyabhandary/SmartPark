const mongoose = require("mongoose");

const activityLogSchema = new mongoose.Schema(
  {
    action: { type: String, required: true },
    vehicle_number: { type: String, required: true },
    vehicle_type: { type: String },
    ticket_id: { type: String, required: true },
    entry_time: { type: Date },
    exit_time: { type: Date },
    fare: { type: Number },
  },
  { timestamps: true }
);

module.exports = mongoose.model("ActivityLog", activityLogSchema);