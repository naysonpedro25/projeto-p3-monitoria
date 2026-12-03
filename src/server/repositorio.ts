/**
 * Lê o Postgres e devolve os dados no formato `Db` de src/domain/types.ts, o mesmo que as telas
 * e os serviços (src/services) já usam. É a ponte para ligar o front-end ao banco sem reescrever
 * as telas: o que antes vinha de criarDadosIniciais() passa a vir daqui.
 */
import type { Db } from "@/domain/types";
import type { Prisma } from "@/generated/prisma/client";
import { dataDoBanco, horaDoBanco, instanteDoBanco } from "./conversao";
import { prisma } from "./db";

/** O cliente normal ou o de uma transação em andamento (a unidade de trabalho lê dentro dela). */
export type ClienteDb = Prisma.TransactionClient;

export async function carregarDb(cliente: ClienteDb = prisma): Promise<Db> {
  const c = cliente;
  const [
    usuarios,
    disciplinas,
    topicos,
    monitoresDisciplina,
    duvidas,
    atribuicoes,
    respostas,
    acervo,
    aulas,
    presencas,
    convites,
  ] = await Promise.all([
    // `select` explícito: a coluna senha_hash nunca entra nos dados das telas.
    c.usuario.findMany({
      select: {
        id: true,
        nome: true,
        email: true,
        admin: true,
        ativo: true,
        aluno: { select: { curso: true } },
      },
      orderBy: { id: "asc" },
    }),
    c.disciplina.findMany({ orderBy: { id: "asc" } }),
    c.topico.findMany({ orderBy: { id: "asc" } }),
    c.monitorDisciplina.findMany({ orderBy: { id: "asc" } }),
    c.duvida.findMany({ include: { topico: true }, orderBy: { criadaEm: "desc" } }),
    c.atribuicaoDuvida.findMany({ orderBy: { id: "asc" } }),
    c.resposta.findMany({ orderBy: { id: "asc" } }),
    c.acervoItem.findMany({ include: { topico: true }, orderBy: { publicadoEm: "desc" } }),
    c.aulaColetiva.findMany({ include: { topico: true }, orderBy: { id: "asc" } }),
    c.presenca.findMany({ orderBy: { confirmadaEm: "asc" } }),
    c.conviteAula.findMany({ orderBy: { enviadoEm: "asc" } }),
  ]);

  return {
    usuarios: usuarios.map((u) => ({
      id: u.id,
      nome: u.nome,
      email: u.email,
      curso: u.aluno?.curso ?? null,
      ativo: u.ativo,
      admin: u.admin,
    })),
    disciplinas,
    topicos,
    monitoresDisciplina,
    duvidas: duvidas.map((d) => ({
      id: d.id,
      alunoId: d.alunoId,
      disciplinaId: d.topico.disciplinaId,
      topicoId: d.topicoId,
      monitorId: d.monitorId,
      titulo: d.titulo,
      descricao: d.descricao,
      status: d.status,
      criadaEm: instanteDoBanco(d.criadaEm),
      atualizadaEm: instanteDoBanco(d.atualizadaEm),
    })),
    atribuicoes: atribuicoes.map((a) => ({ ...a, atribuidaEm: instanteDoBanco(a.atribuidaEm) })),
    respostas: respostas.map((r) => ({ ...r, respondidaEm: instanteDoBanco(r.respondidaEm) })),
    acervo: acervo.map((a) => ({
      id: a.id,
      disciplinaId: a.topico.disciplinaId,
      topicoId: a.topicoId,
      respostaId: a.respostaId,
      titulo: a.titulo,
      conteudo: a.conteudo,
      codigo: a.codigo,
      periodo: a.periodo,
      publicadoEm: instanteDoBanco(a.publicadoEm),
    })),
    // Registro de sugestões não é guardado no banco: nenhuma tela lê esses dados.
    sugestoes: [],
    aulas: aulas.map((a) => ({
      id: a.id,
      disciplinaId: a.topico.disciplinaId,
      topicoId: a.topicoId,
      monitorId: a.monitorId,
      local: a.local,
      tema: a.tema,
      descricao: a.descricao,
      data: dataDoBanco(a.data),
      horaInicio: horaDoBanco(a.horaInicio),
      horaFim: horaDoBanco(a.horaFim),
      minimoConfirmados: a.minimoConfirmados,
      status: a.status,
      criadaEm: instanteDoBanco(a.criadaEm),
    })),
    // As tabelas associativas usam chave composta; o front só precisa de um id estável na lista.
    presencas: presencas.map((p, i) => ({
      id: i + 1,
      aulaId: p.aulaId,
      alunoId: p.alunoId,
      confirmadaEm: instanteDoBanco(p.confirmadaEm),
    })),
    convites: convites.map((c, i) => ({
      id: i + 1,
      aulaId: c.aulaId,
      alunoId: c.alunoId,
      enviadoEm: instanteDoBanco(c.enviadoEm),
    })),
  };
}
