import { CONTA_ADMIN } from "@/domain/constantes";
import type { Db } from "@/domain/types";

/**
 * Dados iniciais do banco: só a conta de administrador e as disciplinas.
 * Alunos se cadastram pela tela, o administrador dá a monitoria, e dúvidas, tópicos, respostas
 * e aulas nascem do uso. Assim a demonstração mostra o fluxo inteiro a partir do zero.
 */
export function criarDadosIniciais(): Db {
  return {
    usuarios: [
      {
        id: 1,
        nome: "Administração do IC",
        email: CONTA_ADMIN,
        curso: null,
        ativo: true,
        admin: true,
      },
    ],
    disciplinas: [
      { id: 1, codigo: "IC101", nome: "Algoritmos", ativa: true },
      { id: 2, codigo: "IC102", nome: "Estrutura de Dados", ativa: true },
      { id: 3, codigo: "IC103", nome: "Banco de Dados", ativa: true },
    ],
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
}
