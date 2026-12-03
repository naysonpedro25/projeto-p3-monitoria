import { NextResponse } from "next/server";
import { carregarDb } from "@/server/repositorio";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Verifica a conexão com o Postgres e conta os registros, já no formato do front-end. */
export async function GET() {
  try {
    const db = await carregarDb();
    return NextResponse.json({
      ok: true,
      banco: "postgres",
      contagens: {
        usuarios: db.usuarios.length,
        monitores: new Set(db.monitoresDisciplina.filter((v) => v.ativo).map((v) => v.monitorId))
          .size,
        disciplinas: db.disciplinas.length,
        duvidas: db.duvidas.length,
        respostas: db.respostas.length,
        acervo: db.acervo.length,
        aulas: db.aulas.length,
      },
    });
  } catch (erro) {
    console.error(erro);
    return NextResponse.json(
      { ok: false, erro: "Não foi possível acessar o banco de dados." },
      { status: 503 },
    );
  }
}
