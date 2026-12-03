/**
 * Recorta os dados que vão para o navegador conforme a sessão. As regras de negócio rodam no
 * servidor com os dados completos; o navegador recebe só o que as telas daquele perfil mostram.
 *
 * - administrador: tudo (gerencia contas e monitores);
 * - monitor: dúvidas das disciplinas em que atua, convites das próprias aulas;
 * - aluno: as próprias dúvidas, os próprios convites.
 * Fora do administrador, ninguém recebe o e-mail de outra pessoa, e as presenças dos outros alunos
 * chegam só como contagem (sem dizer quem são).
 */
import type { Db, Sessao } from "@/domain/types";
import { vinculosAtivos } from "@/services/selectors";

/** Id que substitui o aluno nas presenças de outras pessoas: conta para o total, não identifica. */
const ANONIMO = 0;

export function recortarPorPerfil(db: Db, sessao: Sessao): Db {
  if (sessao.perfil === "admin") return db;
  const eu = sessao.usuarioId;

  const disciplinasDoMonitor = new Set(
    sessao.perfil === "monitor" ? vinculosAtivos(db, eu).map((v) => v.disciplinaId) : [],
  );
  const duvidas = db.duvidas.filter((d) =>
    sessao.perfil === "monitor"
      ? disciplinasDoMonitor.has(d.disciplinaId) || d.monitorId === eu
      : d.alunoId === eu,
  );
  const idsDuvidas = new Set(duvidas.map((d) => d.id));
  const minhasAulas = new Set(db.aulas.filter((a) => a.monitorId === eu).map((a) => a.id));

  return {
    ...db,
    usuarios: db.usuarios.map((u) => (u.id === eu ? u : { ...u, email: "" })),
    duvidas,
    atribuicoes: db.atribuicoes.filter((a) => idsDuvidas.has(a.duvidaId)),
    respostas: db.respostas.filter((r) => idsDuvidas.has(r.duvidaId)),
    sugestoes: [],
    presencas: db.presencas.map((p) => (p.alunoId === eu ? p : { ...p, alunoId: ANONIMO })),
    convites: db.convites.filter((c) => c.alunoId === eu || minhasAulas.has(c.aulaId)),
  };
}
