/** Telas navegáveis de cada perfil e as rotas correspondentes. */
export type StudentView = "inicio" | "acervo" | "nova" | "duvidas" | "aulas";
export type MonitorView = "inicio" | "fila" | "aulas";
export type AdminView = "usuarios" | "monitores";

export const studentPaths: Record<StudentView, string> = {
  inicio: "/aluno",
  acervo: "/aluno/acervo",
  nova: "/aluno/nova-duvida",
  duvidas: "/aluno/duvidas",
  aulas: "/aluno/aulas",
};

export const monitorPaths: Record<MonitorView, string> = {
  inicio: "/monitor",
  fila: "/monitor/fila",
  aulas: "/monitor/aulas",
};

export const adminPaths: Record<AdminView, string> = {
  usuarios: "/admin",
  monitores: "/admin/monitores",
};
