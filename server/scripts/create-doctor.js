import "dotenv/config";
import mongoose from "mongoose";
import { connectDatabase } from "../src/config/database.js";
import User from "../src/features/auth/user.model.js";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PASSWORD_MIN_LENGTH = 12;
const PASSWORD_MAX_BYTES = 72;

class ProvisioningError extends Error {}

function readDoctorDetails() {
  const name = process.env.DOCTOR_NAME?.trim();
  const email = process.env.DOCTOR_EMAIL?.trim().toLowerCase();
  const password = process.env.DOCTOR_PASSWORD;

  if (!name || !email || !password) {
    throw new ProvisioningError(
      "DOCTOR_NAME, DOCTOR_EMAIL, and DOCTOR_PASSWORD are all required.",
    );
  }
  if (name.length > 100) {
    throw new ProvisioningError("DOCTOR_NAME must be at most 100 characters.");
  }
  if (email.length > 254 || !EMAIL_PATTERN.test(email)) {
    throw new ProvisioningError("DOCTOR_EMAIL must be a valid email address.");
  }
  if (
    password.length < PASSWORD_MIN_LENGTH ||
    Buffer.byteLength(password, "utf8") > PASSWORD_MAX_BYTES
  ) {
    throw new ProvisioningError(
      "DOCTOR_PASSWORD must be at least 12 characters and no more than 72 UTF-8 bytes.",
    );
  }

  return { name, email, password };
}

async function provisionDoctor() {
  try {
    const doctorDetails = readDoctorDetails();
    await connectDatabase();

    if (await User.exists({ email: doctorDetails.email })) {
      throw new ProvisioningError("A user with this email already exists.");
    }

    await User.create({
      ...doctorDetails,
      role: "Doctor",
    });

    console.log(`Created Doctor account for ${doctorDetails.email}.`);
  } catch (error) {
    if (error?.code === 11000) {
      throw new ProvisioningError("A user with this email already exists.");
    }
    throw error;
  } finally {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
  }
}

provisionDoctor().catch((error) => {
  if (error instanceof ProvisioningError) {
    console.error(`Doctor provisioning failed: ${error.message}`);
  } else {
    console.error("Doctor provisioning failed. Check server configuration and database availability.");
  }
  process.exitCode = 1;
});
