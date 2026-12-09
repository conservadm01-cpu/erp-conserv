import type { MemberRole, PermissionAction } from "./types";

/**
 * Espelho da hierarquia de papéis do banco (public.role_rank) para a interface.
 * A matriz de permissões em si vem do banco (get_my_permissions): a RLS é a barreira real.
 */
export const ROLE_RANK: Record<MemberRole, number> = {
  org_owner: 100,
  org_admin: 80,
  finance: 50,
  sales_manager: 50,
  salon_manager: 50,
  sales_rep: 30,
  buyer: 30,
  inventory: 30,
  professional: 30,
  customer_support: 30,
  viewer: 10,
};

export const ROLE_LABEL: Record<MemberRole, string> = {
  org_owner: "Proprietário",
  org_admin: "Administrador",
  finance: "Financeiro",
  sales_manager: "Gerente comercial",
  sales_rep: "Representante",
  buyer: "Compras",
  inventory: "Estoque",
  salon_manager: "Gerente do salão",
  professional: "Profissional",
  customer_support: "Atendimento",
  viewer: "Visualizador",
};

export const ROLES = Object.keys(ROLE_RANK) as MemberRole[];

/** Mesma regra de public.can_assign_role. */
export function canAssignRole(myRole: MemberRole | null, newRole: MemberRole, currentRole?: MemberRole): boolean {
  if (!myRole) return false;
  if (myRole === "org_owner") return true;
  return ROLE_RANK[myRole] > ROLE_RANK[newRole] && (!currentRole || ROLE_RANK[myRole] > ROLE_RANK[currentRole]);
}

export function assignableRoles(myRole: MemberRole | null): MemberRole[] {
  return ROLES.filter((r) => canAssignRole(myRole, r));
}

export type PermissionSet = Set<string>;

export function permissionKey(resource: string, action: PermissionAction): string {
  return `${resource}:${action}`;
}

export function toPermissionSet(rows: { resource: string; action: PermissionAction }[]): PermissionSet {
  return new Set(rows.map((r) => permissionKey(r.resource, r.action)));
}

export function can(perms: PermissionSet, resource: string, action: PermissionAction): boolean {
  return perms.has(permissionKey(resource, action));
}

export const RESOURCE_LABEL: Record<string, string> = {
  organizations: "Empresas e controladoria",
  members: "Usuários e permissões",
  controller_access: "Acesso da controladora",
  licensing: "Licenças e assinatura",
  audit: "Auditoria",
  brands: "Marcas",
};

export const ACTION_LABEL: Record<PermissionAction, string> = {
  read: "Visualizar",
  create: "Cadastrar",
  update: "Editar",
  delete: "Excluir",
  approve: "Aprovar",
};
