import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { papelDoUsuario, podeAcessar, rotaInicial } from "@/lib/acesso";

/**
 * Renova a sessão do Supabase a cada request e protege a área administrativa.
 * Chamado pelo proxy.ts na raiz do projeto (convenção do Next 16 que
 * substitui o middleware.ts).
 */
export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  // Supabase ainda não configurado no .env.local — não bloqueia o dev local
  if (!url || !key) {
    return supabaseResponse;
  }

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value)
        );
        supabaseResponse = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options)
        );
      },
    },
  });

  // IMPORTANTE: não rodar código entre createServerClient e auth.getUser() —
  // pode causar logout aleatório dos usuários.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { pathname } = request.nextUrl;

  // /admin/* e /dashboard/* exigem login; /login redireciona quem já está logado
  const isPrivate = pathname.startsWith("/admin") || pathname.startsWith("/dashboard");
  if (isPrivate && !user) {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = "/login";
    return NextResponse.redirect(redirectUrl);
  }

  // Login "só carta" (papel 'seguro') não abre dashboard nem posts
  if (isPrivate && user && !podeAcessar(papelDoUsuario(user), pathname)) {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = rotaInicial(papelDoUsuario(user));
    redirectUrl.search = "";
    return NextResponse.redirect(redirectUrl);
  }

  if (pathname === "/login" && user) {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = rotaInicial(papelDoUsuario(user));
    return NextResponse.redirect(redirectUrl);
  }

  return supabaseResponse;
}
