import mongoose from "mongoose";

const dailyTokenSchema = new mongoose.Schema(
  {
    doctorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    clinicDate: {
      type: String,
      required: true,
      match: /^\d{4}-\d{2}-\d{2}$/,
    },
    lastToken: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
    },
  },
  { timestamps: true },
);

dailyTokenSchema.index({ doctorId: 1, clinicDate: 1 }, { unique: true });

const DailyToken = mongoose.models.DailyToken
  || mongoose.model("DailyToken", dailyTokenSchema);

export default DailyToken;
