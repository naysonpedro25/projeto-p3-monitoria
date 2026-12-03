/**
 * Prisma Client do servidor. Só pode ser importado em código que roda no servidor
 * (rotas de API, Server Actions, scripts como o seed), nunca em componentes "use client".
 */
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

function criarCliente() {
  const connectionString = process.env["DATABASE_URL"];
  if (!connectionString) {
    throw new Error("DATABASE_URL não definida. Copie .env.example para .env.");
  }
  return new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
}

// No `next dev` os módulos são recarregados a cada edição; guardar o cliente no globalThis
// evita abrir uma conexão nova com o Postgres a cada recarga.
const globalComPrisma = globalThis as unknown as { prisma?: ReturnType<typeof criarCliente> };

export const prisma = globalComPrisma.prisma ?? criarCliente();

if (process.env.NODE_ENV !== "production") globalComPrisma.prisma = prisma;
