"use client";
import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { getSupabase } from "@/lib/supabase/client";
import { BrandMark } from "@/components/icons";
import { Field, Notice } from "@/components/ui";

const TILES: [string, string, boolean][] = [
  ["BH01", "Controladoria", true], ["BH02", "Marcas", true], ["BH03", "Produtos", false], ["BH04", "Precificação", false],
  ["BH07", "Estoque e lotes", false], ["BH09", "Vendas", false], ["BH12", "Agenda", false], ["BH14", "Loja Home Care", false],
];

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const nextParam = params.get("next") ?? "/app";
  const next = nextParam.startsWith("/") && !nextParam.startsWith("//") ? nextParam : "/app";
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(params.get("erro") ?? "");
  const [info, setInfo] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError(""); setInfo("");
    const supabase = getSupabase();
    if (mode === "login") {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) setError(error.message === "Invalid login credentials" ? "E-mail ou senha inválidos." : error.message);
      else router.replace(next);
    } else {
      if (password.length < 8) { setError("A senha deve ter ao menos 8 caracteres."); setBusy(false); return; }
      const { data, error } = await supabase.auth.signUp({
        email, password,
        options: { data: { full_name: name.trim() }, emailRedirectTo: `${window.location.origin}/auth/callback?next=/app` },
      });
      if (error) setError(error.message);
      else if (data.session) router.replace("/app");
      else setInfo("Conta criada. Enviamos um link de confirmação para o seu e-mail.");
    }
    setBusy(false);
  }

  return (
    <div className="auth">
      <aside className="side">
        <div className="row" style={{ gap: 10 }}><BrandMark /><span className="logo">BEAUTY <span>HUB</span></span></div>
        <div>
          <h2>Marcas, salões e Home Care na mesma operação.</h2>
          <p>Controladora, empresas de marca e salões parceiros, cada um com sua identidade e seus dados protegidos. Contrate só os módulos que usar.</p>
        </div>
        <div className="tiles" aria-hidden="true">
          {TILES.map(([c, n, on]) => <span key={c} className={on ? "on" : ""}><b>{c}</b>{n}</span>)}
        </div>
      </aside>
      <main className="form-pane">
      <div className="login">
        <h1>{mode === "login" ? "Entrar" : "Criar conta"}</h1>
        <p className="muted">{mode === "login" ? "Use o e-mail cadastrado na sua empresa." : "Teste gratuito de 7 dias depois de cadastrar a empresa."}</p>
        <div className="tabs">
          <button type="button" className={mode === "login" ? "active" : ""} onClick={() => setMode("login")}>Entrar</button>
          <button type="button" className={mode === "signup" ? "active" : ""} onClick={() => setMode("signup")}>Criar conta</button>
        </div>
        <form onSubmit={submit}>
          {mode === "signup" && (
            <Field label="Nome completo"><input className="field" value={name} onChange={(e) => setName(e.target.value)} required /></Field>
          )}
          <Field label="E-mail"><input className="field" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></Field>
          <Field label="Senha">
            <input className="field" type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} value={password} onChange={(e) => setPassword(e.target.value)} required />
          </Field>
          <button className="btn" style={{ width: "100%", marginTop: 14 }} disabled={busy}>
            {busy ? "Aguarde…" : mode === "login" ? "Entrar no Beauty Hub" : "Criar conta"}
          </button>
        </form>
        <Notice kind="err">{error}</Notice>
        <Notice kind="ok">{info}</Notice>
        {mode === "signup" && (
          <p className="muted small">Após criar a conta, cadastre sua empresa e inicie o teste gratuito de 7 dias. Recebeu um convite? Crie a conta com o mesmo e-mail convidado.</p>
        )}
      </div>
      </main>
    </div>
  );
}

export default function LoginPage() {
  return <Suspense><LoginForm /></Suspense>;
}
