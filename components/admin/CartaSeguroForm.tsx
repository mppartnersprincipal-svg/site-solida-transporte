"use client";

import { useRef, useState, useTransition } from "react";
import { CheckCircle2, Loader2, Upload } from "lucide-react";
import { useRouter } from "next/navigation";
import { enviarCarta } from "@/app/(admin)/admin/seguro/actions";
import { Button } from "@/components/ui/Button";
import { MAX_CARTA_BYTES } from "@/lib/seguro-carta";

const INPUT_CLASSES =
  "w-full rounded-xl border border-line bg-white px-4 py-3 text-sm text-ink-body " +
  "focus:border-ink focus:outline-none focus:ring-2 focus:ring-ink/10";

const LABEL_CLASSES = "mb-1.5 block text-sm font-semibold text-ink";

interface CartaSeguroFormProps {
  /** Hoje em Brasília (AAAA-MM-DD): valor inicial e limite do campo de data. */
  hoje: string;
}

export function CartaSeguroForm({ hoje }: CartaSeguroFormProps) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [isPending, startTransition] = useTransition();
  const [erro, setErro] = useState<string | null>(null);
  const [isPublicada, setIsPublicada] = useState(false);

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setErro(null);
    setIsPublicada(false);

    // Evita subir um arquivo grande só para o servidor recusar
    const arquivo = formData.get("arquivo");
    if (arquivo instanceof File && arquivo.size > MAX_CARTA_BYTES) {
      setErro("O arquivo passa de 4 MB. Envie o PDF original da seguradora.");
      return;
    }

    startTransition(async () => {
      try {
        const resultado = await enviarCarta(formData);
        if (!resultado.ok) {
          setErro(resultado.error);
          return;
        }
        formRef.current?.reset();
        setIsPublicada(true);
        router.refresh();
      } catch {
        setErro("Não foi possível enviar. Confira a internet e tente de novo.");
      }
    });
  }

  return (
    <form ref={formRef} onSubmit={handleSubmit} className="mt-5 space-y-5">
      <div>
        <label htmlFor="carta-arquivo" className={LABEL_CLASSES}>
          Arquivo da carta (PDF)
        </label>
        <input
          id="carta-arquivo"
          name="arquivo"
          type="file"
          accept="application/pdf,.pdf"
          required
          className={
            INPUT_CLASSES +
            " file:mr-4 file:cursor-pointer file:rounded-full file:border-0 file:bg-surface-alt" +
            " file:px-4 file:py-1.5 file:text-sm file:font-semibold file:text-ink"
          }
        />
      </div>

      <div>
        <label htmlFor="carta-data" className={LABEL_CLASSES}>
          Data escrita na carta
        </label>
        <input
          id="carta-data"
          name="emitidaEm"
          type="date"
          required
          defaultValue={hoje}
          max={hoje}
          aria-describedby="carta-data-ajuda"
          className={INPUT_CLASSES + " sm:max-w-56"}
        />
        <p id="carta-data-ajuda" className="mt-1.5 text-sm text-ink-muted">
          É a data do topo da carta (ex.: &ldquo;São Paulo, 04 de dezembro de 2026&rdquo;). Ela aparece no
          site.
        </p>
      </div>

      {erro ? (
        <p role="alert" className="text-sm font-medium text-brand-action">
          {erro}
        </p>
      ) : null}

      {isPublicada ? (
        <p role="status" className="flex items-start gap-2 text-sm font-medium text-ink">
          <CheckCircle2 aria-hidden className="mt-0.5 size-4 shrink-0 text-whatsapp" />
          <span>
            Carta publicada.{" "}
            <a
              href="/seguro"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-brand-action hover:text-brand-hover"
            >
              Ver como ficou no site
            </a>
          </span>
        </p>
      ) : null}

      <Button type="submit" size="lg" disabled={isPending}>
        {isPending ? (
          <>
            <Loader2 aria-hidden className="size-4 animate-spin" />
            Publicando…
          </>
        ) : (
          <>
            <Upload aria-hidden className="size-4" />
            Publicar carta
          </>
        )}
      </Button>
    </form>
  );
}
