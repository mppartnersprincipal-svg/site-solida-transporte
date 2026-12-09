import assert from "node:assert/strict";
import { test } from "node:test";
import { papelDoUsuario, podeAcessar, ROTA_SEGURO } from "../lib/acesso.ts";
import {
  MAX_CARTA_BYTES,
  caminhoDaCarta,
  ehUuid,
  hojeEmBrasilia,
  validarCarta,
} from "../lib/seguro-carta.ts";

const PDF = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37]); // "%PDF-1.7"
const HOJE = "2026-12-09";

function carta(extra = {}) {
  return { bytes: PDF, tamanho: 97_000, emitidaEm: "2026-12-04", hoje: HOJE, ...extra };
}

// ---------- papel do usuário ----------

test("usuário sem papel continua com o acesso atual (admin)", () => {
  assert.equal(papelDoUsuario({ app_metadata: {} }), "admin");
  assert.equal(papelDoUsuario({ app_metadata: null }), "admin");
  assert.equal(papelDoUsuario({}), "admin");
  assert.equal(papelDoUsuario({ app_metadata: { papel: "outro" } }), "admin");
});

test("papel 'seguro' vem só do app_metadata", () => {
  assert.equal(papelDoUsuario({ app_metadata: { papel: "seguro" } }), "seguro");
  // user_metadata é editável pelo próprio usuário: não pode valer
  assert.equal(papelDoUsuario({ user_metadata: { papel: "seguro" } }), "admin");
});

test("papel 'seguro' só entra na tela da carta", () => {
  assert.equal(podeAcessar("seguro", ROTA_SEGURO), true);
  assert.equal(podeAcessar("seguro", `${ROTA_SEGURO}/`), true);
  assert.equal(podeAcessar("seguro", "/admin"), false);
  assert.equal(podeAcessar("seguro", "/admin/posts/novo"), false);
  assert.equal(podeAcessar("seguro", "/dashboard"), false);
  // prefixo parecido não pode passar
  assert.equal(podeAcessar("seguro", "/admin/seguro-outra-coisa"), false);
});

test("admin entra em tudo, inclusive na tela da carta", () => {
  for (const rota of ["/admin", "/admin/posts/novo", "/dashboard", ROTA_SEGURO]) {
    assert.equal(podeAcessar("admin", rota), true);
  }
});

// ---------- validação da carta ----------

test("aceita PDF válido com data de hoje ou anterior", () => {
  assert.deepEqual(validarCarta(carta()), { ok: true });
  assert.deepEqual(validarCarta(carta({ emitidaEm: HOJE })), { ok: true });
});

test("recusa arquivo que não é PDF, mesmo com extensão .pdf", () => {
  const texto = new TextEncoder().encode("isto é um txt renomeado");
  const r = validarCarta(carta({ bytes: texto }));
  assert.equal(r.ok, false);
  assert.match(r.error, /PDF/);
});

test("recusa arquivo vazio e arquivo acima do limite", () => {
  assert.equal(validarCarta(carta({ bytes: new Uint8Array(), tamanho: 0 })).ok, false);
  const grande = validarCarta(carta({ tamanho: MAX_CARTA_BYTES + 1 }));
  assert.equal(grande.ok, false);
  assert.match(grande.error, /4 MB/);
  assert.equal(validarCarta(carta({ tamanho: MAX_CARTA_BYTES })).ok, true);
});

test("recusa data futura, inválida ou antiga demais", () => {
  assert.equal(validarCarta(carta({ emitidaEm: "2026-12-10" })).ok, false);
  assert.equal(validarCarta(carta({ emitidaEm: "2026-02-30" })).ok, false);
  assert.equal(validarCarta(carta({ emitidaEm: "04/12/2026" })).ok, false);
  assert.equal(validarCarta(carta({ emitidaEm: "" })).ok, false);
  assert.equal(validarCarta(carta({ emitidaEm: "2025-12-31" })).ok, false);
});

test("limites de data: primeiro dia aceito e ano bissexto", () => {
  assert.equal(validarCarta(carta({ emitidaEm: "2026-01-01" })).ok, true);
  assert.equal(validarCarta(carta({ emitidaEm: "2026-02-29" })).ok, false);
  assert.equal(validarCarta(carta({ emitidaEm: "2028-02-29", hoje: "2028-03-01" })).ok, true);
});

test("hoje segue o horário de Brasília, não o UTC", () => {
  // 09/12 às 22h em Brasília já é 10/12 em UTC
  assert.equal(hojeEmBrasilia(new Date("2026-12-10T01:00:00Z")), "2026-12-09");
  assert.equal(hojeEmBrasilia(new Date("2026-12-10T02:59:59Z")), "2026-12-09");
  assert.equal(hojeEmBrasilia(new Date("2026-12-10T03:00:00Z")), "2026-12-10");
});

test("caminho do arquivo e validação de id", () => {
  const id = "3f2b1c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d";
  assert.equal(caminhoDaCarta("2026-12-04", id), `cartas/2026-12-04-${id}.pdf`);
  assert.equal(ehUuid(id), true);
  assert.equal(ehUuid("../../etc/passwd"), false);
  assert.equal(ehUuid(""), false);
});
