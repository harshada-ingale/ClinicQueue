import User from "../auth/user.model.js";
import { HttpError } from "../auth/auth.validation.js";
import { validateProfileUpdate } from "./patient.validation.js";

function safeProfile(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
  };
}

export async function getProfile(request, response) {
  const user = await User.findById(request.user.id);
  if (!user || user.role !== "Patient") {
    throw new HttpError(404, "Patient profile not found.");
  }

  response.json({ user: safeProfile(user) });
}

export async function updateProfile(request, response) {
  const updates = validateProfileUpdate(request.body);

  try {
    const user = await User.findOneAndUpdate(
      { _id: request.user.id, role: "Patient" },
      { $set: updates },
      { new: true, runValidators: true },
    );

    if (!user) {
      throw new HttpError(404, "Patient profile not found.");
    }

    response.json({ user: safeProfile(user) });
  } catch (error) {
    if (error?.code === 11000) {
      throw new HttpError(409, "An account with that email already exists.");
    }
    throw error;
  }
}

export function getAppointmentHistory(_request, response) {
  response.json({ appointments: [], available: false });
}
