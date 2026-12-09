import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { supabaseEnv } from "./env";

/** Cliente do servidor com a sessão do usuário (respeita RLS). */
export async function getServerSupabase(): Promise<SupabaseClient> {
  const { url, key } = supabaseEnv();
  const store = await cookies();
  return createServerClient(url, key, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          list.forEach(({ name, value, options }) => store.set(name, value, options));
        } catch {
          // Chamado a partir de Server Component: o proxy renova a sessão.
        }
      },
    },
  });
}

/**
 * Cliente administrativo (service role / secret key). SOMENTE no servidor e apenas
 * para operações que o Supabase exige (ex.: envio de convite por e-mail).
 * Nunca usar para ler/gravar dados de negócio em nome do usuário.
 */
export function getAdminSupabase(): SupabaseClient | null {
  const { url } = supabaseEnv();
  const secret = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!secret) return null;
  return createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });
}
