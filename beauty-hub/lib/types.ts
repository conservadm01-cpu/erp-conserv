export type OrganizationType = "controller" | "brand_company" | "salon" | "supplier" | "distributor";
export type TaxRegime = "simples_nacional" | "lucro_presumido" | "lucro_real" | "mei" | "other";
export type RecordStatus = "active" | "inactive" | "blocked" | "pending";
export type PermissionAction = "read" | "create" | "update" | "delete" | "approve";
export type MemberRole =
  | "org_owner" | "org_admin" | "finance" | "sales_manager" | "sales_rep" | "buyer"
  | "inventory" | "salon_manager" | "professional" | "customer_support" | "viewer";
export type SubscriptionStatus = "trialing" | "active" | "past_due" | "suspended" | "canceled" | "expired";

export type WorkspaceOrg = {
  organization_id: string;
  legal_name: string;
  trade_name: string | null;
  organization_type: OrganizationType;
  parent_organization_id: string | null;
  cnpj: string | null;
  status: RecordStatus;
  role: MemberRole;
  access_via: "member" | "controller";
  access_level: "read" | "manage" | null;
};

export type Organization = {
  id: string;
  parent_organization_id: string | null;
  organization_type: OrganizationType;
  legal_name: string;
  trade_name: string | null;
  cnpj: string | null;
  tax_regime: TaxRegime | null;
  state_registration: string | null;
  municipal_registration: string | null;
  email: string | null;
  phone: string | null;
  state: string | null;
  city: string | null;
  status: RecordStatus;
  created_at: string;
};

export type Brand = {
  id: string;
  owner_organization_id: string;
  name: string;
  slug: string;
  description: string | null;
  logo_url: string | null;
  primary_color: string | null;
  secondary_color: string | null;
  website_url: string | null;
  default_sales_model: "brand_direct" | "salon_resale" | "mixed";
  status: RecordStatus;
  created_at: string;
};

export type Member = {
  member_id: string;
  user_id: string;
  email: string;
  full_name: string;
  role: MemberRole;
  status: RecordStatus;
  all_brands: boolean;
  brand_ids: string[];
  created_at: string;
};

export type Invitation = {
  id: string;
  email: string;
  role: MemberRole;
  status: string;
  expires_at: string;
  created_at: string;
};

export type ControllerGrant = {
  id: string;
  controller_organization_id: string;
  target_organization_id: string;
  access_level: "read" | "manage";
  resources: string[] | null;
  status: "active" | "revoked";
  valid_from: string;
  valid_until: string | null;
  reason: string | null;
  created_at: string;
};

export type LicenseModule = {
  code: string;
  name: string;
  description: string | null;
  phase: number;
  category: string;
  is_core: boolean;
  monthly_price: number;
  price_approved: boolean;
  is_released: boolean;
  has_access: boolean;
  source: "plan" | "addon" | "manual_grant" | null;
  status: "active" | "scheduled_cancel" | "disabled" | null;
  contracted_price: number | null;
  ends_at: string | null;
};

export type LicenseStatus = {
  source: "own" | "controller" | "none";
  trial_used: boolean;
  last_status: SubscriptionStatus | null;
  can_manage: boolean;
  modules: LicenseModule[];
  subscription?: {
    id: string;
    plan_code: string;
    plan_name: string;
    status: SubscriptionStatus;
    trial_ends_at: string | null;
    contract_started_at: string | null;
    contract_ends_at: string | null;
    next_billing_date: string | null;
    monthly_base_price: number;
    monthly_total: number;
    transaction_fee_rate: number;
    limits: Record<string, number>;
  };
};

export type Plan = {
  code: string;
  name: string;
  description: string | null;
  base_monthly_price: number;
  price_approved: boolean;
  is_public: boolean;
  is_active: boolean;
  sort_order: number;
};

export type AuditLog = {
  id: number;
  actor_user_id: string | null;
  action: string;
  entity_table: string;
  entity_id: string | null;
  old_data: Record<string, unknown> | null;
  new_data: Record<string, unknown> | null;
  created_at: string;
};
