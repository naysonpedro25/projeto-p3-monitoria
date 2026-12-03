/**
 * Assinatura e leitura dos tokens dos cookies (sessão e cadastro), com jose (HS256).
 * Não depende de `next/headers`, então também roda no proxy (src/proxy.ts).
 */
import { SignJWT, jwtVerify, type JWTPayload } from "jose";
import type { PerfilAcesso, Sessao } from "@/domain/types";

export const COOKIE_SESSAO = "monitora_sessao";
export const COOKIE_CADASTRO = "monitora_cadastro";
export const DURACAO_SESSAO_S = 60 * 60 * 8; // 8 horas

const PERFIS: PerfilAcesso[] = ["aluno", "monitor", "admin"];

function chave(): Uint8Array {
  const segredo = process.env["SESSION_SECRET"];
  if (!segredo || segredo.length < 32) {
    throw new Error(
      "SESSION_SECRET ausente ou curto demais (mínimo de 32 caracteres). Veja .env.example.",
    );
  }
  return new TextEncoder().encode(segredo);
}

export async function assinar(dados: JWTPayload, validadeS: number): Promise<string> {
  return new SignJWT(dados)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${validadeS}s`)
    .sign(chave());
}

/** Devolve o conteúdo do token, ou null se a assinatura não confere ou se ele expirou. */
export async function verificar(token: string | undefined): Promise<JWTPayload | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, chave(), { algorithms: ["HS256"] });
    return payload;
  } catch {
    return null;
  }
}

export async function lerSessao(token: string | undefined): Promise<Sessao | null> {
  const dados = await verificar(token);
  const usuarioId = dados?.["usuarioId"];
  const perfil = dados?.["perfil"];
  if (typeof usuarioId !== "number" || !PERFIS.includes(perfil as PerfilAcesso)) return null;
  return { usuarioId, perfil: perfil as PerfilAcesso };
}
