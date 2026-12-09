"use client";

import { useState, useTransition } from "react";
import { ExternalLink, Loader2, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { excluirCarta } from "@/app/(admin)/admin/seguro/actions";
import { formatarData } from "@/lib/seguro";
import type { CartaEnviada } from "@/lib/seguro-carta-dados";

const FORMATO_ENVIO = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "America/Sao_Paulo",
});

interface CartaSeguroHistoricoProps {
  /** Já ordenadas: a primeira é a que está no site. null = a lista não pôde ser lida. */
  cartas: CartaEnviada[] | null;
}

export function CartaSeguroHistorico({ cartas }: CartaSeguroHistoricoProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [confirmandoId, setConfirmandoId] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  if (cartas === null) {
    return (
      <p role="alert" className="mt-3 rounded-2xl border border-line bg-white p-6 text-sm font-medium text-brand-action">
        Não foi possível carregar as cartas enviadas. Atualize a página; se continuar, avise a MP Assessoria.
      </p>
    );
  }

  if (cartas.length === 0) {
    return (
      <p className="mt-3 rounded-2xl border border-dashed border-line p-6 text-sm text-ink-muted">
        Nenhuma carta enviada por aqui ainda. O site está mostrando a carta publicada pela MP Assessoria.
      </p>
    );
  }

  function handleExcluir(id: string) {
    setErro(null);
    startTransition(async () => {
      try {
        const resultado = await excluirCarta(id);
        if (!resultado.ok) {
          setErro(resultado.error);
          return;
        }
        setConfirmandoId(null);
        router.refresh();
      } catch {
        setErro("Não foi possível excluir. Confira a internet e tente de novo.");
      }
    });
  }

  return (
    <>
      {erro ? (
        <p role="alert" className="mt-3 text-sm font-medium text-brand-action">
          {erro}
        </p>
      ) : null}

      <ul className="mt-3 divide-y divide-line rounded-2xl border border-line bg-white">
        {cartas.map((carta, indice) => {
          const isNoSite = indice === 0;
          const isConfirmando = confirmandoId === carta.id;
          return (
            <li key={carta.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
              <div className="min-w-0">
                <p className="flex flex-wrap items-center gap-2 font-semibold">
                  Carta de {formatarData(carta.emitidaEm)}
                  {isNoSite ? (
                    <span className="rounded-full bg-brand-tint px-2.5 py-0.5 text-xs font-semibold text-brand-action">
                      No site
                    </span>
                  ) : null}
                </p>
                <p className="mt-0.5 truncate text-sm text-ink-muted">
                  Enviada em {FORMATO_ENVIO.format(new Date(carta.criadoEm))}
                  {carta.enviadoPor ? ` por ${carta.enviadoPor}` : ""}
                </p>
              </div>

              <div className="flex shrink-0 items-center gap-4 text-sm font-semibold">
                <a
                  href={carta.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-ink-body hover:text-ink"
                >
                  Abrir
                  <ExternalLink aria-hidden className="size-3.5" />
                </a>

                {isConfirmando ? (
                  <>
                    <button
                      type="button"
                      onClick={() => handleExcluir(carta.id)}
                      disabled={isPending}
                      className="inline-flex cursor-pointer items-center gap-1.5 text-brand-action hover:text-brand-hover disabled:cursor-wait disabled:opacity-60"
                    >
                      {isPending ? <Loader2 aria-hidden className="size-3.5 animate-spin" /> : null}
                      Confirmar exclusão
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmandoId(null)}
                      disabled={isPending}
                      className="cursor-pointer text-ink-muted hover:text-ink"
                    >
                      Cancelar
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setErro(null);
                      setConfirmandoId(carta.id);
                    }}
                    className="inline-flex cursor-pointer items-center gap-1.5 text-ink-muted hover:text-brand-action"
                  >
                    <Trash2 aria-hidden className="size-3.5" />
                    Excluir
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      <p className="mt-3 text-sm text-ink-muted">
        Enviou a carta errada ou digitou a data errada? Exclua o envio e mande de novo. Ao excluir a carta
        que está no site, volta a valer a anterior.
      </p>
    </>
  );
}
