"use server";

import { createHash } from "node:crypto";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { z } from "zod";
import type { PerfilAcesso } from "@/domain/types";
import { prisma } from "@/server/db";
import { estadoDoCliente, respostaDeErro, sessaoValida } from "@/server/acao";
import { carregarDb } from "@/server/repositorio";
import { apagarSessao, gravarSessao, obterSessao, opcoesCookie } from "@/server/sessao";
import { COOKIE_CADASTRO, assinar, verificar } from "@/server/token";
import { travarEscrita } from "@/server/unidade-de-trabalho";
import { ServiceError, autenticar, exigir } from "@/services/monitoria";
import {
  MAX_TENTATIVAS_CODIGO,
  concluirCadastro as validarCadastro,
  iniciarVerificacao,
} from "@/services/usuarios";
import type { EstadoCliente, RespostaAcao } from "./tipos";

const perfil = z.enum(["aluno", "monitor", "admin"]);
const TAMANHO_MINIMO_SENHA = 8;
const hashDoCodigo = (codigo: string) => createHash("sha256").update(codigo).digest("hex");

/** Sessão e dados do perfil logado. A tela chama ao abrir e depois de recarregar a página. */
export async function obterEstado(): Promise<EstadoCliente> {
  return estadoDoCliente(await obterSessao());
}

export async function entrar(
  email: string,
  senha: string,
  perfilEscolhido: PerfilAcesso,
): Promise<RespostaAcao<null>> {
  try {
    const dados = z
      .object({ email: z.string().max(200), senha: z.string().max(200), perfil })
      .parse({ email, senha, perfil: perfilEscolhido });
    const limpo = dados.email.trim().toLowerCase();
    const conta = await prisma.usuario.findUnique({
      where: { email: limpo },
      select: { id: true, senhaHash: true },
    });
    // Mesma mensagem para e-mail inexistente e senha errada: não revela quem tem conta.
    const senhaConfere = conta ? await bcrypt.compare(dados.senha, conta.senhaHash) : false;
    exigir(conta !== null && senhaConfere, "E-mail ou senha incorretos.");

    // Conta ativa e perfil permitido: mesmas regras (e mensagens) do protótipo.
    const usuario = autenticar(await carregarDb(), limpo, dados.perfil);
    const sessao = { usuarioId: usuario.id, perfil: dados.perfil };
    await gravarSessao(sessao);
    return { ok: true, valor: null, estado: await estadoDoCliente(sessao) };
  } catch (erro) {
    return respostaDeErro(erro);
  }
}

export async function sair(): Promise<RespostaAcao<null>> {
  await apagarSessao();
  return { ok: true, valor: null, estado: await estadoDoCliente(null) };
}

/** Troca entre aluno e monitor sem novo login, se a conta tiver os dois perfis. */
export async function trocarPerfil(novo: PerfilAcesso): Promise<RespostaAcao<null>> {
  try {
    const alvo = perfil.parse(novo);
    const sessao = await obterSessao();
    exigir(sessao !== null, "Sua sessão expirou. Entre novamente.");
    if (!sessao) throw new ServiceError("Sua sessão expirou.");
    const nova = { usuarioId: sessao.usuarioId, perfil: alvo };
    exigir(sessaoValida(await carregarDb(), nova), "Sua conta não tem esse perfil.");
    await gravarSessao(nova);
    return { ok: true, valor: null, estado: await estadoDoCliente(nova) };
  } catch (erro) {
    return respostaDeErro(erro);
  }
}

/* ------------------------------ cadastro ------------------------------ */

interface PendenciaCadastro {
  nome: string;
  email: string;
  curso: string;
  codigoHash: string;
  expiraEm: number;
  tentativas: number;
}

async function gravarPendencia(p: PendenciaCadastro): Promise<void> {
  const restanteS = Math.max(1, Math.ceil((p.expiraEm - Date.now()) / 1000));
  const jar = await cookies();
  jar.set(COOKIE_CADASTRO, await assinar({ ...p }, restanteS), await opcoesCookie(restanteS));
}

async function lerPendencia(): Promise<PendenciaCadastro | null> {
  const jar = await cookies();
  const dados = await verificar(jar.get(COOKIE_CADASTRO)?.value);
  const ok =
    dados &&
    typeof dados["email"] === "string" &&
    typeof dados["codigoHash"] === "string" &&
    typeof dados["expiraEm"] === "number" &&
    typeof dados["tentativas"] === "number";
  return ok ? (dados as unknown as PendenciaCadastro) : null;
}

/**
 * Primeira etapa: valida nome, e-mail institucional e curso e gera o código de 6 dígitos.
 * Só o hash do código fica no cookie. Sem servidor de e-mail, o código volta para a tela
 * (modo de demonstração, avisado ao usuário).
 */
export async function iniciarCadastro(dados: {
  nome: string;
  email: string;
  curso: string;
}): Promise<RespostaAcao<{ email: string; codigo: string }>> {
  try {
    const entrada = z
      .object({ nome: z.string().max(120), email: z.string().max(200), curso: z.string().max(120) })
      .parse(dados);
    const verificacao = iniciarVerificacao(await carregarDb(), entrada);
    await gravarPendencia({
      ...verificacao.dados,
      codigoHash: hashDoCodigo(verificacao.codigo),
      expiraEm: verificacao.expiraEm,
      tentativas: 0,
    });
    return { ok: true, valor: { email: verificacao.dados.email, codigo: verificacao.codigo } };
  } catch (erro) {
    return respostaDeErro(erro);
  }
}

/** Segunda etapa: confere o código, cria a conta de aluno com a senha e já entra. */
export async function concluirCadastro(dados: {
  codigo: string;
  senha: string;
}): Promise<RespostaAcao<null>> {
  try {
    const entrada = z
      .object({ codigo: z.string().max(10), senha: z.string().max(200) })
      .parse(dados);
    const pendencia = await lerPendencia();
    exigir(pendencia !== null, "O código expirou. Peça um novo código.");
    if (!pendencia) throw new ServiceError("O código expirou.");
    exigir(pendencia.tentativas < MAX_TENTATIVAS_CODIGO, "Muitas tentativas. Peça um novo código.");
    if (hashDoCodigo(entrada.codigo.trim()) !== pendencia.codigoHash) {
      const tentativas = pendencia.tentativas + 1;
      await gravarPendencia({ ...pendencia, tentativas });
      const restantes = MAX_TENTATIVAS_CODIGO - tentativas;
      throw new ServiceError(
        restantes > 0
          ? `Código incorreto. Restam ${restantes} tentativa(s).`
          : "Muitas tentativas. Peça um novo código.",
      );
    }
    exigir(
      entrada.senha.length >= TAMANHO_MINIMO_SENHA,
      `A senha precisa ter pelo menos ${TAMANHO_MINIMO_SENHA} caracteres.`,
    );
    const senhaHash = await bcrypt.hash(entrada.senha, 10);

    const usuario = await prisma.$transaction(async (tx) => {
      await travarEscrita(tx);
      // Valida de novo dentro da trava (o e-mail pode ter sido usado nesse meio-tempo).
      const { valor } = validarCadastro(await carregarDb(tx), {
        dados: { nome: pendencia.nome, email: pendencia.email, curso: pendencia.curso },
        codigo: "",
        expiraEm: pendencia.expiraEm,
        tentativas: pendencia.tentativas,
      });
      return tx.usuario.create({
        data: {
          nome: valor.nome,
          email: valor.email,
          senhaHash,
          aluno: { create: { curso: valor.curso } },
        },
        select: { id: true },
      });
    });

    const jar = await cookies();
    jar.delete(COOKIE_CADASTRO);
    const sessao = { usuarioId: usuario.id, perfil: "aluno" as const };
    await gravarSessao(sessao);
    return { ok: true, valor: null, estado: await estadoDoCliente(sessao) };
  } catch (erro) {
    return respostaDeErro(erro);
  }
}
