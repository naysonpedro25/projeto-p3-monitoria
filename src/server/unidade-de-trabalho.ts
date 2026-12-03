/**
 * Unidade de trabalho: roda uma regra de negócio de src/services sobre os dados do banco e grava
 * só o que mudou, tudo numa transação.
 *
 *   1. trava as escritas (pg_advisory_xact_lock), para duas ações ao mesmo tempo não gerarem o mesmo id;
 *   2. carrega os dados com carregarDb();
 *   3. roda a regra (as validações e mensagens de erro continuam as de src/services);
 *   4. compara o antes e o depois e grava inserções, atualizações e remoções.
 *
 * As regras calculam os ids novos (maior id + 1). Com a trava isso é seguro, e no fim as sequências
 * do Postgres são ajustadas para os inserts diretos (como o cadastro) não colidirem.
 */
import type {
  AcervoItem,
  AtribuicaoDuvida,
  AulaColetiva,
  ConfirmacaoPresenca,
  ConviteAula,
  Db,
  Duvida,
  MonitorDisciplina,
  Resposta,
  Topico,
  Usuario,
} from "@/domain/types";
import { dataParaBanco, horaParaBanco, instanteParaBanco } from "./conversao";
import { prisma } from "./db";
import { carregarDb, type ClienteDb } from "./repositorio";

/** Número fixo da trava de escrita (qualquer inteiro, desde que seja sempre o mesmo). */
const TRAVA_ESCRITA = 72_031;

/** Mudança que a regra fez e que esta camada não sabe gravar: indica erro de programação. */
export class MudancaNaoSuportada extends Error {}

export async function travarEscrita(tx: ClienteDb): Promise<void> {
  await tx.$executeRawUnsafe(`SELECT pg_advisory_xact_lock(${TRAVA_ESCRITA})`);
}

/**
 * Executa `regra` com a trava e grava o resultado. A regra recebe os dados atuais e devolve
 * os dados novos e um valor de retorno (o mesmo formato `Resultado` de src/services).
 */
export async function executarRegra<T>(regra: (db: Db) => { db: Db; valor: T }): Promise<T> {
  return prisma.$transaction(
    async (tx) => {
      await travarEscrita(tx);
      const antes = await carregarDb(tx);
      const { db: depois, valor } = regra(antes);
      await gravarDiferencas(tx, antes, depois);
      return valor;
    },
    { timeout: 15_000 },
  );
}

/* ------------------------------ comparação ------------------------------ */

interface Diferenca<T> {
  inseridos: T[];
  alterados: T[];
  removidos: T[];
}

const igual = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

function comparar<T>(antes: T[], depois: T[], chave: (item: T) => string): Diferenca<T> {
  const mapaAntes = new Map(antes.map((i) => [chave(i), i]));
  const mapaDepois = new Map(depois.map((i) => [chave(i), i]));
  return {
    inseridos: depois.filter((i) => !mapaAntes.has(chave(i))),
    alterados: depois.filter((i) => {
      const anterior = mapaAntes.get(chave(i));
      return anterior !== undefined && !igual(anterior, i);
    }),
    removidos: antes.filter((i) => !mapaDepois.has(chave(i))),
  };
}

const porId = (i: { id: number }) => String(i.id);
const porAulaEAluno = (i: { aulaId: number; alunoId: number }) => `${i.aulaId}:${i.alunoId}`;

function exigirSem(tabela: string, operacao: string, itens: unknown[]): void {
  if (itens.length > 0) {
    throw new MudancaNaoSuportada(
      `A regra tentou ${operacao} em "${tabela}", o que não é suportado.`,
    );
  }
}

/* ------------------------------ gravação ------------------------------ */

export async function gravarDiferencas(tx: ClienteDb, antes: Db, depois: Db): Promise<void> {
  // Disciplinas vêm da seed; nenhuma regra as altera.
  if (!igual(antes.disciplinas, depois.disciplinas)) {
    throw new MudancaNaoSuportada(`A regra alterou "disciplinas", o que não é suportado.`);
  }
  const comSequencia = new Set<string>();

  // topico: criado por quem digita um nome novo (dúvida ou aula). Só inserção.
  const topicos = comparar<Topico>(antes.topicos, depois.topicos, porId);
  exigirSem("topico", "alterar", topicos.alterados);
  exigirSem("topico", "remover", topicos.removidos);
  if (topicos.inseridos.length > 0) {
    await tx.topico.createMany({ data: topicos.inseridos });
    comSequencia.add("topico");
  }

  // usuario (+ aluno): só atualização. Contas novas são criadas pela ação de cadastro.
  const usuarios = comparar<Usuario>(antes.usuarios, depois.usuarios, porId);
  exigirSem("usuario", "inserir", usuarios.inseridos);
  exigirSem("usuario", "remover", usuarios.removidos);
  for (const u of usuarios.alterados) {
    await tx.usuario.update({
      where: { id: u.id },
      data: { nome: u.nome, email: u.email, admin: u.admin, ativo: u.ativo },
    });
    await tx.aluno.updateMany({ where: { usuarioId: u.id }, data: { curso: u.curso } });
  }

  // monitor_disciplina: vínculos novos garantem a linha em `monitor` (todo monitor é aluno).
  const vinculos = comparar<MonitorDisciplina>(
    antes.monitoresDisciplina,
    depois.monitoresDisciplina,
    porId,
  );
  exigirSem("monitor_disciplina", "remover", vinculos.removidos);
  for (const monitorId of new Set(vinculos.inseridos.map((v) => v.monitorId))) {
    await tx.monitor.upsert({
      where: { alunoId: monitorId },
      create: { alunoId: monitorId },
      update: {},
    });
  }
  if (vinculos.inseridos.length > 0) {
    await tx.monitorDisciplina.createMany({ data: vinculos.inseridos });
    comSequencia.add("monitor_disciplina");
  }
  for (const v of vinculos.alterados) {
    await tx.monitorDisciplina.update({
      where: { id: v.id },
      data: { ativo: v.ativo, periodo: v.periodo, disciplinaId: v.disciplinaId },
    });
  }

  // duvida
  const duvidas = comparar<Duvida>(antes.duvidas, depois.duvidas, porId);
  exigirSem("duvida", "remover", duvidas.removidos);
  if (duvidas.inseridos.length > 0) {
    await tx.duvida.createMany({ data: duvidas.inseridos.map(duvidaParaBanco) });
    comSequencia.add("duvida");
  }
  for (const d of duvidas.alterados) {
    const { id, ...dados } = duvidaParaBanco(d);
    await tx.duvida.update({ where: { id }, data: dados });
  }

  // atribuicao_duvida, resposta e acervo_item: só inserção (histórico).
  const atribuicoes = comparar<AtribuicaoDuvida>(antes.atribuicoes, depois.atribuicoes, porId);
  exigirSem("atribuicao_duvida", "alterar", atribuicoes.alterados);
  exigirSem("atribuicao_duvida", "remover", atribuicoes.removidos);
  if (atribuicoes.inseridos.length > 0) {
    await tx.atribuicaoDuvida.createMany({
      data: atribuicoes.inseridos.map((a) => ({
        ...a,
        atribuidaEm: instanteParaBanco(a.atribuidaEm),
      })),
    });
    comSequencia.add("atribuicao_duvida");
  }

  const respostas = comparar<Resposta>(antes.respostas, depois.respostas, porId);
  exigirSem("resposta", "alterar", respostas.alterados);
  exigirSem("resposta", "remover", respostas.removidos);
  if (respostas.inseridos.length > 0) {
    await tx.resposta.createMany({
      data: respostas.inseridos.map((r) => ({
        ...r,
        respondidaEm: instanteParaBanco(r.respondidaEm),
      })),
    });
    comSequencia.add("resposta");
  }

  const acervo = comparar<AcervoItem>(antes.acervo, depois.acervo, porId);
  exigirSem("acervo_item", "alterar", acervo.alterados);
  exigirSem("acervo_item", "remover", acervo.removidos);
  if (acervo.inseridos.length > 0) {
    await tx.acervoItem.createMany({
      data: acervo.inseridos.map((a) => ({
        id: a.id,
        topicoId: a.topicoId,
        respostaId: a.respostaId,
        titulo: a.titulo,
        conteudo: a.conteudo,
        codigo: a.codigo,
        periodo: a.periodo,
        publicadoEm: instanteParaBanco(a.publicadoEm),
      })),
    });
    comSequencia.add("acervo_item");
  }

  // aula_coletiva
  const aulas = comparar<AulaColetiva>(antes.aulas, depois.aulas, porId);
  exigirSem("aula_coletiva", "remover", aulas.removidos);
  if (aulas.inseridos.length > 0) {
    await tx.aulaColetiva.createMany({ data: aulas.inseridos.map(aulaParaBanco) });
    comSequencia.add("aula_coletiva");
  }
  for (const a of aulas.alterados) {
    const { id, ...dados } = aulaParaBanco(a);
    await tx.aulaColetiva.update({ where: { id }, data: dados });
  }

  // presenca: entra e sai (confirmar e tirar presença).
  const presencas = comparar<ConfirmacaoPresenca>(antes.presencas, depois.presencas, porAulaEAluno);
  if (presencas.inseridos.length > 0) {
    await tx.presenca.createMany({
      data: presencas.inseridos.map((p) => ({
        aulaId: p.aulaId,
        alunoId: p.alunoId,
        confirmadaEm: instanteParaBanco(p.confirmadaEm),
      })),
    });
  }
  for (const p of presencas.removidos) {
    await tx.presenca.delete({
      where: { aulaId_alunoId: { aulaId: p.aulaId, alunoId: p.alunoId } },
    });
  }

  // convite_aula: só inserção.
  const convites = comparar<ConviteAula>(antes.convites, depois.convites, porAulaEAluno);
  exigirSem("convite_aula", "remover", convites.removidos);
  if (convites.inseridos.length > 0) {
    await tx.conviteAula.createMany({
      data: convites.inseridos.map((c) => ({
        aulaId: c.aulaId,
        alunoId: c.alunoId,
        enviadoEm: instanteParaBanco(c.enviadoEm),
      })),
    });
  }

  // As regras não persistem sugestões do acervo: nada a gravar.

  for (const tabela of comSequencia) {
    await tx.$executeRawUnsafe(
      `SELECT setval(pg_get_serial_sequence('"${tabela}"', 'id'), (SELECT MAX(id) FROM "${tabela}"))`,
    );
  }
}

const duvidaParaBanco = (d: Duvida) => ({
  id: d.id,
  alunoId: d.alunoId,
  monitorId: d.monitorId,
  topicoId: d.topicoId,
  titulo: d.titulo,
  descricao: d.descricao,
  status: d.status,
  criadaEm: instanteParaBanco(d.criadaEm),
  atualizadaEm: instanteParaBanco(d.atualizadaEm),
});

const aulaParaBanco = (a: AulaColetiva) => ({
  id: a.id,
  monitorId: a.monitorId,
  topicoId: a.topicoId,
  local: a.local,
  tema: a.tema,
  descricao: a.descricao,
  data: dataParaBanco(a.data),
  horaInicio: horaParaBanco(a.horaInicio),
  horaFim: horaParaBanco(a.horaFim),
  minimoConfirmados: a.minimoConfirmados,
  status: a.status,
  criadaEm: instanteParaBanco(a.criadaEm),
});
