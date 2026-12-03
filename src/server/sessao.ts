/** Cookie de sessão: criar, ler e apagar. Só roda no servidor (usa `next/headers`). */
import { cookies, headers } from "next/headers";
import type { Sessao } from "@/domain/types";
import { COOKIE_SESSAO, DURACAO_SESSAO_S, assinar, lerSessao } from "./token";

/**
 * O cookie só exige HTTPS (`secure`) quando o acesso chegou por HTTPS. Em produção atrás de HTTPS
 * ele fica protegido; rodando localmente por http (inclusive pelo IP da rede, numa apresentação),
 * o navegador continua aceitando o cookie e o login funciona.
 */
async function acessoPorHttps(): Promise<boolean> {
  const h = await headers();
  const protocolo = h.get("x-forwarded-proto")?.split(",")[0]?.trim();
  if (protocolo) return protocolo === "https";
  return (h.get("origin") ?? "").startsWith("https://");
}

async function opcoesCookie(maxAge: number) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: await acessoPorHttps(),
    path: "/",
    maxAge,
  };
}

export async function obterSessao(): Promise<Sessao | null> {
  const jar = await cookies();
  return lerSessao(jar.get(COOKIE_SESSAO)?.value);
}

export async function gravarSessao(sessao: Sessao): Promise<void> {
  const token = await assinar({ ...sessao }, DURACAO_SESSAO_S);
  const jar = await cookies();
  jar.set(COOKIE_SESSAO, token, await opcoesCookie(DURACAO_SESSAO_S));
}

export async function apagarSessao(): Promise<void> {
  const jar = await cookies();
  jar.delete(COOKIE_SESSAO);
}

export { opcoesCookie };
