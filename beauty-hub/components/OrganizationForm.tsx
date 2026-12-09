"use client";
import { useState } from "react";
import { Field } from "./ui";
import { BR_STATES, formatCnpj, isEmail, isValidCnpj } from "@/lib/validation";
import { ORG_TYPE_LABEL, TAX_REGIME_LABEL } from "@/lib/format";
import type { Organization, OrganizationType, TaxRegime } from "@/lib/types";

export type OrgFormValues = {
  organization_type: OrganizationType;
  legal_name: string;
  trade_name: string;
  cnpj: string;
  tax_regime: TaxRegime | "";
  state_registration: string;
  municipal_registration: string;
  state: string;
  city: string;
  email: string;
  phone: string;
};

export function emptyOrgForm(type: OrganizationType = "brand_company"): OrgFormValues {
  return { organization_type: type, legal_name: "", trade_name: "", cnpj: "", tax_regime: "", state_registration: "",
    municipal_registration: "", state: "", city: "", email: "", phone: "" };
}

export function orgToForm(o: Organization): OrgFormValues {
  return {
    organization_type: o.organization_type, legal_name: o.legal_name, trade_name: o.trade_name ?? "",
    cnpj: o.cnpj ? formatCnpj(o.cnpj) : "", tax_regime: o.tax_regime ?? "", state_registration: o.state_registration ?? "",
    municipal_registration: o.municipal_registration ?? "", state: o.state ?? "", city: o.city ?? "",
    email: o.email ?? "", phone: o.phone ?? "",
  };
}

/** Retorna a primeira mensagem de erro de validação, ou "" quando válido. */
export function validateOrgForm(v: OrgFormValues): string {
  if (v.legal_name.trim().length < 2) return "Informe a razão social.";
  if (v.cnpj.trim() && !isValidCnpj(v.cnpj)) return "CNPJ inválido.";
  if (v.email.trim() && !isEmail(v.email)) return "E-mail inválido.";
  return "";
}

export function OrganizationForm({ value, onChange, allowedTypes, typeLocked, cnpjLocked }: {
  value: OrgFormValues;
  onChange: (v: OrgFormValues) => void;
  allowedTypes: OrganizationType[];
  typeLocked?: boolean;
  cnpjLocked?: boolean;
}) {
  const [touchedCnpj, setTouchedCnpj] = useState(false);
  const set = <K extends keyof OrgFormValues>(k: K, v: OrgFormValues[K]) => onChange({ ...value, [k]: v });
  const cnpjInvalid = touchedCnpj && value.cnpj.trim() !== "" && !isValidCnpj(value.cnpj);
  return (
    <div className="form">
      <Field label="Tipo de organização">
        <select className="field" value={value.organization_type} disabled={typeLocked}
          onChange={(e) => set("organization_type", e.target.value as OrganizationType)}>
          {allowedTypes.map((t) => <option key={t} value={t}>{ORG_TYPE_LABEL[t]}</option>)}
        </select>
      </Field>
      <Field label="CNPJ" hint={cnpjInvalid ? "CNPJ inválido (aceita formato numérico e alfanumérico)." : "Obrigatório para iniciar o teste gratuito."}>
        <input className={`field ${cnpjInvalid ? "invalid" : ""}`} value={value.cnpj} disabled={cnpjLocked}
          placeholder="00.000.000/0000-00" onBlur={() => { setTouchedCnpj(true); if (isValidCnpj(value.cnpj)) set("cnpj", formatCnpj(value.cnpj)); }}
          onChange={(e) => set("cnpj", e.target.value.toUpperCase())} />
      </Field>
      <Field label="Razão social" full>
        <input className="field" value={value.legal_name} onChange={(e) => set("legal_name", e.target.value)} required maxLength={200} />
      </Field>
      <Field label="Nome fantasia">
        <input className="field" value={value.trade_name} onChange={(e) => set("trade_name", e.target.value)} maxLength={200} />
      </Field>
      <Field label="Regime tributário" hint="Usado na Fase 3 (fiscal). Parametrização depende de validação contábil.">
        <select className="field" value={value.tax_regime} onChange={(e) => set("tax_regime", e.target.value as TaxRegime | "")}>
          <option value="">Não informado</option>
          {(Object.keys(TAX_REGIME_LABEL) as TaxRegime[]).map((t) => <option key={t} value={t}>{TAX_REGIME_LABEL[t]}</option>)}
        </select>
      </Field>
      <Field label="Inscrição estadual"><input className="field" value={value.state_registration} onChange={(e) => set("state_registration", e.target.value)} /></Field>
      <Field label="Inscrição municipal"><input className="field" value={value.municipal_registration} onChange={(e) => set("municipal_registration", e.target.value)} /></Field>
      <Field label="UF">
        <select className="field" value={value.state} onChange={(e) => set("state", e.target.value)}>
          <option value="">—</option>
          {BR_STATES.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
      </Field>
      <Field label="Cidade"><input className="field" value={value.city} onChange={(e) => set("city", e.target.value)} /></Field>
      <Field label="E-mail corporativo"><input className="field" type="email" value={value.email} onChange={(e) => set("email", e.target.value)} /></Field>
      <Field label="Telefone"><input className="field" value={value.phone} onChange={(e) => set("phone", e.target.value)} /></Field>
    </div>
  );
}
