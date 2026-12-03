-- Senha com hash bcrypt (login com senha).
-- Contas que já existiam recebem um hash vazio, que nunca confere com nenhuma senha:
-- precisam de senha nova (o seed de desenvolvimento define uma para todas).
ALTER TABLE "usuario" ADD COLUMN "senha_hash" TEXT NOT NULL DEFAULT '';
ALTER TABLE "usuario" ALTER COLUMN "senha_hash" DROP DEFAULT;
