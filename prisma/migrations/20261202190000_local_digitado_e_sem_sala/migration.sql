-- O local da aula passa a ser digitado pelo monitor; o catálogo de salas sai do banco.
-- A reserva continua sendo feita no sistema do instituto.

ALTER TABLE "aula_coletiva" ADD COLUMN "local" TEXT;

-- Aulas existentes guardam o nome da sala que tinham.
UPDATE "aula_coletiva" a
SET "local" = s."nome" || ' — ' || s."bloco"
FROM "sala" s
WHERE s."id" = a."sala_id";

UPDATE "aula_coletiva" SET "local" = 'A definir' WHERE "local" IS NULL;

ALTER TABLE "aula_coletiva" ALTER COLUMN "local" SET NOT NULL;

ALTER TABLE "aula_coletiva" DROP CONSTRAINT "aula_coletiva_sala_id_fkey";
ALTER TABLE "aula_coletiva" DROP COLUMN "sala_id";

DROP TABLE "sala";
