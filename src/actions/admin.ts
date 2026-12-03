"use server";

import { z } from "zod";
import { rodarAcao } from "@/server/acao";
import {
  adicionarMonitor as adicionarMonitorRegra,
  definirUsuarioAtivo as definirUsuarioAtivoRegra,
  removerMonitoria as removerMonitoriaRegra,
} from "@/services/usuarios";
import type { RespostaAcao } from "./tipos";

const id = z.number().int().positive();

/** Dá a monitoria a um aluno pelo e-mail (a mesma conta passa a entrar também como monitor). */
export async function adicionarMonitor(
  email: string,
  disciplinaIds: number[],
): Promise<RespostaAcao<{ nome: string; novas: number }>> {
  return rodarAcao(["admin"], (db, sessao) => {
    const r = adicionarMonitorRegra(
      db,
      sessao.usuarioId,
      z.string().max(200).parse(email),
      z.array(id).max(50).parse(disciplinaIds),
    );
    return { db: r.db, valor: { nome: r.valor.usuario.nome, novas: r.valor.novas } };
  });
}

/** Tira o monitor de uma disciplina (ou de todas, com `disciplinaId` nulo). */
export async function removerMonitoria(
  usuarioId: number,
  disciplinaId: number | null,
): Promise<RespostaAcao<null>> {
  return rodarAcao(["admin"], (db, sessao) => {
    const r = removerMonitoriaRegra(
      db,
      sessao.usuarioId,
      id.parse(usuarioId),
      id.nullable().parse(disciplinaId),
    );
    return { db: r.db, valor: null };
  });
}

export async function definirUsuarioAtivo(
  usuarioId: number,
  ativo: boolean,
): Promise<RespostaAcao<null>> {
  return rodarAcao(["admin"], (db, sessao) => {
    const r = definirUsuarioAtivoRegra(
      db,
      sessao.usuarioId,
      id.parse(usuarioId),
      z.boolean().parse(ativo),
    );
    return { db: r.db, valor: null };
  });
}
