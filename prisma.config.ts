import "dotenv/config";
import { defineConfig } from "prisma/config";

const url = process.env["DATABASE_URL"];

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  // Sem .env (ex.: o `prisma generate` do postinstall) a URL fica de fora; migrate e seed exigem.
  datasource: url ? { url } : {},
});
