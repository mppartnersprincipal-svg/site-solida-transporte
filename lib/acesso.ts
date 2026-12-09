/**
 * Papéis da área privada.
 *
 * - "admin": acesso de sempre (dashboard, posts e carta do seguro).
 * - "seguro": login do cliente que só publica a carta de adimplência.
 *
 * O papel fica em `app_metadata.papel` do Supabase Auth, que o próprio usuário
 * não consegue alterar (diferente de `user_metadata`). Usuário sem papel é
 * admin: é o comportamento que já existia antes deste arquivo.
 *
 * Sem imports de Node: este arquivo também roda no proxy.
 */

export type Papel = "admin" | "seguro";

export const PAPEL_SEGURO = "seguro";
export const ROTA_SEGURO = "/admin/seguro";

interface UsuarioComPapel {
  app_metadata?: Record<string, unknown> | null;
}

export function papelDoUsuario(user: UsuarioComPapel): Papel {
  return user.app_metadata?.papel === PAPEL_SEGURO ? "seguro" : "admin";
}

/** Rotas privadas (/admin/*, /dashboard/*) que cada papel pode abrir. */
export function podeAcessar(papel: Papel, pathname: string): boolean {
  if (papel === "admin") return true;
  return pathname === ROTA_SEGURO || pathname.startsWith(`${ROTA_SEGURO}/`);
}

/** Página inicial de cada papel depois do login. */
export function rotaInicial(papel: Papel): string {
  return papel === "seguro" ? ROTA_SEGURO : "/dashboard";
}
