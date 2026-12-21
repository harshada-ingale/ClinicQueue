
import "dotenv/config";
import mongoose from "mongoose";
import { connectDatabase } from "../src/config/database.js";
import User from "../src/features/auth/user.model.js";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PASSWORD_MIN_LENGTH = 12;
const PASSWORD_MAX_BYTES = 72;

class ProvisioningError extends Error {}

function readReceptionistDetails() {
  const name = process.env.RECEPTIONIST_NAME?.trim();
  const email = process.env.RECEPTIONIST_EMAIL?.trim().toLowerCase();
  const password = process.env.RECEPTIONIST_PASSWORD;

  if (!name || !email || !password) {
    throw new ProvisioningError(
      "RECEPTIONIST_NAME, RECEPTIONIST_EMAIL, and RECEPTIONIST_PASSWORD are required.",
    );
  }

  if (name.length > 100) {
    throw new ProvisioningError("Name must be at most 100 characters.");
  }

  if (email.length > 254 || !EMAIL_PATTERN.test(email)) {
    throw new ProvisioningError("Invalid email address.");
  }

  if (
    password.length < PASSWORD_MIN_LENGTH ||
    Buffer.byteLength(password, "utf8") > PASSWORD_MAX_BYTES
  ) {
    throw new ProvisioningError(
      "Password must be at least 12 characters and no more than 72 UTF-8 bytes.",
    );
  }

  return { name, email, password };
}

async function provisionReceptionist() {
  try {
    const details = readReceptionistDetails();

    await connectDatabase();

    const existingUser = await User.exists({ email: details.email });

    if (existingUser) {
      throw new ProvisioningError(
        "A user with this email already exists.",
      );
    }

    await User.create({
      name: details.name,
      email: details.email,
      password: details.password,
      role: "Receptionist",
    });

    console.log(
      `Created Receptionist account for ${details.email}.`,
    );
  } catch (error) {
    if (error?.code === 11000) {
      throw new ProvisioningError(
        "A user with this email already exists.",
      );
    }

    throw error;
  } finally {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
  }
}

provisionReceptionist().catch((error) => {
  if (error instanceof ProvisioningError) {
    console.error(`Receptionist provisioning failed: ${error.message}`);
  } else {
    console.error("Receptionist provisioning failed:", {
      name: error?.name,
      code: error?.code,
      message: String(error?.message ?? "Unknown error").replace(
        /mongodb(\+srv)?:\/\/\S+/gi,
        "[REDACTED]",
      ),
    });
  }

  process.exitCode = 1;
});
