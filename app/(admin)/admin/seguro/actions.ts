"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { ROTA_SEGURO } from "@/lib/acesso";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import {
  BUCKET_CARTAS,
  MAX_CARTA_BYTES,
  caminhoDaCarta,
  ehUuid,
  hojeEmBrasilia,
  validarCarta,
  type ResultadoCarta,
} from "@/lib/seguro-carta";

const ERRO_GENERICO = "Não foi possível publicar a carta. Tente de novo em instantes.";
const ERRO_INDISPONIVEL = "O envio está indisponível no momento. Avise a MP Assessoria.";

// Freio contra envio em rajada (por instância, como os outros limites do site).
const MAX_ENVIOS = 10;
const JANELA_MS = 10 * 60 * 1000;
const enviosPorUsuario = new Map<string, number[]>();

function dentroDoLimite(userId: string): boolean {
  const agora = Date.now();
  const recentes = (enviosPorUsuario.get(userId) ?? []).filter((t) => agora - t < JANELA_MS);
  if (recentes.length >= MAX_ENVIOS) {
    enviosPorUsuario.set(userId, recentes);
    return false;
  }
  enviosPorUsuario.set(userId, [...recentes, agora]);
  return true;
}

/** Qualquer usuário logado (admin ou papel 'seguro') pode publicar a carta. */
async function requireSessao() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  return user;
}

function revalidarSeguro() {
  revalidatePath("/seguro");
  revalidatePath(ROTA_SEGURO);
}

export async function enviarCarta(formData: FormData): Promise<ResultadoCarta> {
  const user = await requireSessao();

  const arquivo = formData.get("arquivo");
  const emitidaEm = String(formData.get("emitidaEm") ?? "").trim();
  if (!(arquivo instanceof File)) {
    return { ok: false, error: "Escolha o arquivo PDF da carta." };
  }
  // Antes de ler o arquivo inteiro para a memória
  if (arquivo.size > MAX_CARTA_BYTES) {
    return { ok: false, error: "O arquivo passa de 4 MB. Envie o PDF original da seguradora." };
  }

  const bytes = new Uint8Array(await arquivo.arrayBuffer());
  const validacao = validarCarta({
    bytes,
    tamanho: arquivo.size,
    emitidaEm,
    hoje: hojeEmBrasilia(),
  });
  if (!validacao.ok) return validacao;

  if (!dentroDoLimite(user.id)) {
    return { ok: false, error: "Muitos envios seguidos. Aguarde alguns minutos." };
  }

  const admin = createAdminClient();
  if (!admin) {
    console.error("[seguro] SUPABASE_SERVICE_ROLE_KEY ausente: carta não enviada");
    return { ok: false, error: ERRO_INDISPONIVEL };
  }

  const arquivoPath = caminhoDaCarta(emitidaEm, randomUUID());
  const { error: erroUpload } = await admin.storage
    .from(BUCKET_CARTAS)
    .upload(arquivoPath, bytes, {
      contentType: "application/pdf",
      cacheControl: "3600",
      upsert: false,
    });
  if (erroUpload) {
    console.error("[seguro] falha no upload da carta:", erroUpload.message);
    return { ok: false, error: ERRO_GENERICO };
  }

  const { error: erroLinha } = await admin.from("seguro_cartas").insert({
    emitida_em: emitidaEm,
    arquivo_path: arquivoPath,
    enviado_por: user.email ?? null,
  });
  if (erroLinha) {
    console.error("[seguro] falha ao registrar a carta:", erroLinha.message);
    // Não deixa PDF órfão no bucket
    const { error: erroLimpeza } = await admin.storage.from(BUCKET_CARTAS).remove([arquivoPath]);
    if (erroLimpeza) {
      console.error("[seguro] PDF órfão no bucket:", arquivoPath, erroLimpeza.message);
    }
    return { ok: false, error: ERRO_GENERICO };
  }

  revalidarSeguro();
  return { ok: true };
}

export async function excluirCarta(id: string): Promise<ResultadoCarta> {
  await requireSessao();

  if (typeof id !== "string" || !ehUuid(id)) {
    return { ok: false, error: "Carta não encontrada." };
  }

  const admin = createAdminClient();
  if (!admin) {
    console.error("[seguro] SUPABASE_SERVICE_ROLE_KEY ausente: carta não excluída");
    return { ok: false, error: ERRO_INDISPONIVEL };
  }

  const { data: removidas, error } = await admin
    .from("seguro_cartas")
    .delete()
    .eq("id", id)
    .select("arquivo_path");
  if (error) {
    console.error("[seguro] falha ao excluir a carta:", error.message);
    return { ok: false, error: "Não foi possível excluir. Tente de novo." };
  }
  if (!removidas || removidas.length === 0) {
    return { ok: false, error: "Carta não encontrada." };
  }

  // A linha já saiu (o site não mostra mais); o PDF é limpeza.
  const caminhos = removidas.map((linha) => linha.arquivo_path);
  const { error: erroArquivo } = await admin.storage.from(BUCKET_CARTAS).remove(caminhos);
  if (erroArquivo) {
    console.error("[seguro] PDF não removido do bucket:", caminhos, erroArquivo.message);
  }

  revalidarSeguro();
  return { ok: true };
}
