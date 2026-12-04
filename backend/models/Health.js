const mongoose = require("mongoose");

const healthSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },

    height: {
      type: Number,
      required: true
    },

    weight: {
      type: Number,
      required: true
    },

    // BMI được tính từ height + weight
    bmi: {
      type: Number,
      required: true
    },

    glucose: {
      type: Number
    },
    glucoseUnit: { type: String, enum: ["mg/dL"], default: "mg/dL" },
    glucoseContext: { type: String, enum: ["unknown", "fasting", "post_meal_2h", "random", "ogtt_2h"], default: "unknown" },

    systolic: {
      type: Number
    },

    diastolic: {
      type: Number
    },

    heartRate: {
      type: Number
    },

    prediction: {
      type: String
    },

    predictionStatus: { type: String, enum: ["available", "unavailable", "insufficient_data", "unsupported_context"] },
    predictionSource: { type: String },
    predictionClass: { type: String, enum: ["0", "1", "2"] },
    predictionModelVersion: { type: String },
    predictionDatasetUnit: { type: String, enum: ["mg/dL", "mmol/L"] },
    predictionWarnings: { type: [String], default: [] },
    riskSource: { type: String },
    monitoringRuleVersion: { type: String },

    risk: {
      type: String
    },

    recommendation: {
      type: String
    },

    createdAt: {
      type: Date,
      default: Date.now
    }
  }
);

healthSchema.index({ userId: 1, createdAt: -1, _id: -1 });

module.exports = mongoose.model(
  "Health",
  healthSchema
);
