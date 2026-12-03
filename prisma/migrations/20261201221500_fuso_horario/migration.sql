-- Instantes (colunas timestamp sem fuso) passam a ser gravados no horário de Maceió (UTC-3),
-- para o Prisma Studio mostrar a mesma hora do relógio. A aplicação converte na entrada e na
-- saída do banco (src/server/conversao.ts).

-- Fuso padrão do banco: novas conexões (inclusive o Prisma Studio) usam o horário de Maceió,
-- então now() e os valores padrão de uma linha inserida à mão também ficam na hora local.
DO $$
BEGIN
  EXECUTE format('ALTER DATABASE %I SET timezone TO %L', current_database(), 'America/Maceio');
END
$$;

-- Converte os valores que já estavam gravados em UTC para o horário de Maceió.
UPDATE "duvida" SET
  "criada_em" = ("criada_em" AT TIME ZONE 'UTC') AT TIME ZONE 'America/Maceio',
  "atualizada_em" = ("atualizada_em" AT TIME ZONE 'UTC') AT TIME ZONE 'America/Maceio';
UPDATE "atribuicao_duvida" SET "atribuida_em" = ("atribuida_em" AT TIME ZONE 'UTC') AT TIME ZONE 'America/Maceio';
UPDATE "resposta" SET "respondida_em" = ("respondida_em" AT TIME ZONE 'UTC') AT TIME ZONE 'America/Maceio';
UPDATE "acervo_item" SET "publicado_em" = ("publicado_em" AT TIME ZONE 'UTC') AT TIME ZONE 'America/Maceio';
UPDATE "aula_coletiva" SET "criada_em" = ("criada_em" AT TIME ZONE 'UTC') AT TIME ZONE 'America/Maceio';
UPDATE "presenca" SET "confirmada_em" = ("confirmada_em" AT TIME ZONE 'UTC') AT TIME ZONE 'America/Maceio';
UPDATE "convite_aula" SET "enviado_em" = ("enviado_em" AT TIME ZONE 'UTC') AT TIME ZONE 'America/Maceio';
