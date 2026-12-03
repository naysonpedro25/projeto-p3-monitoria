# Plano de implementação do backend — Monitora IC

Atualizado em 27/11/2026. Prazo: apresentação da AB2 em 03/12 a 04/12.

**O que já existe:** Postgres no Docker, schema Prisma com as 14 tabelas, restrições `CHECK`, seed com
os dados de demonstração e `carregarDb()`, que lê o banco no mesmo formato que as telas usam.

**O que falta:** login de verdade, sessão, gravar no banco cada ação das telas e proteger os dados por
perfil.

## Decisões de arquitetura

**1. Server Actions em vez de API REST.** As telas chamam funções `"use server"` direto, com tipos do
TypeScript dos dois lados. Rotas em `src/app/api` só para o que precisar de URL (hoje, `/api/health`).

**2. Reaproveitar as regras de negócio que já existem.** Toda ação das telas passa por
`executar(regra)` no store, e as regras em `src/services` são funções puras sobre os dados. No servidor,
cada ação faz:

1. trava as escritas (`pg_advisory_xact_lock`) e abre uma transação;
2. carrega os dados com `carregarDb()`;
3. roda a mesma regra de `src/services` (as validações e mensagens de erro continuam iguais);
4. compara o antes e o depois e grava só as linhas que mudaram.

Assim as cerca de 15 ações das telas não precisam ser reescritas em Prisma. A trava evita que duas
ações ao mesmo tempo gerem o mesmo id. Carregar tudo a cada ação é aceitável com o volume de uma
monitoria; se ficar lento, as ações mais usadas podem virar consultas diretas depois.

**3. O store continua igual para as telas.** `executar` passa a chamar a Server Action e, quando ela
termina, recarrega os dados do servidor. As telas só passam a esperar (`await`) a resposta.

**4. Cada perfil recebe só os dados que pode ver.** O carregamento enviado ao navegador é filtrado pela
sessão: o aluno não recebe o e-mail dos outros alunos, o monitor vê só a fila das disciplinas dele, e só
o administrador recebe a lista completa de usuários.

**5. Sessão em cookie `httpOnly` assinado.** O cookie guarda o id do usuário e o perfil ativo, assinado
com `SESSION_SECRET` (biblioteca `jose`). Um `middleware` bloqueia `/aluno`, `/monitor` e `/admin` sem
sessão ou com o perfil errado. Toda Server Action confere a sessão de novo no servidor.

**6. Entradas validadas com `zod`** (já instalado) no começo de cada Server Action.

**7. Login com senha.** A senha é definida no cadastro (que continua confirmando o e-mail por código)
e guardada só como hash `bcrypt` na coluna `senha_hash` de `usuario`. O hash nunca sai do servidor:
`carregarDb()` não o lê, e o login consulta o banco direto. As contas de demonstração do seed ganham
uma senha conhecida, escrita no README.

**8. Administradores criados por script.** Administrador não é aluno, então a tela não cria nem
promove administradores. O script `pnpm admin:criar <email> "<Nome>"` cria a conta (sem linha em
`aluno`) com senha gerada ou definida por `ADMIN_SENHA`.

## Tarefas

Divisão igual à do cronograma: cada um fica com o módulo do começo ao fim.

### Fase 0 · 27/11 · contratos (os dois, 1 hora)

- [x] Combinar o formato da sessão (`{ usuarioId, perfil }`), o retorno das Server Actions
      (`{ ok: true, valor } | { ok: false, erro }`) e os nomes das ações por módulo.

### Fase 1 · 27/11 a 30/11 · base

- [x] **Nayson · Unidade de trabalho** em `src/server/unidade-de-trabalho.ts`: trava, carrega, roda a
      regra e grava as diferenças, convertendo os tipos do domínio de volta para as tabelas (o inverso
      de `carregarDb()`). Teste: carregar e gravar sem mudar nada não pode gerar nenhuma escrita.
- [x] **Nayson · Carregamento por perfil**: Server Action `obterEstado()` com o filtro da decisão 4.
      No store, `executar` vira assíncrono e recarrega os dados depois de cada ação; estado de
      carregamento nas telas.
- [x] **Vitor · Login e cadastro**: migração com `senha_hash` em `usuario` e senha das contas de
      demonstração no seed; campo de senha no login e no cadastro; cadastro com confirmação por código
      (o código fica num cookie assinado, não no navegador); login comparando o hash com `bcrypt`.
- [x] **Vitor · Sessão**: cookie assinado, `obterSessao()`, sair, trocar entre aluno e monitor, e o
      `proxy` (src/proxy.ts, o antigo middleware no Next 16) que protege as rotas.

### Fase 2 · 30/11 a 01/12 · ações por módulo

- [x] **Nayson · Dúvidas**: nova dúvida (com atribuição ao monitor de menor carga), abrir atendimento,
      reatribuir, responder e publicar no acervo.
- [x] **Nayson · Acervo**: a busca continua no navegador sobre os dados carregados; conferir que itens
      novos publicados aparecem depois de recarregar.
- [x] **Vitor · Aulas coletivas**: criar, cancelar, confirmar e tirar presença, com os convites
      automáticos.
- [x] **Vitor · Administração**: adicionar e remover monitoria pelo e-mail, ativar e desativar contas,
      e a decisão sobre administradores (decisão 8).

### Fase 3 · 02/12 · fechamento (os dois)

- [ ] Testes cruzados: cada um percorre os fluxos do módulo do outro, com duas sessões abertas ao mesmo
      tempo (um aluno e um monitor) para ver uma ação aparecer para o outro.
- [ ] Conferir as permissões no servidor: chamar uma ação de administrador com sessão de aluno tem que
      dar erro.
- [x] Tirar `criarDadosIniciais()` do store: os dados de demonstração passam a existir só no seed do
      banco.
- [x] Atualizar o README e o `docs/modelo-relacional.md` com o que mudou.
- [x] Teste automático de todas as regras que gravam no banco (`pnpm db:testar`, 13 casos).
- [x] Build de produção (`pnpm build`) passando, com o Next atualizado para 16.4.6 (correções de
      segurança).

### 03/12 a 04/12 · apresentação

- [ ] `pnpm db:reset` antes de apresentar, para começar com os dados de demonstração limpos.
- [ ] Ensaiar o roteiro: aluno abre dúvida, monitor responde e publica, aluno vê no acervo, administrador
      dá a monitoria a um aluno pelo e-mail.

## Riscos

- **Prazo curto:** são 4 dias úteis. Se a Fase 2 atrasar, a ordem de corte é: escopo por perfil
  refinado, depois troca entre aluno e monitor sem novo login. Login, dúvidas e aulas gravando no banco
  são o mínimo para a apresentação.
- **Ids gerados pelas regras:** as regras atuais calculam o próximo id na memória. Com a trava de
  escrita isso funciona, mas as sequências do Postgres ficam para trás; a unidade de trabalho precisa
  ajustá-las (`setval`) depois de cada inserção, como o seed já faz.
