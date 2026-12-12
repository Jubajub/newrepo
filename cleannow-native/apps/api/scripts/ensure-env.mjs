// Crée apps/api/.env à partir de .env.example s'il n'existe pas encore.
import { copyFileSync, existsSync } from "node:fs";

if (existsSync(".env")) {
  console.log("✔ .env déjà présent, conservé.");
} else {
  copyFileSync(".env.example", ".env");
  console.log("✔ .env créé à partir de .env.example");
}
