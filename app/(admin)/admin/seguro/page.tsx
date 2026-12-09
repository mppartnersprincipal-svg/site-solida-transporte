import type { Metadata } from "next";
import { ExternalLink, FileText } from "lucide-react";
import { CartaSeguroForm } from "@/components/admin/CartaSeguroForm";
import { CartaSeguroHistorico } from "@/components/admin/CartaSeguroHistorico";
import { formatarData } from "@/lib/seguro";
import { hojeEmBrasilia } from "@/lib/seguro-carta";
import { getCartaAtual, listarCartasEnviadas } from "@/lib/seguro-carta-dados";

export const metadata: Metadata = { title: "Carta do seguro" };
export const dynamic = "force-dynamic";

export default async function AdminSeguroPage() {
  const [vigente, enviadas] = await Promise.all([getCartaAtual(), listarCartasEnviadas()]);

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <header>
        <h1 className="text-2xl font-bold sm:text-3xl">Carta de adimplência</h1>
        <p className="mt-2 text-ink-body">
          Envie aqui a carta que a seguradora emite todo mês. Ela aparece na hora na página{" "}
          <a
            href="/seguro"
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-brand-action hover:text-brand-hover"
          >
            Seguro de Carga
          </a>{" "}
          do site.
        </p>
      </header>

      <section
        aria-labelledby="carta-no-ar"
        className="flex flex-col gap-4 rounded-2xl border border-line bg-white p-6 sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="flex items-start gap-4">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-brand-tint text-brand-action">
            <FileText aria-hidden className="size-6" />
          </span>
          <div>
            <h2 id="carta-no-ar" className="text-sm font-semibold text-ink-muted">
              No site agora
            </h2>
            <p className="mt-0.5 font-display text-xl font-bold">
              Carta de {formatarData(vigente.emitidaEm)}
            </p>
          </div>
        </div>
        <a
          href={vigente.url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-action hover:text-brand-hover"
        >
          Abrir o PDF
          <ExternalLink aria-hidden className="size-3.5" />
        </a>
      </section>

      <section aria-labelledby="enviar-carta" className="rounded-2xl border border-line bg-white p-6 sm:p-8">
        <h2 id="enviar-carta" className="text-lg font-bold">
          Enviar carta nova
        </h2>
        <CartaSeguroForm hoje={hojeEmBrasilia()} />
      </section>

      <section aria-labelledby="cartas-enviadas">
        <h2 id="cartas-enviadas" className="text-lg font-bold">
          Cartas enviadas
        </h2>
        <CartaSeguroHistorico cartas={enviadas} />
      </section>
    </div>
  );
}
