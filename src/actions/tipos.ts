/** Contrato entre as Server Actions (src/actions) e o navegador. */
import type { Db, Sessao } from "@/domain/types";

/** O que o navegador recebe: a sessão e os dados já recortados para o perfil dela. */
export interface EstadoCliente {
  sessao: Sessao | null;
  db: Db;
}

/** Toda Server Action devolve isto. `estado` vem quando os dados ou a sessão mudaram. */
export type RespostaAcao<T> =
  { ok: true; valor: T; estado?: EstadoCliente } | { ok: false; erro: string };

export const DB_VAZIO: Db = {
  usuarios: [],
  disciplinas: [],
  topicos: [],
  monitoresDisciplina: [],
  duvidas: [],
  atribuicoes: [],
  respostas: [],
  acervo: [],
  sugestoes: [],
  aulas: [],
  presencas: [],
  convites: [],
};
