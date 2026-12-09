import { redirect } from "next/navigation";
import { getServerSupabase } from "@/lib/supabase/server";

export default async function Home() {
  const supabase = await getServerSupabase();
  const { data } = await supabase.auth.getUser();
  redirect(data.user ? "/app" : "/login");
}
