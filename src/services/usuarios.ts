/**
 * Cadastro e administração de usuários (inclusive quem é monitor de quê).
 * Toda ação administrativa confere, aqui na camada de serviço, se quem executa é um administrador ativo
 * (a interface esconde o painel, mas a regra de verdade fica nestas funções, como ficará no back-end).
 */
import { CURSOS, PERIODO_ATUAL } from "@/domain/constantes";
import { dataIso, emailInstitucional } from "@/domain/format";
import type { CargoUsuario, Db, Id, Usuario } from "@/domain/types";
import {
  MSG_EMAIL_INSTITUCIONAL,
  ServiceError,
  cancelarAula,
  exigir,
  proximoId,
  type Resultado,
} from "./monitoria";
import { disciplinaPorId, ehAdmin, escolherMonitorDestino, usuarioPorId } from "./selectors";

/* ------------------------------ cadastro com verificação de e-mail ------------------------------ */

export const VALIDADE_CODIGO_MIN = 10;
export const MAX_TENTATIVAS_CODIGO = 5;

export interface DadosCadastro {
  nome: string;
  email: string;
  curso: string;
}

/** Código enviado ao e-mail institucional. No front-end mockado ele fica em memória; no back-end, só o servidor o conhece. */
export interface VerificacaoEmail {
  dados: DadosCadastro;
  codigo: string;
  expiraEm: number;
  tentativas: number;
}

const normalizarDados = (d: DadosCadastro): DadosCadastro => ({
  nome: d.nome.trim().replace(/\s+/g, " "),
  email: d.email.trim().toLowerCase(),
  curso: d.curso.trim(),
});

/** Valida os dados e gera o código de 6 dígitos. Só e-mails @ufal.br (ou subdomínios) passam. */
export function iniciarVerificacao(
  db: Db,
  dados: DadosCadastro,
  agora: Date = new Date(),
  sorteio: () => number = Math.random,
): VerificacaoEmail {
  const limpos = normalizarDados(dados);
  exigir(limpos.nome.length >= 3, "Informe seu nome completo.");
  exigir(emailInstitucional(limpos.email), MSG_EMAIL_INSTITUCIONAL);
  exigir(
    (CURSOS as readonly string[]).includes(limpos.curso),
    `Escolha um curso do IC: ${CURSOS.join(" ou ")}.`,
  );
  exigir(
    !db.usuarios.some((u) => u.email.toLowerCase() === limpos.email),
    "Este e-mail já possui cadastro. Use a opção de entrar.",
  );
  const codigo = String(Math.floor(sorteio() * 1_000_000)).padStart(6, "0");
  return {
    dados: limpos,
    codigo,
    expiraEm: agora.getTime() + VALIDADE_CODIGO_MIN * 60_000,
    tentativas: 0,
  };
}

export type ResultadoCodigo =
  { ok: true } | { ok: false; erro: string; verificacao: VerificacaoEmail; bloqueado: boolean };

export function conferirCodigo(
  v: VerificacaoEmail,
  digitado: string,
  agora: Date = new Date(),
): ResultadoCodigo {
  if (v.tentativas >= MAX_TENTATIVAS_CODIGO) {
    return {
      ok: false,
      erro: "Muitas tentativas. Peça um novo código.",
      verificacao: v,
      bloqueado: true,
    };
  }
  if (agora.getTime() > v.expiraEm) {
    return {
      ok: false,
      erro: "O código expirou. Peça um novo código.",
      verificacao: v,
      bloqueado: true,
    };
  }
  if (digitado.trim() === v.codigo) return { ok: true };
  const novo = { ...v, tentativas: v.tentativas + 1 };
  const restantes = MAX_TENTATIVAS_CODIGO - novo.tentativas;
  return {
    ok: false,
    verificacao: novo,
    bloqueado: restantes <= 0,
    erro:
      restantes > 0
        ? `Código incorreto. Restam ${restantes} tentativa(s).`
        : "Muitas tentativas. Peça um novo código.",
  };
}

/** Cria a conta (sempre como aluno, ativa e sem acesso de administrador) depois que o código foi conferido. */
export function concluirCadastro(db: Db, verificacao: VerificacaoEmail): Resultado<Usuario> {
  const { dados } = verificacao;
  exigir(emailInstitucional(dados.email), MSG_EMAIL_INSTITUCIONAL);
  exigir(
    !db.usuarios.some((u) => u.email.toLowerCase() === dados.email),
    "Este e-mail já possui cadastro.",
  );
  const usuario: Usuario = {
    id: proximoId(db.usuarios),
    nome: dados.nome,
    email: dados.email,
    curso: dados.curso || null,
    ativo: true,
    admin: false,
  };
  return { db: { ...db, usuarios: [...db.usuarios, usuario] }, valor: usuario };
}

/* ------------------------------ ações de administrador ------------------------------ */

export function exigirAdmin(db: Db, atorId: Id): void {
  exigir(ehAdmin(db, atorId), "Apenas administradores podem executar esta ação.");
}

const disciplinasAtivasDoMonitor = (db: Db, usuarioId: Id): Set<Id> =>
  new Set(
    db.monitoresDisciplina
      .filter((v) => v.monitorId === usuarioId && v.ativo)
      .map((v) => v.disciplinaId),
  );

/**
 * O administrador dá o papel de monitor a um aluno já cadastrado, informando o e-mail dele.
 * A conta continua a mesma: com o mesmo e-mail a pessoa entra como aluno ou como monitor.
 * Se ela já for monitora, as disciplinas novas se somam às que já tem.
 */
export function adicionarMonitor(
  db: Db,
  adminId: Id,
  email: string,
  disciplinaIds: Id[],
  agora: Date = new Date(),
): Resultado<{ usuario: Usuario; novas: number }> {
  exigirAdmin(db, adminId);
  const limpo = email.trim().toLowerCase();
  exigir(limpo.length > 0, "Informe o e-mail do aluno.");
  const alvo = db.usuarios.find((u) => u.email.toLowerCase() === limpo);
  exigir(
    alvo !== undefined,
    "Nenhuma conta com este e-mail. A pessoa precisa se cadastrar como aluno primeiro.",
  );
  if (!alvo) throw new ServiceError("Usuário não encontrado.");
  exigir(!alvo.admin, "Este e-mail é de um administrador. Só contas de aluno podem ser monitoras.");
  exigir(alvo.ativo, "Esta conta está desativada. Reative-a antes de torná-la monitora.");
  exigir(disciplinaIds.length > 0, "Escolha ao menos uma disciplina.");
  exigir(
    disciplinaIds.every((id) => disciplinaPorId(db, id)?.ativa === true),
    "Há disciplina inválida ou inativa na seleção.",
  );
  const atuais = disciplinasAtivasDoMonitor(db, alvo.id);
  const novas = [...new Set(disciplinaIds)].filter((id) => !atuais.has(id));
  exigir(novas.length > 0, `${alvo.nome} já é monitor(a) dessas disciplinas.`);
  return {
    db: aplicarCargo(db, alvo.id, "monitor", [...atuais, ...novas], adminId, agora),
    valor: { usuario: alvo, novas: novas.length },
  };
}

/**
 * Tira o monitor de uma disciplina (ou de todas, sem `disciplinaId`). Sem nenhuma disciplina, a conta
 * volta a ser só de aluno. Os chamados abertos dele são repassados e as aulas futuras, canceladas.
 */
export function removerMonitoria(
  db: Db,
  adminId: Id,
  usuarioId: Id,
  disciplinaId: Id | null = null,
  agora: Date = new Date(),
): Resultado<Usuario> {
  exigirAdmin(db, adminId);
  const alvo = usuarioPorId(db, usuarioId);
  if (!alvo) throw new ServiceError("Usuário não encontrado.");
  const atuais = disciplinasAtivasDoMonitor(db, alvo.id);
  exigir(atuais.size > 0, `${alvo.nome} não é monitor(a).`);
  if (disciplinaId !== null) {
    exigir(atuais.has(disciplinaId), `${alvo.nome} não é monitor(a) desta disciplina.`);
  }
  const restantes = disciplinaId === null ? [] : [...atuais].filter((id) => id !== disciplinaId);
  return {
    db: aplicarCargo(
      db,
      alvo.id,
      restantes.length > 0 ? "monitor" : "aluno",
      restantes,
      adminId,
      agora,
    ),
    valor: alvo,
  };
}

/** Desativa ou reativa a conta. Desativar um monitor libera os chamados e cancela as aulas futuras dele. */
export function definirUsuarioAtivo(
  db: Db,
  adminId: Id,
  usuarioId: Id,
  ativo: boolean,
  agora: Date = new Date(),
): Resultado<Usuario> {
  exigirAdmin(db, adminId);
  const alvo = usuarioPorId(db, usuarioId);
  if (!alvo) throw new ServiceError("Usuário não encontrado.");
  exigir(alvo.id !== adminId, "Você não pode desativar a sua própria conta.");
  exigir(alvo.ativo !== ativo, ativo ? "A conta já está ativa." : "A conta já está desativada.");
  let novo: Db = {
    ...db,
    usuarios: db.usuarios.map((u) => (u.id === alvo.id ? { ...u, ativo } : u)),
  };
  if (!ativo) novo = aplicarCargo(novo, alvo.id, "aluno", [], adminId, agora);
  return { db: novo, valor: { ...alvo, ativo } };
}

// Contas de administrador não são criadas nem promovidas pela tela (administrador não é aluno):
// use o script `pnpm admin:criar` (prisma/criar-admin.ts).

/* ------------------------------ efeitos da troca de cargo ------------------------------ */

/**
 * Deixa os vínculos do usuário exatamente nas disciplinas pedidas (cargo aluno = nenhuma).
 * Quem sai de uma disciplina tem os chamados abertos repassados ao monitor de menor carga
 * (ou devolvidos à fila geral, se não houver outro) e as aulas futuras canceladas.
 */
function aplicarCargo(
  db: Db,
  usuarioId: Id,
  cargo: CargoUsuario,
  disciplinaIds: Id[],
  porId: Id,
  agora: Date,
): Db {
  const alvo = new Set<Id>(cargo === "monitor" ? disciplinaIds : []);
  const eramAtivas = new Set(
    db.monitoresDisciplina
      .filter((v) => v.monitorId === usuarioId && v.ativo)
      .map((v) => v.disciplinaId),
  );
  const perdidas = [...eramAtivas].filter((id) => !alvo.has(id));

  let vinculos = db.monitoresDisciplina.map((v) =>
    v.monitorId === usuarioId && !alvo.has(v.disciplinaId) ? { ...v, ativo: false } : v,
  );
  let proximo = proximoId(vinculos);
  for (const disciplinaId of alvo) {
    const existente = vinculos.find(
      (v) =>
        v.monitorId === usuarioId && v.disciplinaId === disciplinaId && v.periodo === PERIODO_ATUAL,
    );
    if (existente) {
      vinculos = vinculos.map((v) => (v.id === existente.id ? { ...v, ativo: true } : v));
    } else {
      vinculos = [
        ...vinculos,
        { id: proximo++, monitorId: usuarioId, disciplinaId, periodo: PERIODO_ATUAL, ativo: true },
      ];
    }
  }
  let novo: Db = { ...db, monitoresDisciplina: vinculos };
  if (perdidas.length === 0) return novo;

  // 1) chamados em aberto das disciplinas que ele deixou
  const instante = agora.toISOString();
  const abertos = novo.duvidas.filter(
    (d) =>
      d.monitorId === usuarioId && d.status !== "respondida" && perdidas.includes(d.disciplinaId),
  );
  for (const duvida of abertos) {
    const destino = escolherMonitorDestino(novo, duvida.disciplinaId, [usuarioId, duvida.alunoId]);
    const atualizada = {
      ...duvida,
      monitorId: destino?.id ?? null,
      status: "pendente" as const,
      atualizadaEm: instante,
    };
    novo = {
      ...novo,
      duvidas: novo.duvidas.map((d) => (d.id === duvida.id ? atualizada : d)),
      atribuicoes: destino
        ? [
            ...novo.atribuicoes,
            {
              id: proximoId(novo.atribuicoes),
              duvidaId: duvida.id,
              monitorId: destino.id,
              atribuidoPorId: porId,
              tipo: "reatribuicao" as const,
              atribuidaEm: instante,
            },
          ]
        : novo.atribuicoes,
    };
  }
  // 2) aulas futuras ainda abertas ou confirmadas
  const hoje = dataIso(agora);
  const aulas = novo.aulas.filter(
    (a) =>
      a.monitorId === usuarioId &&
      perdidas.includes(a.disciplinaId) &&
      a.data >= hoje &&
      (a.status === "aberta" || a.status === "confirmada"),
  );
  for (const aula of aulas) novo = cancelarAula(novo, aula.id, usuarioId);
  return novo;
}
