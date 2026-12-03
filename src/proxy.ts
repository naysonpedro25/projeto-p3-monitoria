/**
 * Proxy do Next (antigo middleware): barra as áreas logadas antes de renderizar.
 * Sem sessão válida → /login. Sessão de outro perfil → a área do perfil dela.
 * É só a primeira barreira: toda Server Action confere a sessão de novo, com o banco.
 */
import { NextResponse, type NextRequest } from "next/server";
import type { PerfilAcesso } from "@/domain/types";
import { COOKIE_SESSAO, lerSessao } from "@/server/token";

const AREA_DO_PERFIL: Record<PerfilAcesso, string> = {
  aluno: "/aluno",
  monitor: "/monitor",
  admin: "/admin",
};

export async function proxy(request: NextRequest) {
  const sessao = await lerSessao(request.cookies.get(COOKIE_SESSAO)?.value);
  if (!sessao) {
    return NextResponse.redirect(new URL("/login", request.url));
  }
  const area = AREA_DO_PERFIL[sessao.perfil];
  const caminho = request.nextUrl.pathname;
  if (caminho !== area && !caminho.startsWith(`${area}/`)) {
    return NextResponse.redirect(new URL(area, request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/aluno/:path*", "/monitor/:path*", "/admin/:path*"],
};
