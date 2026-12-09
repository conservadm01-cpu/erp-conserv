"use client";
import { useParams } from "next/navigation";
import Link from "next/link";
import type { ReactNode } from "react";
import { OrgProvider, useOrg } from "@/components/OrgContext";
import { Sidebar } from "@/components/Sidebar";
import { Loading, Notice } from "@/components/ui";

function Body({ children }: { children: ReactNode }) {
  const o = useOrg();
  return (
    <div className="shell">
      <Sidebar />
      <main className="main">
        {o.loading ? <Loading /> : o.error && !o.org ? (
          <Notice kind="err">{o.error} <Link href="/app">Voltar</Link></Notice>
        ) : children}
      </main>
    </div>
  );
}

export default function OrgLayout({ children }: { children: ReactNode }) {
  const { orgId } = useParams<{ orgId: string }>();
  return (
    <OrgProvider key={orgId} orgId={orgId}>
      <Body>{children}</Body>
    </OrgProvider>
  );
}
