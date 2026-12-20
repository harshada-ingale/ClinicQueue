import User from "../auth/user.model.js";
import { HttpError } from "../auth/auth.validation.js";
import { validateDoctorProfileUpdate } from "./doctor.validation.js";

function safeProfile(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    specialization: user.specialization || "",
  };
}

export async function getProfile(request, response) {
  const user = await User.findOne({ _id: request.user.id, role: "Doctor" });
  if (!user) {
    throw new HttpError(404, "Doctor profile not found.");
  }

  response.json({ user: safeProfile(user) });
}

export async function updateProfile(request, response) {
  const updates = validateDoctorProfileUpdate(request.body);
  const user = await User.findOneAndUpdate(
    { _id: request.user.id, role: "Doctor" },
    { $set: updates },
    { new: true, runValidators: true },
  );

  if (!user) {
    throw new HttpError(404, "Doctor profile not found.");
  }

  response.json({ user: safeProfile(user) });
}
