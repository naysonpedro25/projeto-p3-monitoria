# Modelo relacional — Monitora IC

Implementado em [`prisma/schema.prisma`](../prisma/schema.prisma). A reserva de salas é feita no
sistema do instituto: não há catálogo de salas, o monitor digita o local da aula. A mudança de
cargo é feita direto pelo administrador, então não tem tabela própria.

```mermaid
erDiagram
    usuario {
        int id PK
        varchar nome
        varchar email UK
        text senha_hash
        boolean admin
        boolean ativo
    }

    aluno {
        int usuario_id PK,FK
        varchar curso
    }

    monitor {
        int aluno_id PK,FK
    }

    disciplina {
        int id PK
        varchar nome
        varchar codigo UK
        boolean ativa
    }

    topico {
        int id PK
        int disciplina_id FK
        varchar nome
    }

    monitor_disciplina {
        int id PK
        int monitor_id FK
        int disciplina_id FK
        varchar periodo
        boolean ativo
    }

    duvida {
        int id PK
        int aluno_id FK
        int monitor_id FK
        int topico_id FK
        varchar titulo
        text descricao
        enum status
        timestamp criada_em
        timestamp atualizada_em
    }

    atribuicao_duvida {
        int id PK
        int duvida_id FK
        int monitor_id FK
        int atribuido_por_id FK
        enum tipo
        timestamp atribuida_em
    }

    resposta {
        int id PK
        int duvida_id FK,UK
        int monitor_id FK
        text texto
        text codigo
        boolean publicar_no_acervo
        timestamp respondida_em
    }

    acervo_item {
        int id PK
        int topico_id FK
        int resposta_id FK,UK
        varchar titulo
        text conteudo
        text codigo
        varchar periodo
        timestamp publicado_em
    }

    aula_coletiva {
        int id PK
        int monitor_id FK
        int topico_id FK
        varchar local
        varchar tema
        text descricao
        date data
        time hora_inicio
        time hora_fim
        int minimo_confirmados
        enum status
        timestamp criada_em
    }

    presenca {
        int aula_id PK,FK
        int aluno_id PK,FK
        timestamp confirmada_em
    }

    convite_aula {
        int aula_id PK,FK
        int aluno_id PK,FK
        timestamp enviado_em
    }

    usuario ||--o| aluno : "é"
    aluno ||--o| monitor : "também é"

    disciplina ||--o{ topico : "tem"
    monitor ||--o{ monitor_disciplina : "monitora"
    disciplina ||--o{ monitor_disciplina : "tem monitores"

    aluno ||--o{ duvida : "abre"
    monitor |o--o{ duvida : "atende"
    topico ||--o{ duvida : "assunto"
    duvida ||--o{ atribuicao_duvida : "histórico"
    monitor ||--o{ atribuicao_duvida : "recebe"
    usuario |o--o{ atribuicao_duvida : "reatribui"
    duvida ||--o| resposta : "recebe"
    monitor ||--o{ resposta : "escreve"

    resposta |o--o| acervo_item : "publicada como"
    topico ||--o{ acervo_item : "assunto"

    monitor ||--o{ aula_coletiva : "organiza"
    topico ||--o{ aula_coletiva : "assunto"
    aula_coletiva ||--o{ presenca : "tem"
    aluno ||--o{ presenca : "confirma"
    aula_coletiva ||--o{ convite_aula : "envia"
    aluno ||--o{ convite_aula : "recebe"
```

## Entidades

| Tabela               | O que guarda                                                                                                                      |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `usuario`            | Todas as contas. `admin` marca quem acessa o painel de administração; `senha_hash` guarda só o hash bcrypt da senha.              |
| `aluno`              | Usuários que são alunos, com o curso. A chave é o próprio id do usuário.                                                          |
| `monitor`            | Alunos que também são (ou já foram) monitores. A chave é o id do aluno, então todo monitor continua sendo aluno.                  |
| `disciplina`         | Disciplinas com monitoria. Só as ativas aparecem nos formulários e filtros.                                                       |
| `topico`             | Assuntos de cada disciplina, criados por quem digita um nome novo (aluno na dúvida, monitor na aula). A disciplina vem do tópico. |
| `monitor_disciplina` | Em quais disciplinas cada monitor atua. O administrador cria e desativa esses vínculos. Quem tem vínculo ativo é monitor agora.   |
| `duvida`             | Pergunta de um aluno. Sem monitor, fica na fila geral.                                                                            |
| `atribuicao_duvida`  | Histórico de quem recebeu cada dúvida. O painel do monitor mostra as novas atribuições das últimas 24 horas.                      |
| `resposta`           | Resposta do monitor (no máximo uma por dúvida), com bloco de código opcional.                                                     |
| `acervo_item`        | Respostas públicas para consulta. Podem vir de uma resposta ou de semestres anteriores.                                           |
| `aula_coletiva`      | Encontro em grupo criado por um monitor, com local digitado e mínimo de confirmações.                                             |
| `presenca`           | Alunos que confirmaram presença numa aula.                                                                                        |
| `convite_aula`       | Alunos convidados para uma aula por terem dúvidas no mesmo tópico.                                                                |

## Restrições

Além das chaves, a migração inicial cria restrições `CHECK`:

- `duvida`: o monitor responsável nunca é o próprio aluno (`monitor_id <> aluno_id`).
- `aula_coletiva`: `hora_fim > hora_inicio` e `minimo_confirmados > 0`.
- `usuario`: e-mail sempre em minúsculas.

**Horários:** as colunas `timestamp` (`criada_em`, `respondida_em`, `publicado_em`...) guardam o horário de Maceió (UTC−3), e o banco usa `timezone = America/Maceio`. Assim o Prisma Studio mostra a mesma hora do relógio. A aplicação converte para instantes UTC ao ler (`src/server/conversao.ts`).

**Monitor também é aluno:** a tabela `monitor` aponta para `aluno`, não direto para `usuario`. Um
monitor pode, portanto, abrir dúvidas e confirmar presença em aulas de outras disciplinas, como
qualquer aluno. O administrador é um usuário com `admin = true` e não precisa ser aluno.
