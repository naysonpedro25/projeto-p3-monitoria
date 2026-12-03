import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowLeft,
  BookOpenText,
  ChalkboardTeacher,
  ChatsCircle,
  Database,
  GitBranch,
  Lightning,
  LockKey,
  MagnifyingGlass,
  Monitor,
  ShieldCheck,
  UsersThree,
} from "@phosphor-icons/react/dist/ssr";
import { Brand } from "@/components/shared-ui";
import { prisma } from "@/server/db";

export const metadata: Metadata = {
  title: "Sobre o projeto — Monitora IC",
  description:
    "Escopo, funcionalidades, arquitetura, o que não foi implementado, código e deploy do Monitora IC.",
};

// Lê o banco a cada acesso: os números mostram o sistema funcionando agora.
export const dynamic = "force-dynamic";

const REPOSITORIO = "https://github.com/naysonpedro25/projeto-p3-monitoria";

const SECOES = [
  { id: "escopo", titulo: "Escopo e objetivo" },
  { id: "funcionalidades", titulo: "Funcionalidades" },
  { id: "funcionamento", titulo: "Sistema em funcionamento" },
  { id: "nao-implementado", titulo: "O que não foi implementado" },
  { id: "codigo-deploy", titulo: "Código e deploy" },
];

const FUNCIONALIDADES = [
  {
    icone: ChatsCircle,
    titulo: "Dúvidas com sugestões do acervo",
    perfil: "Aluno",
    contribuicao:
      "Enquanto o aluno escreve, o sistema mostra respostas parecidas já publicadas. Muitas dúvidas se resolvem sem abrir chamado.",
  },
  {
    icone: Lightning,
    titulo: "Atribuição automática",
    perfil: "Sistema",
    contribuicao:
      "Cada dúvida vai para o monitor de menor carga da disciplina. O trabalho se distribui e nenhuma dúvida fica sem dono.",
  },
  {
    icone: Monitor,
    titulo: "Fila de atendimento",
    perfil: "Monitor",
    contribuicao:
      "O monitor responde com texto e código, reatribui a um colega e decide publicar a resposta no acervo.",
  },
  {
    icone: MagnifyingGlass,
    titulo: "Acervo pesquisável",
    perfil: "Aluno",
    contribuicao:
      "Respostas de semestres anteriores ficam disponíveis por disciplina, tópico e palavra-chave: o conhecimento não se perde.",
  },
  {
    icone: ChalkboardTeacher,
    titulo: "Aulas coletivas",
    perfil: "Monitor e aluno",
    contribuicao:
      "Quando um tópico se repete, o monitor marca uma aula; quem perguntou sobre o tema é convidado e confirma presença.",
  },
  {
    icone: UsersThree,
    titulo: "Gestão de monitores",
    perfil: "Administrador",
    contribuicao:
      "O administrador dá a monitoria a um aluno pelo e-mail e escolhe as disciplinas. A mesma conta passa a entrar como monitor.",
  },
  {
    icone: LockKey,
    titulo: "Acesso seguro por perfil",
    perfil: "Todos",
    contribuicao:
      "Cadastro só com e-mail institucional confirmado por código, senha com hash e cada perfil vendo apenas o que lhe cabe.",
  },
];

const CAMADAS = [
  {
    icone: Monitor,
    titulo: "Front-end",
    itens: [
      "Next.js 16 (App Router), React 19 e Tailwind",
      "Telas separadas por perfil: aluno, monitor e administrador",
      "Versão para celular",
    ],
  },
  {
    icone: ShieldCheck,
    titulo: "Back-end",
    itens: [
      "Server Actions do Next.js chamadas pelas telas",
      "Sessão em cookie assinado; senha com hash bcrypt",
      "Regras de negócio separadas das telas, gravadas numa transação",
    ],
  },
  {
    icone: Database,
    titulo: "Banco de dados",
    itens: [
      "PostgreSQL 17 no Docker, acessado pelo Prisma 7",
      "14 tabelas do modelo relacional, com migrações versionadas",
      "Restrições CHECK, como o monitor nunca ser o aluno da própria dúvida",
    ],
  },
];

const ROTEIRO = [
  "O aluno envia uma dúvida com um trecho de código e vê as sugestões do acervo.",
  "A dúvida chega na fila do monitor de menor carga, que responde e publica no acervo.",
  "O aluno vê a resposta e a encontra depois na busca do acervo.",
  "O monitor marca uma aula coletiva; o aluno convidado confirma presença.",
  "O administrador dá a monitoria a um aluno pelo e-mail.",
];

const NAO_IMPLEMENTADO = [
  {
    titulo: "Reserva de salas",
    motivo:
      "É feita no sistema do instituto. O monitor só digita o local da aula, e o sistema impede duas aulas no mesmo local e horário.",
  },
  {
    titulo: "Materiais de estudo",
    motivo: "Envio e download de arquivos ficaram fora desta entrega (prioridade baixa).",
  },
  { titulo: "Publicação de avisos", motivo: "Não entrou nesta versão." },
  {
    titulo: "Cadastro de disciplinas pela tela",
    motivo:
      "As disciplinas vêm da carga inicial do banco; os tópicos são criados por alunos e monitores ao digitar.",
  },
  {
    titulo: "Envio real de e-mail",
    motivo: "Sem servidor de e-mail, o código de verificação do cadastro aparece na tela.",
  },
  { titulo: "Recuperação de senha", motivo: "Ainda não existe fluxo de “esqueci minha senha”." },
  {
    titulo: "Deploy em produção",
    motivo: "O sistema roda localmente. A estratégia planejada está na seção 5.",
  },
  {
    titulo: "Testes automáticos das telas",
    motivo: "Os fluxos foram testados manualmente.",
  },
];

const DEPLOY = [
  {
    titulo: "Banco",
    texto:
      "PostgreSQL gerenciado (por exemplo, Neon ou Supabase). As tabelas são criadas pelas mesmas migrações do projeto, com prisma migrate deploy.",
  },
  {
    titulo: "Aplicação",
    texto:
      "Next.js na Vercel, ligada ao repositório: cada envio para a branch principal publica uma nova versão. Alternativa: Docker num servidor do instituto.",
  },
  {
    titulo: "Configuração",
    texto:
      "DATABASE_URL e um SESSION_SECRET novo e aleatório como variáveis de ambiente, nunca no código.",
  },
  {
    titulo: "Dados",
    texto:
      "O seed com contas de demonstração serve só para testes; em produção as contas nascem pelo cadastro.",
  },
];

async function contarRegistros() {
  try {
    const [usuarios, duvidas, respostas, acervo, aulas] = await Promise.all([
      prisma.usuario.count(),
      prisma.duvida.count(),
      prisma.resposta.count(),
      prisma.acervoItem.count(),
      prisma.aulaColetiva.count(),
    ]);
    return [
      { rotulo: "usuários", valor: usuarios },
      { rotulo: "dúvidas", valor: duvidas },
      { rotulo: "respostas", valor: respostas },
      { rotulo: "itens no acervo", valor: acervo },
      { rotulo: "aulas coletivas", valor: aulas },
    ];
  } catch {
    return null;
  }
}

function TituloSecao({ numero, id, titulo }: { numero: number; id: string; titulo: string }) {
  return (
    <h2 id={id} className="flex scroll-mt-6 items-center gap-3 font-display text-2xl font-bold">
      <span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary text-sm text-primary-foreground">
        {numero}
      </span>
      {titulo}
    </h2>
  );
}

export default async function SobrePage() {
  const contagens = await contarRegistros();

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <Brand />
          <Link
            href="/login"
            className="inline-flex h-10 items-center gap-2 rounded-md px-3 text-sm font-semibold text-primary transition-colors hover:bg-primary-soft"
          >
            <ArrowLeft aria-hidden="true" />
            Abrir o sistema
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 pb-20 pt-10 sm:px-6">
        <p className="text-sm font-semibold text-primary">Projeto da disciplina · P3</p>
        <h1 className="mt-2 font-display text-4xl font-bold tracking-[-0.03em]">
          Sobre o Monitora IC
        </h1>
        <p className="mt-3 max-w-2xl leading-relaxed text-muted-foreground">
          Central de monitoria do Instituto de Computação da UFAL. Equipe: João Vitor Marques Luz e
          Nayson Pedro.
        </p>

        <nav aria-label="Seções" className="mt-6 flex flex-wrap gap-2">
          {SECOES.map((s, i) => (
            <a
              key={s.id}
              href={`#${s.id}`}
              className="rounded-full border border-border bg-card px-3 py-1.5 text-sm font-medium transition-colors hover:border-primary/40 hover:text-primary"
            >
              {i + 1}. {s.titulo}
            </a>
          ))}
        </nav>

        <section className="mt-14">
          <TituloSecao numero={1} id="escopo" titulo="Escopo e objetivo" />
          <div className="mt-5 grid gap-4 md:grid-cols-2">
            <div className="rounded-lg border border-border bg-card p-5">
              <h3 className="font-semibold">Objetivo</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                Centralizar a monitoria do IC num só lugar: alunos tiram dúvidas com os monitores
                das disciplinas, as respostas viram um acervo pesquisável e as dúvidas que se
                repetem viram aulas coletivas.
              </p>
            </div>
            <div className="rounded-lg border border-border bg-card p-5">
              <h3 className="font-semibold">Escopo</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                Três perfis (aluno, monitor e administrador), as disciplinas do IC e os cursos de
                Ciência da Computação e Engenharia de Computação. Todo monitor também é aluno; o
                administrador é uma conta à parte, criada por script e não pela tela. A reserva de
                salas fica fora: é feita no sistema do instituto.
              </p>
            </div>
          </div>
        </section>

        <section className="mt-14">
          <TituloSecao numero={2} id="funcionalidades" titulo="Principais funcionalidades" />
          <p className="mt-3 max-w-2xl text-sm text-muted-foreground">
            Cada funcionalidade e como ela contribui para o objetivo.
          </p>
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FUNCIONALIDADES.map((f) => (
              <article key={f.titulo} className="rounded-lg border border-border bg-card p-5">
                <div className="flex items-center justify-between gap-3">
                  <span className="grid size-10 place-items-center rounded-md bg-primary-soft text-primary">
                    <f.icone className="size-5" aria-hidden="true" />
                  </span>
                  <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-semibold text-muted-foreground">
                    {f.perfil}
                  </span>
                </div>
                <h3 className="mt-4 font-semibold">{f.titulo}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                  {f.contribuicao}
                </p>
              </article>
            ))}
          </div>
        </section>

        <section className="mt-14">
          <TituloSecao numero={3} id="funcionamento" titulo="Sistema em funcionamento" />
          <div className="mt-5 grid gap-4 md:grid-cols-3">
            {CAMADAS.map((c) => (
              <div key={c.titulo} className="rounded-lg border border-border bg-card p-5">
                <div className="flex items-center gap-2">
                  <c.icone className="size-5 text-primary" aria-hidden="true" />
                  <h3 className="font-semibold">{c.titulo}</h3>
                </div>
                <ul className="mt-3 space-y-2 text-sm leading-relaxed text-muted-foreground">
                  {c.itens.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          <div className="mt-4 rounded-lg border border-border bg-card p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-semibold">Banco de dados agora</h3>
              <span
                className={
                  contagens
                    ? "inline-flex items-center gap-1.5 text-xs font-semibold text-success"
                    : "inline-flex items-center gap-1.5 text-xs font-semibold text-destructive"
                }
              >
                <span
                  aria-hidden="true"
                  className={
                    contagens
                      ? "size-2 rounded-full bg-success"
                      : "size-2 rounded-full bg-destructive"
                  }
                />
                {contagens ? "Conectado ao PostgreSQL" : "Sem conexão com o banco"}
              </span>
            </div>
            {contagens && (
              <dl className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-5">
                {contagens.map((c) => (
                  <div key={c.rotulo}>
                    <dd className="font-display text-2xl font-bold tabular-nums">{c.valor}</dd>
                    <dt className="text-xs text-muted-foreground">{c.rotulo}</dt>
                  </div>
                ))}
              </dl>
            )}
            <p className="mt-4 text-xs text-muted-foreground">
              Números lidos do banco no momento em que a página abre.
            </p>
          </div>

          <div className="mt-4 grid gap-4 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
            <div className="rounded-lg border border-border bg-card p-5">
              <h3 className="font-semibold">Roteiro da demonstração</h3>
              <ol className="mt-3 space-y-2.5 text-sm leading-relaxed">
                {ROTEIRO.map((passo, i) => (
                  <li key={passo} className="flex gap-3">
                    <span className="grid size-6 shrink-0 place-items-center rounded-full bg-primary-soft text-xs font-bold text-primary">
                      {i + 1}
                    </span>
                    <span className="text-muted-foreground">{passo}</span>
                  </li>
                ))}
              </ol>
            </div>
            <div className="rounded-lg border border-border bg-card p-5">
              <h3 className="font-semibold">Banco inicial</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                Só a conta de administrador (
                <code className="font-mono text-foreground">admin@ufal.br</code>) e as disciplinas.
                Alunos se cadastram pela tela e o administrador dá a monitoria.
              </p>
            </div>
          </div>
        </section>

        <section className="mt-14">
          <TituloSecao numero={4} id="nao-implementado" titulo="O que não foi implementado" />
          <div className="mt-5 overflow-hidden rounded-lg border border-border bg-card">
            {NAO_IMPLEMENTADO.map((item) => (
              <div
                key={item.titulo}
                className="grid gap-1 border-b border-border px-5 py-4 last:border-b-0 sm:grid-cols-[16rem_minmax(0,1fr)] sm:gap-4"
              >
                <p className="text-sm font-semibold">{item.titulo}</p>
                <p className="text-sm leading-relaxed text-muted-foreground">{item.motivo}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="mt-14">
          <TituloSecao numero={5} id="codigo-deploy" titulo="Código e estratégia de deploy" />
          <div className="mt-5 grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
            <div className="rounded-lg border border-border bg-card p-5">
              <div className="flex items-center gap-2">
                <GitBranch className="size-5 text-primary" aria-hidden="true" />
                <h3 className="font-semibold">Código-fonte</h3>
              </div>
              <a
                href={REPOSITORIO}
                target="_blank"
                rel="noreferrer"
                className="mt-3 block break-all text-sm font-semibold text-primary hover:underline"
              >
                {REPOSITORIO.replace("https://", "")}
              </a>
              <p className="mt-4 text-sm font-medium">Para rodar localmente</p>
              <pre className="mt-2 overflow-x-auto rounded-md bg-code p-4 font-mono text-xs leading-relaxed text-code-foreground">
                {`cp .env.example .env
pnpm install
pnpm db:up
pnpm db:migrate
pnpm db:seed
pnpm dev`}
              </pre>
            </div>
            <div className="rounded-lg border border-border bg-card p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <BookOpenText className="size-5 text-primary" aria-hidden="true" />
                  <h3 className="font-semibold">Estratégia de deploy</h3>
                </div>
                <span className="rounded-full bg-warning-soft px-2.5 py-0.5 text-xs font-semibold text-warning">
                  Planejada, ainda não executada
                </span>
              </div>
              <dl className="mt-4 space-y-3 text-sm">
                {DEPLOY.map((d) => (
                  <div key={d.titulo}>
                    <dt className="font-semibold">{d.titulo}</dt>
                    <dd className="mt-0.5 leading-relaxed text-muted-foreground">{d.texto}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
