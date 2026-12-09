"use client";
import { useParams } from "next/navigation";
import Link from "next/link";
import { useCallback, useState, type ReactNode } from "react";
import { OrgProvider, useOrg } from "@/components/OrgContext";
import { MobileBar, Sidebar } from "@/components/Sidebar";
import { Loading, Notice } from "@/components/ui";

function Body({ children }: { children: ReactNode }) {
  const o = useOrg();
  const [menu, setMenu] = useState(false);
  const close = useCallback(() => setMenu(false), []);
  return (
    <div className="shell">
      <MobileBar onOpen={() => setMenu(true)} />
      <Sidebar open={menu} onClose={close} />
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
