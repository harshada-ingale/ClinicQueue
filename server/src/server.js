import "dotenv/config";
import app from "./app.js";
import { connectDatabase } from "./config/database.js";
import { validateAuthConfig } from "./features/auth/auth.validation.js";

const port = process.env.PORT || 5000;

async function startServer() {
  validateAuthConfig();
  await connectDatabase();

  app.listen(port, () => {
    console.log(`ClinicQueue server listening on port ${port}`);
  });
}

startServer().catch((error) => {
  console.error("Failed to start ClinicQueue server:", error);
  process.exitCode = 1;
});
