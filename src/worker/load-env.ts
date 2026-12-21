// Loads .env.local, then .env, for running the worker outside Docker. Must be the worker's first import.
import { config } from "dotenv";

config({ path: [".env.local", ".env"], quiet: true });
