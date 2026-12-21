import mongoose from "mongoose";

export const APPOINTMENT_STATUSES = [
  "Booked",
  "Checked In",
  "In Progress",
  "Completed",
  "Cancelled",
];

const appointmentSchema = new mongoose.Schema(
  {
    patientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    doctorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    slotId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Availability",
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
    tokenNumber: {
      type: Number,
      required: true,
      min: 1,
    },
    status: {
      type: String,
      enum: APPOINTMENT_STATUSES,
      required: true,
      default: "Booked",
    },
    active: {
      type: Boolean,
      required: true,
      default: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  { timestamps: true },
);

appointmentSchema.index(
  { slotId: 1 },
  { unique: true, partialFilterExpression: { active: true } },
);
appointmentSchema.index({ doctorId: 1, clinicDate: 1, tokenNumber: 1 }, { unique: true });
appointmentSchema.index({ patientId: 1, startsAt: 1 });
appointmentSchema.index({ doctorId: 1, clinicDate: 1, startsAt: 1, status: 1 });

const Appointment = mongoose.models.Appointment
  || mongoose.model("Appointment", appointmentSchema);

export default Appointment;
