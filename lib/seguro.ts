/**
 * Dados da página /seguro.
 *
 * CARTA DE ADIMPLÊNCIA: desde 09/12/2026 a Sólida envia a carta do mês pela
 * tela /admin/seguro (tabela `seguro_cartas` + bucket `seguro-cartas`), sem
 * deploy. A carta abaixo é só a RESERVA, mostrada se não houver nenhuma no
 * banco ou se o banco não responder (ver `lib/seguro-carta-dados.ts`). Para
 * atualizar a reserva: trocar `public/seguro/carta-de-adimplencia-reserva.pdf`
 * e `CARTA_EMITIDA_EM`.
 *
 * O CERTIFICADO pode ser publicado inteiro (dono, Audio 4, 08/10/2026). Sigilosas
 * são as TAXAS do seguro, que estão só na apólice — a apólice nunca vai ao site.
 * Na renovação anual: trocar `public/seguro/certificado-de-seguro.pdf` e `VIGENCIA`.
 */

/** Data de emissão da carta de reserva (AAAA-MM-DD), como escrita no PDF. */
export const CARTA_EMITIDA_EM = "2026-12-04";

/** `?v=` muda a cada carta para o navegador não mostrar a versão antiga do cache. */
export const CARTA_URL = `/seguro/carta-de-adimplencia-reserva.pdf?v=${CARTA_EMITIDA_EM}`;

export const SEGURADORA = "Yelum Seguros S.A. (Grupo HDI)";

/** Vigência das apólices, conforme o certificado. */
export const VIGENCIA = { inicio: "2026-07-31", fim: "2027-07-31" };

/** Certificado de seguro (RCTR-C + RC-DC); `?v=` muda a cada renovação. */
export const CERTIFICADO_URL = `/seguro/certificado-de-seguro.pdf?v=${VIGENCIA.inicio}`;

export const COBERTURAS = [
  {
    sigla: "RCTR-C",
    nome: "Responsabilidade Civil do Transportador Rodoviário de Carga",
    resumo:
      "Seguro obrigatório que protege a mercadoria em caso de acidente com o veículo: colisão, capotagem, tombamento, incêndio ou explosão.",
    itens: [
      "Colisão, capotagem, abalroamento e tombamento",
      "Incêndio ou explosão no veículo e nos pontos de parada da viagem",
      "Avarias: quebra, queda, amassamento, água de chuva e contato com outras mercadorias",
      "Operações de carga e descarga",
    ],
  },
  {
    sigla: "RC-DC",
    nome: "Responsabilidade Civil do Transportador por Desvio de Carga",
    resumo:
      "Protege a mercadoria contra roubo, furto e desaparecimento, na estrada e também enquanto ela está nas nossas unidades.",
    itens: [
      "Roubo e furto da carga durante o trajeto",
      "Apropriação indébita, estelionato e extorsão",
      "Roubo com a carga dentro das nossas unidades",
    ],
  },
] as const;

/**
 * Demais seguros: só MENÇÃO, sem documento (dono + corretor, Audios 5–10, 15/10/2026).
 * A Sólida NÃO faz armazenagem — falar em carga "de passagem" pelas unidades.
 */
export const OUTROS_SEGUROS = [
  {
    id: "unidades",
    titulo: "Unidades seguradas",
    texto:
      "Seguro empresarial nas três unidades. A mercadoria também fica coberta enquanto passa pelos nossos galpões.",
  },
  {
    id: "frota",
    titulo: "Frota segurada",
    texto: "Todos os veículos da frota própria têm seguro.",
  },
  {
    id: "ambiental",
    titulo: "Seguro ambiental",
    texto:
      "Responsabilidade civil ambiental para a empresa inteira. Cuidar do meio ambiente também faz parte do nosso trabalho.",
  },
  {
    id: "vida",
    titulo: "Seguro de vida da equipe",
    texto: "Todos os colaboradores da Sólida têm seguro de vida.",
  },
] as const;

/** "2026-10-07" → "07/10/2026" (sem passar por Date, para não sofrer com fuso). */
export function formatarData(iso: string) {
  const [ano, mes, dia] = iso.split("-");
  return `${dia}/${mes}/${ano}`;
}
