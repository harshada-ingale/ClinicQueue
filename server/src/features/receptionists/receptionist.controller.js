import User from "../auth/user.model.js";
import { HttpError } from "../auth/auth.validation.js";
import {
  validatePatientRegistration,
  validatePatientSearch,
} from "./receptionist.validation.js";

const MAX_PATIENT_RESULTS = 100;

function safePatient(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt,
  };
}

export async function listPatients(request, response) {
  const search = validatePatientSearch(request.query.search || "");
  const filter = { role: "Patient" };

  if (search) {
    const escapedSearch = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const expression = new RegExp(escapedSearch, "i");
    filter.$or = [{ name: expression }, { email: expression }];
  }

  const patients = await User.find(filter)
    .select("name email role createdAt")
    .sort({ createdAt: -1 })
    .limit(MAX_PATIENT_RESULTS)
    .lean();

  response.json({
    patients: patients.map((patient) => ({
      id: patient._id.toString(),
      name: patient.name,
      email: patient.email,
      role: patient.role,
      createdAt: patient.createdAt,
    })),
  });
}

export async function createPatient(request, response) {
  const details = validatePatientRegistration(request.body);

  try {
    const patient = await User.create({ ...details, role: "Patient" });
    response.status(201).json({ patient: safePatient(patient) });
  } catch (error) {
    if (error?.code === 11000) {
      throw new HttpError(409, "An account with that email already exists.");
    }
    throw error;
  }
}
