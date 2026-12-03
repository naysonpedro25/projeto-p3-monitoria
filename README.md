# Monitora IC

Central acadêmica para dúvidas e atendimentos de monitoria do Instituto de Computação. Next.js (App Router) com Server Actions; banco PostgreSQL com Prisma.

## Como rodar

### O que instalar antes

- [Node.js](https://nodejs.org) 20 ou mais novo.
- [pnpm](https://pnpm.io): `npm install -g pnpm`.
- [Docker Desktop](https://www.docker.com/products/docker-desktop), aberto enquanto o projeto roda.

### Primeira vez

1. Baixe o código e entre na pasta:

   ```sh
   git clone https://github.com/naysonpedro25/projeto-p3-monitoria.git
   cd projeto-p3-monitoria
   ```

2. Crie o arquivo `.env` a partir do exemplo (no PowerShell: `copy .env.example .env`):

   ```sh
   cp .env.example .env
   ```

   Troque o `SESSION_SECRET` por um valor aleatório. Para gerar um:

   ```sh
   node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
   ```

3. Instale as dependências (também gera o Prisma Client):

   ```sh
   pnpm install
   ```

4. Suba o banco, crie as tabelas e carregue os dados iniciais (administrador e disciplinas):

   ```sh
   pnpm db:up
   pnpm db:migrate
   pnpm db:seed
   ```

5. Inicie a aplicação:

   ```sh
   pnpm dev
   ```

6. Abra `http://localhost:3000`. Entre como administrador (`admin@ufal.br`, senha `monitora123`) ou crie uma conta de aluno em **Criar conta**.

### Nas próximas vezes

Com o Docker Desktop aberto:

```sh
pnpm db:up
pnpm dev
```

### Ver os dados no banco

```sh
pnpm db:studio
```

Abre o Prisma Studio em `http://localhost:5555`. Depois de uma ação na aplicação, clique em atualizar (↻) para ver o registro novo.

### Se algo der errado

- **Erro de conexão com o banco:** o Docker Desktop está fechado ou o banco não subiu. Abra o Docker e rode `pnpm db:up`. Para conferir: `http://localhost:3000/api/health`.
- **Porta 5432 em uso:** já existe outro PostgreSQL rodando na máquina. Pare esse serviço ou mude a porta no `docker-compose.yml` e no `DATABASE_URL` do `.env`.
- **Porta 3000 em uso:** feche o outro `pnpm dev` que estiver aberto.
- **Quer começar do zero:** `pnpm db:seed` apaga tudo e deixa só o administrador e as disciplinas.

## Scripts

- `pnpm dev` inicia o servidor de desenvolvimento.
- `pnpm build` cria a versão de produção.
- `pnpm start` serve a versão de produção.
- `pnpm lint` executa o ESLint.
- `pnpm db:up` / `pnpm db:down` sobem e param o Postgres do `docker-compose.yml`.
- `pnpm db:migrate` aplica as migrações (e cria uma nova se o schema mudou).
- `pnpm db:seed` apaga todos os dados e deixa só o administrador e as disciplinas.
- `pnpm db:reset` recria o banco do zero, com migrações e seed.
- `pnpm db:studio` abre o Prisma Studio para ver e editar as tabelas.
- `pnpm admin:criar <email> "<Nome>"` cria uma conta de administrador (veja abaixo).

## Banco inicial

A seed cria só a conta de administrador `admin@ufal.br` (senha `monitora123`) e as disciplinas. Não há alunos, monitores, tópicos, dúvidas nem aulas: alunos se cadastram pela tela, o administrador dá a monitoria pelo e-mail, e os tópicos são criados por quem digita um nome novo ao abrir uma dúvida ou criar uma aula.

Qualquer e-mail `@ufal.br` (ou subdomínio, como `@ic.ufal.br`) pode criar conta de aluno. Sem servidor de e-mail, o código de verificação aparece na tela (modo de demonstração).

## Administradores

Administrador não é aluno, então a tela não cria nem promove administradores. Para criar um:

```sh
pnpm admin:criar coordenacao@ic.ufal.br "Coordenação do IC"
```

O script mostra uma senha gerada uma única vez. Para escolher a senha, defina `ADMIN_SENHA` (mínimo de 8 caracteres) antes de rodar. Quem é monitor é decidido pelo administrador na tela `/admin/monitores`.

## Como o backend funciona

- **Sessão:** cookie `httpOnly` assinado (`src/server/token.ts`, `src/server/sessao.ts`), válido por 8 horas. O `src/proxy.ts` barra `/aluno`, `/monitor` e `/admin` sem sessão ou com o perfil errado.
- **Senha:** hash `bcrypt` na coluna `senha_hash`, que nunca sai do servidor.
- **Server Actions** (`src/actions`): as telas chamam funções do servidor. Cada ação confere a sessão e o perfil, valida a entrada com `zod` e devolve os dados novos.
- **Unidade de trabalho** (`src/server/unidade-de-trabalho.ts`): trava as escritas, carrega o banco, roda a mesma regra de negócio de `src/services` e grava só o que mudou. As regras não foram reescritas para o banco.
- **Dados por perfil** (`src/server/escopo.ts`): o navegador recebe só o que o perfil pode ver. O aluno vê as próprias dúvidas; o monitor, as das disciplinas dele; ninguém além do administrador recebe o e-mail de outra pessoa.

## Banco de dados

- `prisma/schema.prisma` — as tabelas do [modelo relacional](docs/modelo-relacional.md).
- `prisma/migrations` — SQL de cada versão do banco, incluindo as restrições `CHECK` que o Prisma não expressa (o monitor nunca é o próprio aluno da dúvida, horário da aula válido, e-mail em minúsculas).
- `prisma/seed.ts` — grava no banco os dados de demonstração de `src/data/seed.ts`.
- `src/server/repositorio.ts` — `carregarDb()`: lê o banco e devolve os dados no formato `Db` que as telas usam.

## Rotas

- `/login` — entrar (aluno, monitor ou administrador) ou criar conta com verificação de e-mail.
- `/aluno` — visão geral do aluno.
- `/aluno/acervo` — busca de respostas anteriores (disciplina, tópico e período).
- `/aluno/nova-duvida` — envio de uma dúvida, com sugestões do acervo e atribuição automática.
- `/aluno/duvidas` — acompanhamento das dúvidas e respostas recebidas.
- `/aluno/aulas` — aulas coletivas: convites, presença e local.
- `/monitor` — visão geral do monitor (carga, novas atribuições, tópico frequente).
- `/monitor/fila` — fila "Atribuídas a mim" e "Fila geral", resposta e reatribuição.
- `/monitor/aulas` — criação e cancelamento de aulas coletivas.
- `/admin` — usuários: busca, filtros e ativar/desativar contas.
- `/admin/monitores` — dar a monitoria a um aluno pelo e-mail (a mesma conta passa a entrar também como monitor) e tirar disciplinas de quem já é monitor.

## Estrutura

- `src/domain` — tipos (uma interface por tabela) e utilitários de data/texto.
- `src/data/seed.ts` — dados de demonstração (usados pelo seed do banco).
- `src/services` — regras de negócio (`monitoria.ts`, `usuarios.ts`) e consultas (`selectors.ts`), sem acesso ao banco.
- `src/actions` — Server Actions chamadas pelas telas.
- `src/server` — código que só roda no servidor (banco, sessão, unidade de trabalho).
- `src/store/monitoria-store.tsx` — estado do navegador, sessão e avisos (`useMonitoria`, `useSessaoAtiva`).
- `src/features` — telas por perfil (`student`, `monitor`, `admin`).
- `src/app/api` — rotas de API.
