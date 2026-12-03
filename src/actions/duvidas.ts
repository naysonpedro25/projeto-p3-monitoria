"use server";

import { z } from "zod";
import { rodarAcao } from "@/server/acao";
import {
  criarDuvida as criarDuvidaRegra,
  iniciarAtendimento as iniciarAtendimentoRegra,
  reatribuirDuvida as reatribuirDuvidaRegra,
  resolverPeloAcervo as resolverPeloAcervoRegra,
  responderDuvida as responderDuvidaRegra,
} from "@/services/monitoria";
import type { RespostaAcao } from "./tipos";

const id = z.number().int().positive();

/** Aluno envia uma dúvida; ela vai para o monitor de menor carga da disciplina. */
export async function criarDuvida(entrada: {
  disciplinaId: number;
  topicoNome: string;
  titulo: string;
  descricao: string;
  sugestoesExibidas: { acervoItemId: number; similaridade: number }[];
}): Promise<RespostaAcao<{ monitorNome: string | null }>> {
  return rodarAcao(["aluno"], (db, sessao) => {
    const dados = z
      .object({
        disciplinaId: id,
        topicoNome: z.string().max(80),
        titulo: z.string().max(120),
        descricao: z.string().max(4000),
        sugestoesExibidas: z
          .array(z.object({ acervoItemId: id, similaridade: z.number().min(0).max(100) }))
          .max(10),
      })
      .parse(entrada);
    const r = criarDuvidaRegra(db, { ...dados, alunoId: sessao.usuarioId });
    return { db: r.db, valor: { monitorNome: r.valor.monitor?.nome ?? null } };
  });
}

/** "Isso resolveu minha dúvida": confere o item. A sugestão não é guardada no banco. */
export async function resolverPeloAcervo(
  acervoItemId: number,
  similaridade: number,
): Promise<RespostaAcao<null>> {
  return rodarAcao(["aluno"], (db, sessao) => {
    const r = resolverPeloAcervoRegra(
      db,
      sessao.usuarioId,
      id.parse(acervoItemId),
      z.number().min(0).max(100).parse(similaridade),
    );
    return { db: r.db, valor: null };
  });
}

/** Monitor abre um chamado dele que estava pendente: passa a "em atendimento". */
export async function iniciarAtendimento(duvidaId: number): Promise<RespostaAcao<null>> {
  return rodarAcao(["monitor"], (db, sessao) => ({
    db: iniciarAtendimentoRegra(db, id.parse(duvidaId), sessao.usuarioId),
    valor: null,
  }));
}

/** Repassa o chamado a outro monitor (ou ao de menor carga, sem destino). */
export async function reatribuirDuvida(
  duvidaId: number,
  paraMonitorId: number | null,
): Promise<RespostaAcao<{ monitorNome: string }>> {
  return rodarAcao(["monitor"], (db, sessao) => {
    const r = reatribuirDuvidaRegra(
      db,
      id.parse(duvidaId),
      sessao.usuarioId,
      id.nullable().parse(paraMonitorId),
    );
    return { db: r.db, valor: { monitorNome: r.valor.nome } };
  });
}

/** Monitor responde; se marcar, a resposta vira um item público do acervo. */
export async function responderDuvida(entrada: {
  duvidaId: number;
  texto: string;
  codigo: string;
  publicarNoAcervo: boolean;
}): Promise<RespostaAcao<null>> {
  return rodarAcao(["monitor"], (db, sessao) => {
    const dados = z
      .object({
        duvidaId: id,
        texto: z.string().max(5000),
        codigo: z.string().max(5000),
        publicarNoAcervo: z.boolean(),
      })
      .parse(entrada);
    const r = responderDuvidaRegra(db, { ...dados, monitorId: sessao.usuarioId });
    return { db: r.db, valor: null };
  });
}
