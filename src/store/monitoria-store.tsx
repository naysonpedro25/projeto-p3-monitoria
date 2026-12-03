"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  concluirCadastro,
  entrar as entrarAcao,
  obterEstado,
  sair as sairAcao,
  trocarPerfil as trocarPerfilAcao,
} from "@/actions/sessao";
import { DB_VAZIO, type EstadoCliente, type RespostaAcao } from "@/actions/tipos";
import type { Db, PerfilAcesso, Sessao, Usuario } from "@/domain/types";
import { eMonitor, usuarioPorId } from "@/services/selectors";

export interface AvisoTela {
  id: number;
  mensagem: string;
  tipo: "sucesso" | "erro";
}

interface MonitoriaContexto {
  /** Dados do perfil logado, recortados pelo servidor. */
  db: Db;
  sessao: Sessao | null;
  usuario: Usuario | null;
  aviso: AvisoTela | null;
  /** true até o servidor responder com a sessão e os dados (ao abrir ou recarregar a página). */
  carregando: boolean;
  /** true enquanto uma ação está sendo gravada. */
  ocupado: boolean;
  /** Devolve a mensagem de erro, ou null se o login funcionou. */
  entrar: (email: string, senha: string, perfil: PerfilAcesso) => Promise<string | null>;
  /** Confere o código do cadastro, cria a conta com a senha e entra como aluno. */
  cadastrar: (codigo: string, senha: string) => Promise<string | null>;
  sair: () => Promise<void>;
  /** Troca entre aluno e monitor sem novo login (só se a conta tiver os dois perfis). */
  trocarPerfil: (perfil: Exclude<PerfilAcesso, "admin">) => Promise<boolean>;
  notificar: (mensagem: string, tipo?: AvisoTela["tipo"]) => void;
  /**
   * Chama uma Server Action. Se der certo, aplica os dados novos e mostra `sucesso`;
   * se uma regra for violada, mostra o erro e devolve undefined.
   */
  executar: <T>(
    acao: () => Promise<RespostaAcao<T>>,
    sucesso?: string | ((valor: T) => string),
  ) => Promise<T | undefined>;
}

const Contexto = createContext<MonitoriaContexto | null>(null);

export function MonitoriaProvider({ children }: { children: ReactNode }) {
  const [db, setDb] = useState<Db>(DB_VAZIO);
  const [sessao, setSessao] = useState<Sessao | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState<AvisoTela | null>(null);
  const contador = useRef(0);
  /** Sobe a cada estado aplicado; uma atualização automática antiga não sobrescreve um mais novo. */
  const versao = useRef(0);

  const aplicar = useCallback((estado: EstadoCliente | undefined) => {
    if (!estado) return;
    versao.current += 1;
    setDb(estado.db);
    setSessao(estado.sessao);
  }, []);

  useEffect(() => {
    let ativo = true;
    obterEstado()
      .then((estado) => {
        if (ativo) aplicar(estado);
      })
      .finally(() => {
        if (ativo) setCarregando(false);
      });
    return () => {
      ativo = false;
    };
  }, [aplicar]);

  // Mantém a tela em dia com o banco: ao voltar para a janela (ex.: depois de editar no Prisma
  // Studio ou de agir em outra sessão) e a cada 15 segundos enquanto ela está visível.
  useEffect(() => {
    let emAndamento = false;
    const atualizar = () => {
      if (emAndamento || document.visibilityState !== "visible") return;
      emAndamento = true;
      const versaoNoInicio = versao.current;
      obterEstado()
        .then((estado) => {
          if (versao.current === versaoNoInicio) aplicar(estado);
        })
        .catch(() => {
          // Sem conexão momentânea: tenta de novo no próximo ciclo, sem incomodar a tela.
        })
        .finally(() => {
          emAndamento = false;
        });
    };
    const intervalo = window.setInterval(atualizar, 15_000);
    window.addEventListener("focus", atualizar);
    document.addEventListener("visibilitychange", atualizar);
    return () => {
      window.clearInterval(intervalo);
      window.removeEventListener("focus", atualizar);
      document.removeEventListener("visibilitychange", atualizar);
    };
  }, [aplicar]);

  const notificar = useCallback((mensagem: string, tipo: AvisoTela["tipo"] = "sucesso") => {
    contador.current += 1;
    const id = contador.current;
    setAviso({ id, mensagem, tipo });
    window.setTimeout(() => setAviso((atual) => (atual?.id === id ? null : atual)), 3200);
  }, []);

  const executar = useCallback<MonitoriaContexto["executar"]>(
    async (acao, sucesso) => {
      setOcupado(true);
      try {
        const resposta = await acao();
        if (!resposta.ok) {
          notificar(resposta.erro, "erro");
          return undefined;
        }
        aplicar(resposta.estado);
        if (sucesso) {
          notificar(typeof sucesso === "function" ? sucesso(resposta.valor) : sucesso);
        }
        return resposta.valor;
      } catch (erro) {
        console.error(erro);
        notificar("Sem conexão com o servidor. Tente de novo.", "erro");
        return undefined;
      } finally {
        setOcupado(false);
      }
    },
    [aplicar, notificar],
  );

  const entrar = useCallback<MonitoriaContexto["entrar"]>(
    async (email, senha, perfil) => {
      const resposta = await entrarAcao(email, senha, perfil);
      if (!resposta.ok) return resposta.erro;
      aplicar(resposta.estado);
      return null;
    },
    [aplicar],
  );

  const cadastrar = useCallback<MonitoriaContexto["cadastrar"]>(
    async (codigo, senha) => {
      const resposta = await concluirCadastro({ codigo, senha });
      if (!resposta.ok) return resposta.erro;
      aplicar(resposta.estado);
      notificar("Conta criada! Bem-vindo(a) ao Monitora IC.");
      return null;
    },
    [aplicar, notificar],
  );

  const sair = useCallback(async () => {
    const resposta = await sairAcao();
    if (resposta.ok) aplicar(resposta.estado);
  }, [aplicar]);

  const trocarPerfil = useCallback<MonitoriaContexto["trocarPerfil"]>(
    async (perfil) => {
      const resposta = await trocarPerfilAcao(perfil);
      if (!resposta.ok) {
        notificar(resposta.erro, "erro");
        return false;
      }
      aplicar(resposta.estado);
      return true;
    },
    [aplicar, notificar],
  );

  // O servidor já confere a sessão a cada ação; aqui ela é conferida de novo com os dados
  // recebidos, para a tela reagir na hora (ex.: monitor que perdeu o vínculo volta ao login).
  const candidato = sessao ? (usuarioPorId(db, sessao.usuarioId) ?? null) : null;
  const sessaoValida =
    sessao !== null &&
    candidato !== null &&
    candidato.ativo &&
    ((sessao.perfil === "aluno" && !candidato.admin) ||
      (sessao.perfil === "monitor" && eMonitor(db, candidato.id)) ||
      (sessao.perfil === "admin" && candidato.admin));
  const sessaoEfetiva = sessaoValida ? sessao : null;
  const usuario = sessaoValida ? candidato : null;

  const valor = useMemo<MonitoriaContexto>(
    () => ({
      db,
      sessao: sessaoEfetiva,
      usuario,
      aviso,
      carregando,
      ocupado,
      entrar,
      cadastrar,
      sair,
      trocarPerfil,
      notificar,
      executar,
    }),
    [
      db,
      sessaoEfetiva,
      usuario,
      aviso,
      carregando,
      ocupado,
      entrar,
      cadastrar,
      sair,
      trocarPerfil,
      notificar,
      executar,
    ],
  );
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function useMonitoria(): MonitoriaContexto {
  const contexto = useContext(Contexto);
  if (!contexto) throw new Error("useMonitoria deve ser usado dentro de <MonitoriaProvider>.");
  return contexto;
}

/** Atalho para telas que só existem com sessão ativa. */
export function useSessaoAtiva(): MonitoriaContexto & { usuario: Usuario } {
  const contexto = useMonitoria();
  if (!contexto.usuario) throw new Error("Sessão não iniciada.");
  return { ...contexto, usuario: contexto.usuario };
}
