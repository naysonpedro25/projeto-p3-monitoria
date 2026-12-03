/**
 * Conversões entre o formato do domínio e as colunas do Postgres.
 *
 * - Datas ("AAAA-MM-DD") e horas ("HH:MM") das aulas: colunas `date` e `time`, sem fuso.
 * - Instantes (criada_em, respondida_em...): colunas `timestamp` sem fuso, gravadas no horário de
 *   Maceió. Assim o Prisma Studio mostra a mesma hora do relógio (ele sempre exibe com "Z", mas o
 *   número é o horário local). O domínio continua usando instantes ISO reais (UTC); a conversão
 *   acontece só aqui, na entrada e na saída do banco.
 */

export const FUSO_DO_BANCO = "America/Maceio";

export const dataParaBanco = (data: string): Date => new Date(`${data}T00:00:00.000Z`);

export const horaParaBanco = (hora: string): Date => new Date(`1970-01-01T${hora}:00.000Z`);

export const dataDoBanco = (valor: Date): string => valor.toISOString().slice(0, 10);

export const horaDoBanco = (valor: Date): string => valor.toISOString().slice(11, 16);

const partesNoFuso = new Intl.DateTimeFormat("en-US", {
  timeZone: FUSO_DO_BANCO,
  hourCycle: "h23",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
});

/** Diferença, em ms, entre o horário de Maceió e o UTC num instante (ex.: -3 h = -10.800.000). */
function deslocamentoMs(instante: Date): number {
  const partes = partesNoFuso.formatToParts(instante);
  const valor = (tipo: Intl.DateTimeFormatPartTypes) =>
    Number(partes.find((parte) => parte.type === tipo)?.value ?? 0);
  const comoUtc = Date.UTC(
    valor("year"),
    valor("month") - 1,
    valor("day"),
    valor("hour"),
    valor("minute"),
    valor("second"),
  );
  return comoUtc - Math.floor(instante.getTime() / 1000) * 1000;
}

/** Instante ISO do domínio → valor para uma coluna `timestamp` (horário de Maceió). */
export function instanteParaBanco(iso: string): Date {
  const instante = new Date(iso);
  return new Date(instante.getTime() + deslocamentoMs(instante));
}

/** Valor de uma coluna `timestamp` (horário de Maceió) → instante ISO do domínio. */
export function instanteDoBanco(valor: Date): string {
  return new Date(valor.getTime() - deslocamentoMs(valor)).toISOString();
}
