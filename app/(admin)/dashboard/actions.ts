"use server";

import { redirect } from "next/navigation";
import { papelDoUsuario, rotaInicial } from "@/lib/acesso";
import { createClient } from "@/lib/supabase/server";
import { getRecent } from "@/lib/analytics-queries";
import type { RecentRow } from "@/lib/analytics-types";

async function requireUser() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  // Login "só carta" não lê dados do dashboard
  const papel = papelDoUsuario(user);
  if (papel !== "admin") redirect(rotaInicial(papel));
  return user;
}

/** Últimos eventos — usado pelo polling da seção "Ao vivo". */
export async function getRecentEvents(limit = 40): Promise<RecentRow[]> {
  await requireUser();
  return getRecent(limit);
}
