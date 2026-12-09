/**
 * Regras da carta de adimplência enviada pela tela /admin/seguro.
 * Só funções puras (sem Supabase, sem imports): usadas no servidor e nos testes.
 * Leitura e gravação ficam em `lib/seguro-carta-dados.ts` e nas actions.
 */

export const BUCKET_CARTAS = "seguro-cartas";
export const MAX_CARTA_BYTES = 4 * 1024 * 1024; // a Vercel corta o corpo em 4,5 MB
/** Nenhuma carta anterior ao ano em que a página entrou no ar. */
const DATA_MINIMA = "2026-01-01";

const DATA_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ASSINATURA_PDF = [0x25, 0x50, 0x44, 0x46]; // "%PDF"
const FUSO_BRASILIA_MS = 3 * 60 * 60 * 1000; // UTC-3, sem horário de verão

export type ResultadoCarta = { ok: true } | { ok: false; error: string };

export interface CartaParaValidar {
  bytes: Uint8Array;
  tamanho: number;
  /** Data escrita na carta, AAAA-MM-DD. */
  emitidaEm: string;
  /** Hoje em Brasília, AAAA-MM-DD (ver `hojeEmBrasilia`). */
  hoje: string;
}

export function ehUuid(valor: string): boolean {
  return UUID_RE.test(valor);
}

/** Data de hoje em Brasília (AAAA-MM-DD), para não virar o dia às 21h. */
export function hojeEmBrasilia(agora: Date = new Date()): string {
  return new Date(agora.getTime() - FUSO_BRASILIA_MS).toISOString().slice(0, 10);
}

/** Confere pelos primeiros bytes, não pela extensão nem pelo tipo que o navegador diz. */
function ehPdf(bytes: Uint8Array): boolean {
  return ASSINATURA_PDF.every((byte, i) => bytes[i] === byte);
}

function ehDataReal(iso: string): boolean {
  const partes = DATA_RE.exec(iso);
  if (!partes) return false;
  const [, ano, mes, dia] = partes.map(Number);
  const data = new Date(Date.UTC(ano, mes - 1, dia));
  return data.getUTCFullYear() === ano && data.getUTCMonth() === mes - 1 && data.getUTCDate() === dia;
}

export function validarCarta({ bytes, tamanho, emitidaEm, hoje }: CartaParaValidar): ResultadoCarta {
  if (tamanho <= 0 || bytes.length === 0) {
    return { ok: false, error: "Escolha o arquivo PDF da carta." };
  }
  if (tamanho > MAX_CARTA_BYTES) {
    return { ok: false, error: "O arquivo passa de 4 MB. Envie o PDF original da seguradora." };
  }
  if (!ehPdf(bytes)) {
    return { ok: false, error: "O arquivo precisa ser um PDF." };
  }
  if (!ehDataReal(emitidaEm)) {
    return { ok: false, error: "Informe a data que está escrita na carta." };
  }
  if (emitidaEm > hoje) {
    return { ok: false, error: "A data da carta não pode ser no futuro." };
  }
  if (emitidaEm < DATA_MINIMA) {
    return { ok: false, error: "Confira a data da carta: o ano parece errado." };
  }
  return { ok: true };
}

/** Caminho do PDF dentro do bucket; o nome original do arquivo nunca é usado. */
export function caminhoDaCarta(emitidaEm: string, id: string): string {
  return `cartas/${emitidaEm}-${id}.pdf`;
}
