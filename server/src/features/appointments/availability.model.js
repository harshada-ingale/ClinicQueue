import mongoose from "mongoose";

const availabilitySchema = new mongoose.Schema(
  {
    doctorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    startsAt: {
      type: Date,
      required: true,
    },
    endsAt: {
      type: Date,
      required: true,
    },
    clinicDate: {
      type: String,
      required: true,
      match: /^\d{4}-\d{2}-\d{2}$/,
    },
    isOpen: {
      type: Boolean,
      required: true,
      default: true,
    },
  },
  { timestamps: true },
);

availabilitySchema.index({ doctorId: 1, startsAt: 1 }, { unique: true });
availabilitySchema.index({ doctorId: 1, clinicDate: 1, startsAt: 1 });

const Availability = mongoose.models.Availability
  || mongoose.model("Availability", availabilitySchema);

export default Availability;
