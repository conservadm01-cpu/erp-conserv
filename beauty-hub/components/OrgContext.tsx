"use client";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { getSupabase } from "@/lib/supabase/client";
import { can as canPerm, toPermissionSet, type PermissionSet } from "@/lib/permissions";
import type { LicenseStatus, Organization, PermissionAction, WorkspaceOrg } from "@/lib/types";

type OrgState = {
  orgId: string;
  org: Organization | null;
  access: WorkspaceOrg | null;
  license: LicenseStatus | null;
  perms: PermissionSet;
  userEmail: string;
  userId: string;
  isPlatformAdmin: boolean;
  loading: boolean;
  error: string;
  can: (resource: string, action: PermissionAction) => boolean;
  hasModule: (code: string) => boolean;
  reload: () => Promise<void>;
};

const Ctx = createContext<OrgState | null>(null);

export function OrgProvider({ orgId, children }: { orgId: string; children: ReactNode }) {
  const supabase = getSupabase();
  const [state, setState] = useState<Omit<OrgState, "can" | "hasModule" | "reload">>({
    orgId, org: null, access: null, license: null, perms: new Set(), userEmail: "", userId: "",
    isPlatformAdmin: false, loading: true, error: "",
  });

  const reload = useCallback(async () => {
    const { data: auth } = await supabase.auth.getUser();
    const [ws, org, perms, lic, admin] = await Promise.all([
      supabase.rpc("get_workspace"),
      supabase.from("organizations").select("*").eq("id", orgId).maybeSingle(),
      supabase.rpc("get_my_permissions", { target_org: orgId }),
      supabase.rpc("get_license_status", { target_org: orgId }),
      supabase.rpc("is_platform_admin"),
    ]);
    const access = ((ws.data ?? []) as WorkspaceOrg[]).find((w) => w.organization_id === orgId) ?? null;
    setState({
      orgId,
      org: (org.data as Organization) ?? null,
      access,
      license: (lic.data as LicenseStatus) ?? null,
      perms: toPermissionSet(perms.data ?? []),
      userEmail: auth.user?.email ?? "",
      userId: auth.user?.id ?? "",
      isPlatformAdmin: Boolean(admin.data),
      loading: false,
      error: !access || !org.data ? "Organização não encontrada ou sem acesso." : (ws.error ?? org.error ?? perms.error ?? lic.error)?.message ?? "",
    });
  }, [orgId, supabase]);

  useEffect(() => { void reload(); }, [reload]);

  const value: OrgState = {
    ...state,
    reload,
    can: (resource, action) => canPerm(state.perms, resource, action),
    hasModule: (code) => Boolean(state.license?.modules.find((m) => m.code === code)?.has_access),
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useOrg(): OrgState {
  const v = useContext(Ctx);
  if (!v) throw new Error("useOrg fora de OrgProvider");
  return v;
}
