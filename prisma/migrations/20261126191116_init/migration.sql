-- CreateEnum
CREATE TYPE "status_duvida" AS ENUM ('pendente', 'em_atendimento', 'respondida');

-- CreateEnum
CREATE TYPE "status_aula" AS ENUM ('aberta', 'confirmada', 'realizada', 'cancelada');

-- CreateEnum
CREATE TYPE "tipo_atribuicao" AS ENUM ('automatica', 'reatribuicao');

-- CreateTable
CREATE TABLE "usuario" (
    "id" SERIAL NOT NULL,
    "nome" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "admin" BOOLEAN NOT NULL DEFAULT false,
    "ativo" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "usuario_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "aluno" (
    "usuario_id" INTEGER NOT NULL,
    "curso" TEXT,

    CONSTRAINT "aluno_pkey" PRIMARY KEY ("usuario_id")
);

-- CreateTable
CREATE TABLE "monitor" (
    "aluno_id" INTEGER NOT NULL,

    CONSTRAINT "monitor_pkey" PRIMARY KEY ("aluno_id")
);

-- CreateTable
CREATE TABLE "disciplina" (
    "id" SERIAL NOT NULL,
    "codigo" TEXT,
    "nome" TEXT NOT NULL,
    "ativa" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "disciplina_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "topico" (
    "id" SERIAL NOT NULL,
    "disciplina_id" INTEGER NOT NULL,
    "nome" TEXT NOT NULL,

    CONSTRAINT "topico_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "monitor_disciplina" (
    "id" SERIAL NOT NULL,
    "monitor_id" INTEGER NOT NULL,
    "disciplina_id" INTEGER NOT NULL,
    "periodo" TEXT NOT NULL,
    "ativo" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "monitor_disciplina_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "duvida" (
    "id" SERIAL NOT NULL,
    "aluno_id" INTEGER NOT NULL,
    "monitor_id" INTEGER,
    "topico_id" INTEGER NOT NULL,
    "titulo" TEXT NOT NULL,
    "descricao" TEXT NOT NULL,
    "status" "status_duvida" NOT NULL DEFAULT 'pendente',
    "criada_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizada_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "duvida_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "atribuicao_duvida" (
    "id" SERIAL NOT NULL,
    "duvida_id" INTEGER NOT NULL,
    "monitor_id" INTEGER NOT NULL,
    "atribuido_por_id" INTEGER,
    "tipo" "tipo_atribuicao" NOT NULL,
    "atribuida_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "atribuicao_duvida_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "resposta" (
    "id" SERIAL NOT NULL,
    "duvida_id" INTEGER NOT NULL,
    "monitor_id" INTEGER NOT NULL,
    "texto" TEXT NOT NULL,
    "codigo" TEXT,
    "publicar_no_acervo" BOOLEAN NOT NULL DEFAULT true,
    "respondida_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "resposta_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "acervo_item" (
    "id" SERIAL NOT NULL,
    "topico_id" INTEGER NOT NULL,
    "resposta_id" INTEGER,
    "titulo" TEXT NOT NULL,
    "conteudo" TEXT NOT NULL,
    "codigo" TEXT,
    "periodo" TEXT,
    "publicado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "acervo_item_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sala" (
    "id" SERIAL NOT NULL,
    "nome" TEXT NOT NULL,
    "bloco" TEXT NOT NULL,
    "capacidade" INTEGER NOT NULL,
    "ativa" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "sala_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "aula_coletiva" (
    "id" SERIAL NOT NULL,
    "monitor_id" INTEGER NOT NULL,
    "topico_id" INTEGER NOT NULL,
    "sala_id" INTEGER,
    "tema" TEXT NOT NULL,
    "descricao" TEXT,
    "data" DATE NOT NULL,
    "hora_inicio" TIME(0) NOT NULL,
    "hora_fim" TIME(0) NOT NULL,
    "minimo_confirmados" INTEGER NOT NULL,
    "status" "status_aula" NOT NULL DEFAULT 'aberta',
    "criada_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "aula_coletiva_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "presenca" (
    "aula_id" INTEGER NOT NULL,
    "aluno_id" INTEGER NOT NULL,
    "confirmada_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "presenca_pkey" PRIMARY KEY ("aula_id","aluno_id")
);

-- CreateTable
CREATE TABLE "convite_aula" (
    "aula_id" INTEGER NOT NULL,
    "aluno_id" INTEGER NOT NULL,
    "enviado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "convite_aula_pkey" PRIMARY KEY ("aula_id","aluno_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "usuario_email_key" ON "usuario"("email");

-- CreateIndex
CREATE UNIQUE INDEX "disciplina_codigo_key" ON "disciplina"("codigo");

-- CreateIndex
CREATE UNIQUE INDEX "topico_disciplina_id_nome_key" ON "topico"("disciplina_id", "nome");

-- CreateIndex
CREATE INDEX "monitor_disciplina_disciplina_id_ativo_idx" ON "monitor_disciplina"("disciplina_id", "ativo");

-- CreateIndex
CREATE UNIQUE INDEX "monitor_disciplina_monitor_id_disciplina_id_periodo_key" ON "monitor_disciplina"("monitor_id", "disciplina_id", "periodo");

-- CreateIndex
CREATE INDEX "duvida_aluno_id_idx" ON "duvida"("aluno_id");

-- CreateIndex
CREATE INDEX "duvida_monitor_id_status_idx" ON "duvida"("monitor_id", "status");

-- CreateIndex
CREATE INDEX "atribuicao_duvida_monitor_id_atribuida_em_idx" ON "atribuicao_duvida"("monitor_id", "atribuida_em");

-- CreateIndex
CREATE UNIQUE INDEX "resposta_duvida_id_key" ON "resposta"("duvida_id");

-- CreateIndex
CREATE UNIQUE INDEX "acervo_item_resposta_id_key" ON "acervo_item"("resposta_id");

-- CreateIndex
CREATE INDEX "acervo_item_topico_id_idx" ON "acervo_item"("topico_id");

-- CreateIndex
CREATE UNIQUE INDEX "sala_nome_bloco_key" ON "sala"("nome", "bloco");

-- CreateIndex
CREATE INDEX "aula_coletiva_monitor_id_idx" ON "aula_coletiva"("monitor_id");

-- CreateIndex
CREATE INDEX "aula_coletiva_data_status_idx" ON "aula_coletiva"("data", "status");

-- AddForeignKey
ALTER TABLE "aluno" ADD CONSTRAINT "aluno_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuario"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "monitor" ADD CONSTRAINT "monitor_aluno_id_fkey" FOREIGN KEY ("aluno_id") REFERENCES "aluno"("usuario_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "topico" ADD CONSTRAINT "topico_disciplina_id_fkey" FOREIGN KEY ("disciplina_id") REFERENCES "disciplina"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "monitor_disciplina" ADD CONSTRAINT "monitor_disciplina_monitor_id_fkey" FOREIGN KEY ("monitor_id") REFERENCES "monitor"("aluno_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "monitor_disciplina" ADD CONSTRAINT "monitor_disciplina_disciplina_id_fkey" FOREIGN KEY ("disciplina_id") REFERENCES "disciplina"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "duvida" ADD CONSTRAINT "duvida_aluno_id_fkey" FOREIGN KEY ("aluno_id") REFERENCES "aluno"("usuario_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "duvida" ADD CONSTRAINT "duvida_monitor_id_fkey" FOREIGN KEY ("monitor_id") REFERENCES "monitor"("aluno_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "duvida" ADD CONSTRAINT "duvida_topico_id_fkey" FOREIGN KEY ("topico_id") REFERENCES "topico"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "atribuicao_duvida" ADD CONSTRAINT "atribuicao_duvida_duvida_id_fkey" FOREIGN KEY ("duvida_id") REFERENCES "duvida"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "atribuicao_duvida" ADD CONSTRAINT "atribuicao_duvida_monitor_id_fkey" FOREIGN KEY ("monitor_id") REFERENCES "monitor"("aluno_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "atribuicao_duvida" ADD CONSTRAINT "atribuicao_duvida_atribuido_por_id_fkey" FOREIGN KEY ("atribuido_por_id") REFERENCES "usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "resposta" ADD CONSTRAINT "resposta_duvida_id_fkey" FOREIGN KEY ("duvida_id") REFERENCES "duvida"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "resposta" ADD CONSTRAINT "resposta_monitor_id_fkey" FOREIGN KEY ("monitor_id") REFERENCES "monitor"("aluno_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "acervo_item" ADD CONSTRAINT "acervo_item_topico_id_fkey" FOREIGN KEY ("topico_id") REFERENCES "topico"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "acervo_item" ADD CONSTRAINT "acervo_item_resposta_id_fkey" FOREIGN KEY ("resposta_id") REFERENCES "resposta"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "aula_coletiva" ADD CONSTRAINT "aula_coletiva_monitor_id_fkey" FOREIGN KEY ("monitor_id") REFERENCES "monitor"("aluno_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "aula_coletiva" ADD CONSTRAINT "aula_coletiva_topico_id_fkey" FOREIGN KEY ("topico_id") REFERENCES "topico"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "aula_coletiva" ADD CONSTRAINT "aula_coletiva_sala_id_fkey" FOREIGN KEY ("sala_id") REFERENCES "sala"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "presenca" ADD CONSTRAINT "presenca_aula_id_fkey" FOREIGN KEY ("aula_id") REFERENCES "aula_coletiva"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "presenca" ADD CONSTRAINT "presenca_aluno_id_fkey" FOREIGN KEY ("aluno_id") REFERENCES "aluno"("usuario_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "convite_aula" ADD CONSTRAINT "convite_aula_aula_id_fkey" FOREIGN KEY ("aula_id") REFERENCES "aula_coletiva"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "convite_aula" ADD CONSTRAINT "convite_aula_aluno_id_fkey" FOREIGN KEY ("aluno_id") REFERENCES "aluno"("usuario_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Restrições que o schema do Prisma não expressa.
-- O monitor responsável nunca é o próprio aluno que abriu a dúvida.
ALTER TABLE "duvida" ADD CONSTRAINT "duvida_monitor_diferente_do_aluno" CHECK ("monitor_id" IS NULL OR "monitor_id" <> "aluno_id");
-- Horário e mínimo de confirmados válidos.
ALTER TABLE "aula_coletiva" ADD CONSTRAINT "aula_coletiva_horario_valido" CHECK ("hora_fim" > "hora_inicio");
ALTER TABLE "aula_coletiva" ADD CONSTRAINT "aula_coletiva_minimo_positivo" CHECK ("minimo_confirmados" > 0);
ALTER TABLE "sala" ADD CONSTRAINT "sala_capacidade_positiva" CHECK ("capacidade" > 0);
-- E-mail sempre em minúsculas, para o login não depender de maiúsculas.
ALTER TABLE "usuario" ADD CONSTRAINT "usuario_email_minusculo" CHECK ("email" = lower("email"));
