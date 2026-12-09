"use client";
import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { getSupabase } from "@/lib/supabase/client";
import { Notice, PageHeader } from "@/components/ui";
import { emptyOrgForm, OrganizationForm, validateOrgForm } from "@/components/OrganizationForm";
import { errorMessage } from "@/lib/format";
import type { OrganizationType } from "@/lib/types";

const TOP_LEVEL: OrganizationType[] = ["brand_company", "controller", "salon", "distributor", "supplier"];
const CHILD: OrganizationType[] = ["brand_company", "salon", "distributor", "supplier"];

function NewOrganization() {
  const supabase = getSupabase();
  const router = useRouter();
  const parent = useSearchParams().get("parent");
  const [parentName, setParentName] = useState("");
  const [form, setForm] = useState(emptyOrgForm());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!parent) return;
    supabase.from("organizations").select("legal_name,trade_name").eq("id", parent).maybeSingle()
      .then(({ data }) => setParentName(data ? data.trade_name || data.legal_name : ""));
  }, [parent, supabase]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const invalid = validateOrgForm(form);
    if (invalid) { setError(invalid); return; }
    setBusy(true); setError("");
    const { data, error } = await supabase.rpc("create_organization", {
      p_type: form.organization_type,
      p_legal_name: form.legal_name.trim(),
      p_trade_name: form.trade_name || null,
      p_cnpj: form.cnpj || null,
      p_parent: parent,
      p_tax_regime: form.tax_regime || null,
      p_state: form.state || null,
      p_city: form.city || null,
      p_email: form.email || null,
      p_phone: form.phone || null,
    });
    setBusy(false);
    if (error) { setError(errorMessage(error)); return; }
    const id = data as string;
    // Complementa inscrições (não fazem parte da função de criação).
    if (form.state_registration || form.municipal_registration) {
      await supabase.from("organizations").update({
        state_registration: form.state_registration || null, municipal_registration: form.municipal_registration || null,
      }).eq("id", id);
    }
    router.replace(parent ? `/app/${parent}/empresa` : `/app/${id}/licenca`);
  }

  return (
    <main className="main" style={{ maxWidth: 860, margin: "0 auto" }}>
      <PageHeader
        eyebrow={parent ? `Controladoria · ${parentName}` : "Cadastro"}
        title={parent ? "Nova empresa vinculada" : "Cadastrar organização"}
        subtitle={parent
          ? "A empresa será vinculada à controladora. Você será o proprietário inicial; o acesso dos demais membros da controladora depende de concessão da própria empresa."
          : "Você será o proprietário da organização e poderá convidar sua equipe."}
        actions={<Link className="btn secondary" href={parent ? `/app/${parent}/empresa` : "/app"}>Voltar</Link>}
      />
      <form className="card" onSubmit={submit}>
        <OrganizationForm value={form} onChange={setForm} allowedTypes={parent ? CHILD : TOP_LEVEL} />
        <Notice kind="err">{error}</Notice>
        <div className="row" style={{ justifyContent: "flex-end", marginTop: 12 }}>
          <button className="btn" disabled={busy}>{busy ? "Salvando…" : "Cadastrar"}</button>
        </div>
      </form>
    </main>
  );
}

export default function Page() {
  return <Suspense><NewOrganization /></Suspense>;
}
