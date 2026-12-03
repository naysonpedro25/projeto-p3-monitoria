/**
 * Base das Server Actions: confere a sessão e o perfil, roda a regra de negócio na unidade de
 * trabalho e devolve o resultado com os dados novos já recortados para o perfil.
 */
import { ZodError } from "zod";
import { DB_VAZIO, type EstadoCliente, type RespostaAcao } from "@/actions/tipos";
import type { Db, PerfilAcesso, Sessao } from "@/domain/types";
import { ServiceError, exigir, type Resultado } from "@/services/monitoria";
import { perfisDoUsuario, usuarioPorId } from "@/services/selectors";
import { recortarPorPerfil } from "./escopo";
import { carregarDb } from "./repositorio";
import { apagarSessao, obterSessao } from "./sessao";
import { executarRegra } from "./unidade-de-trabalho";

const MSG_SESSAO = "Sua sessão expirou. Entre novamente.";

/** A conta ainda existe, está ativa e ainda tem o perfil da sessão (ex.: monitor que perdeu o vínculo). */
export function sessaoValida(db: Db, sessao: Sessao): boolean {
  const usuario = usuarioPorId(db, sessao.usuarioId);
  return (
    usuario !== undefined &&
    usuario.ativo &&
    perfisDoUsuario(db, usuario.id).includes(sessao.perfil)
  );
}

/** Estado para o navegador. Sessão que deixou de valer é apagada. */
export async function estadoDoCliente(sessao: Sessao | null): Promise<EstadoCliente> {
  if (!sessao) return { sessao: null, db: DB_VAZIO };
  const db = await carregarDb();
  if (!sessaoValida(db, sessao)) {
    await apagarSessao();
    return { sessao: null, db: DB_VAZIO };
  }
  return { sessao, db: recortarPorPerfil(db, sessao) };
}

/** Converte qualquer erro em resposta para a tela, sem vazar detalhes internos. */
export function respostaDeErro(erro: unknown): { ok: false; erro: string } {
  if (erro instanceof ServiceError) return { ok: false, erro: erro.message };
  if (erro instanceof ZodError) return { ok: false, erro: "Dados inválidos. Confira os campos." };
  console.error(erro);
  return { ok: false, erro: "Não foi possível concluir agora. Tente de novo." };
}

/**
 * Executa uma regra de negócio em nome do usuário logado. `perfis` são os perfis que podem
 * chamar a ação; o id de quem age sempre vem da sessão, nunca do navegador.
 */
export async function rodarAcao<T>(
  perfis: PerfilAcesso[],
  regra: (db: Db, sessao: Sessao) => Resultado<T>,
): Promise<RespostaAcao<T>> {
  try {
    const sessao = await obterSessao();
    if (!sessao) return { ok: false, erro: MSG_SESSAO };
    exigir(perfis.includes(sessao.perfil), "Seu perfil não pode fazer esta ação.");
    const valor = await executarRegra((db) => {
      exigir(sessaoValida(db, sessao), MSG_SESSAO);
      return regra(db, sessao);
    });
    return { ok: true, valor, estado: await estadoDoCliente(sessao) };
  } catch (erro) {
    return respostaDeErro(erro);
  }
}
