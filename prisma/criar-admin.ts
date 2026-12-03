/**
 * Cria uma conta de administrador. Administrador não é aluno: a conta não ganha linha em `aluno`
 * e só entra pelo perfil Administrador. Pela tela não dá para criar nem promover administradores.
 *
 *   pnpm admin:criar <email> "<Nome completo>"
 *
 * A senha vem da variável ADMIN_SENHA (mínimo de 8 caracteres) ou é gerada e mostrada uma vez.
 */
import "dotenv/config";
import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { emailInstitucional } from "@/domain/format";
import { prisma } from "@/server/db";
import { travarEscrita } from "@/server/unidade-de-trabalho";

function sair(mensagem: string): never {
  console.error(mensagem);
  process.exit(1);
}

async function main() {
  const [emailBruto, ...partesNome] = process.argv.slice(2);
  const email = emailBruto?.trim().toLowerCase() ?? "";
  const nome = partesNome.join(" ").trim().replace(/\s+/g, " ");
  if (!email || nome.length < 3) sair('Uso: pnpm admin:criar <email> "<Nome completo>"');
  if (!emailInstitucional(email)) sair("Use um e-mail institucional da UFAL (@ufal.br).");

  const senhaInformada = process.env["ADMIN_SENHA"];
  if (senhaInformada !== undefined && senhaInformada.length < 8) {
    sair("ADMIN_SENHA precisa ter pelo menos 8 caracteres.");
  }
  const senha = senhaInformada ?? randomBytes(9).toString("base64url");

  const criado = await prisma.$transaction(async (tx) => {
    await travarEscrita(tx);
    const existente = await tx.usuario.findUnique({ where: { email }, select: { id: true } });
    if (existente) return null;
    return tx.usuario.create({
      data: { nome, email, senhaHash: await bcrypt.hash(senha, 10), admin: true },
      select: { id: true },
    });
  });
  if (!criado) sair(`Já existe uma conta com o e-mail ${email}.`);

  console.log(`Administrador criado: ${nome} <${email}> (id ${criado.id}).`);
  if (senhaInformada === undefined) {
    console.log(`Senha gerada (anote agora, ela não é guardada em texto): ${senha}`);
  }
}

main()
  .catch((erro) => {
    console.error(erro);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
