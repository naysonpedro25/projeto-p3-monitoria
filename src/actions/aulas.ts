"use server";

import { z } from "zod";
import { rodarAcao } from "@/server/acao";
import {
  cancelarAula as cancelarAulaRegra,
  confirmarPresenca as confirmarPresencaRegra,
  criarAulaColetiva,
  editarAula as editarAulaRegra,
  removerPresenca as removerPresencaRegra,
} from "@/services/monitoria";
import type { RespostaAcao } from "./tipos";

const id = z.number().int().positive();
const hora = z.string().regex(/^\d{2}:\d{2}$/);

/** Monitor cria uma aula coletiva; os alunos com dúvidas no tópico são convidados. */
export async function criarAula(entrada: {
  disciplinaId: number;
  topicoNome: string;
  local: string;
  tema: string;
  descricao: string;
  data: string;
  horaInicio: string;
  horaFim: string;
  minimoConfirmados: number;
}): Promise<RespostaAcao<{ convidados: number }>> {
  return rodarAcao(["monitor"], (db, sessao) => {
    const dados = z
      .object({
        disciplinaId: id,
        topicoNome: z.string().max(80),
        local: z.string().max(120),
        tema: z.string().max(120),
        descricao: z.string().max(1500),
        data: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        horaInicio: hora,
        horaFim: hora,
        minimoConfirmados: z.number().int().min(0).max(1000),
      })
      .parse(entrada);
    const r = criarAulaColetiva(db, { ...dados, monitorId: sessao.usuarioId });
    return { db: r.db, valor: { convidados: r.valor.convidados } };
  });
}

export async function cancelarAula(aulaId: number): Promise<RespostaAcao<null>> {
  return rodarAcao(["monitor"], (db, sessao) => ({
    db: cancelarAulaRegra(db, id.parse(aulaId), sessao.usuarioId),
    valor: null,
  }));
}

/** Organizador altera tema, descrição, local, data, horário ou mínimo de uma aula ativa. */
export async function editarAula(
  aulaId: number,
  entrada: {
    local: string;
    tema: string;
    descricao: string;
    data: string;
    horaInicio: string;
    horaFim: string;
    minimoConfirmados: number;
  },
): Promise<RespostaAcao<{ presencasApagadas: number }>> {
  return rodarAcao(["monitor"], (db, sessao) => {
    const dados = z
      .object({
        local: z.string().max(120),
        tema: z.string().max(120),
        descricao: z.string().max(1500),
        data: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        horaInicio: hora,
        horaFim: hora,
        minimoConfirmados: z.number().int().min(0).max(1000),
      })
      .parse(entrada);
    return editarAulaRegra(db, id.parse(aulaId), sessao.usuarioId, dados);
  });
}

export async function confirmarPresenca(
  aulaId: number,
): Promise<RespostaAcao<{ aulaConfirmada: boolean }>> {
  return rodarAcao(["aluno"], (db, sessao) =>
    confirmarPresencaRegra(db, id.parse(aulaId), sessao.usuarioId),
  );
}

export async function removerPresenca(aulaId: number): Promise<RespostaAcao<null>> {
  return rodarAcao(["aluno"], (db, sessao) => ({
    db: removerPresencaRegra(db, id.parse(aulaId), sessao.usuarioId),
    valor: null,
  }));
}
