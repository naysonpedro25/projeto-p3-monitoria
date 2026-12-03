# Monitora IC — instruções para agentes

- Next.js (App Router) com TypeScript e Tailwind. Banco PostgreSQL local no Docker (`docker-compose.yml`), acessado pelo Prisma 7.
- O modelo de dados está em `prisma/schema.prisma` e documentado em `docs/modelo-relacional.md`. Ao mudar um, atualize o outro e crie a migração com `pnpm db:migrate --name <nome>`.
- Restrições que o Prisma não expressa (`CHECK`) ficam no SQL das migrações em `prisma/migrations`. Não edite uma migração já aplicada: crie uma nova.
- O Prisma Client é gerado em `src/generated/prisma` (fora do git). Rode `pnpm exec prisma generate` depois de mudar o schema.
- Código que acessa o banco fica em `src/server` e só pode ser importado no servidor (rotas em `src/app/api`, `src/actions`, `src/proxy.ts`, scripts). Nunca importe `src/server` em componentes `"use client"`.
- As telas só falam com o servidor pelas Server Actions de `src/actions` (arquivos `"use server"`, que só exportam funções assíncronas; tipos e constantes compartilhados ficam em `src/actions/tipos.ts`). Toda ação usa `rodarAcao` (`src/server/acao.ts`): confere sessão e perfil, valida a entrada com `zod` e pega o id de quem age da sessão, nunca de um argumento.
- As regras de negócio ficam em `src/services`: funções puras sobre o tipo `Db`, sem acesso ao banco. A unidade de trabalho (`src/server/unidade-de-trabalho.ts`) as executa e grava as diferenças. Uma regra nova que altere uma tabela ainda não suportada lá precisa de um trecho novo em `gravarDiferencas`.
- Os tipos de domínio em `src/domain/types.ts` são o contrato entre telas, serviços e banco; `src/server/repositorio.ts` converte as linhas do banco para esses tipos e `src/server/escopo.ts` recorta o que cada perfil recebe.
- Instantes (colunas `timestamp`) são gravados no horário de Maceió, para o Prisma Studio mostrar a hora do relógio. O domínio usa instantes ISO em UTC; converta sempre com `instanteParaBanco` / `instanteDoBanco` (`src/server/conversao.ts`). O banco tem `timezone = America/Maceio` (migração `fuso_horario`).
- Senhas: só o hash `bcrypt` em `usuario.senha_hash`, que nunca entra em `carregarDb()` nem vai para o navegador. Administrador não é aluno (não tem linha em `aluno`).
- A reserva de salas é feita no sistema do instituto, não nesta aplicação. Não há catálogo de salas: o monitor digita o local da aula (`aula_coletiva.local`).
- A seed (`src/data/seed.ts`) cria só o administrador e as disciplinas. Tópicos são criados por quem digita um nome novo (aluno na dúvida, monitor na aula); `garantirTopico` reaproveita o existente ignorando maiúsculas e acentos.
- Quem é monitor é decidido pelo administrador, pelo e-mail do aluno. Não existe fluxo de pedido de cargo. Administradores são criados só pelo script `pnpm admin:criar` (`prisma/criar-admin.ts`), nunca pela tela.
- Constantes compartilhadas (período, cursos, conta de administrador da seed) ficam em `src/domain/constantes.ts`; `src/data/seed.ts` é usado só pelo seed do banco.
- Use pnpm (o `pnpm-lock.yaml` é o arquivo de lock). Scripts do banco: `pnpm db:up`, `pnpm db:migrate`, `pnpm db:seed`, `pnpm db:studio`.
- Textos da interface e da documentação em português do Brasil.
