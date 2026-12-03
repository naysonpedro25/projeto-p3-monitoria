/**
 * Deixa o banco no estado inicial: só a conta de administrador e as disciplinas
 * (src/data/seed.ts). Apaga todo o resto antes de inserir: rode quantas vezes quiser com
 * `pnpm db:seed`.
 */
import "dotenv/config";
import bcrypt from "bcryptjs";
import { criarDadosIniciais } from "@/data/seed";
import { SENHA_ADMIN_DEMO } from "@/domain/constantes";
import { prisma } from "@/server/db";

const TABELAS = [
  "convite_aula",
  "presenca",
  "aula_coletiva",
  "acervo_item",
  "resposta",
  "atribuicao_duvida",
  "duvida",
  "monitor_disciplina",
  "monitor",
  "aluno",
  "topico",
  "disciplina",
  "usuario",
];

async function main() {
  const db = criarDadosIniciais();
  const senhaHash = await bcrypt.hash(SENHA_ADMIN_DEMO, 10);

  await prisma.$executeRawUnsafe(
    `TRUNCATE ${TABELAS.map((t) => `"${t}"`).join(", ")} RESTART IDENTITY CASCADE`,
  );

  // Administrador não é aluno: só a linha em `usuario`.
  await prisma.usuario.createMany({
    data: db.usuarios.map((u) => ({
      id: u.id,
      nome: u.nome,
      email: u.email.toLowerCase(),
      senhaHash,
      admin: u.admin,
      ativo: u.ativo,
    })),
  });
  await prisma.disciplina.createMany({ data: db.disciplinas });

  // Os ids acima são fixos: as sequências continuam a partir do maior.
  for (const tabela of ["usuario", "disciplina"]) {
    await prisma.$executeRawUnsafe(
      `SELECT setval(pg_get_serial_sequence('"${tabela}"', 'id'), (SELECT MAX(id) FROM "${tabela}"))`,
    );
  }

  console.log(
    `Seed concluído: ${db.usuarios.length} administrador e ${db.disciplinas.length} disciplinas. ` +
      "Nenhum aluno, monitor, dúvida ou aula.",
  );
}

main()
  .catch((erro) => {
    console.error(erro);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
