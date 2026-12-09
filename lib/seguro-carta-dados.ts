import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { createPublicClient } from "@/lib/supabase/public";
import { CARTA_EMITIDA_EM, CARTA_URL } from "@/lib/seguro";
import { BUCKET_CARTAS } from "@/lib/seguro-carta";

export interface CartaVigente {
  /** AAAA-MM-DD, como escrita na carta. */
  emitidaEm: string;
  url: string;
  /** "reserva" = nada no banco (ou banco fora): vale a carta de lib/seguro.ts. */
  origem: "banco" | "reserva";
}

export interface CartaEnviada {
  id: string;
  emitidaEm: string;
  url: string;
  enviadoPor: string | null;
  criadoEm: string;
}

const RESERVA: CartaVigente = {
  emitidaEm: CARTA_EMITIDA_EM,
  url: CARTA_URL,
  origem: "reserva",
};

const HISTORICO_PADRAO = 12;

/** Endereço público do PDF no Storage (bucket público). */
export function urlDaCarta(arquivoPath: string): string {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  return `${base}/storage/v1/object/public/${BUCKET_CARTAS}/${arquivoPath}`;
}

/**
 * Carta que a página /seguro mostra. Usa o client anônimo SEM cookies para a
 * página continuar em ISR. Qualquer falha cai na carta de reserva: a página
 * pública nunca fica sem carta.
 */
export async function getCartaAtual(): Promise<CartaVigente> {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return RESERVA;
  }

  try {
    const { data, error } = await createPublicClient()
      .from("seguro_cartas")
      .select("emitida_em, arquivo_path")
      .order("emitida_em", { ascending: false })
      .order("criado_em", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error) {
      console.error("[seguro] falha ao ler a carta vigente:", error.message);
      return RESERVA;
    }
    if (!data) return RESERVA;

    return {
      emitidaEm: data.emitida_em,
      url: urlDaCarta(data.arquivo_path),
      origem: "banco",
    };
  } catch (err) {
    console.error("[seguro] erro inesperado ao ler a carta vigente:", err);
    return RESERVA;
  }
}

/**
 * Últimos envios, para a tela /admin/seguro. Usa a service role porque
 * `enviado_por` (e-mail) não é legível pela chave pública. Quem chama já
 * conferiu a sessão. Devolve null se a lista não pôde ser lida.
 */
export async function listarCartasEnviadas(limite = HISTORICO_PADRAO): Promise<CartaEnviada[] | null> {
  const admin = createAdminClient();
  if (!admin) return null;

  const { data, error } = await admin
    .from("seguro_cartas")
    .select("id, emitida_em, arquivo_path, enviado_por, criado_em")
    .order("emitida_em", { ascending: false })
    .order("criado_em", { ascending: false })
    .limit(limite);

  if (error) {
    console.error("[seguro] falha ao listar as cartas enviadas:", error.message);
    return null;
  }

  return (data ?? []).map((linha) => ({
    id: linha.id,
    emitidaEm: linha.emitida_em,
    url: urlDaCarta(linha.arquivo_path),
    enviadoPor: linha.enviado_por,
    criadoEm: linha.criado_em,
  }));
}
