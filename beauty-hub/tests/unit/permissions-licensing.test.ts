import { describe, expect, it } from "vitest";
import { assignableRoles, can, canAssignRole, toPermissionSet } from "@/lib/permissions";
import { trialDaysLeft } from "@/lib/licensing";

describe("hierarquia de papéis (espelho de public.can_assign_role)", () => {
  it("proprietário atribui qualquer papel", () => {
    expect(canAssignRole("org_owner", "org_owner")).toBe(true);
  });
  it("administrador não atribui papel igual ou superior", () => {
    expect(canAssignRole("org_admin", "org_owner")).toBe(false);
    expect(canAssignRole("org_admin", "org_admin")).toBe(false);
    expect(canAssignRole("org_admin", "finance")).toBe(true);
    expect(canAssignRole("org_admin", "viewer", "org_owner")).toBe(false);
  });
  it("sem vínculo direto não atribui nada", () => {
    expect(assignableRoles(null)).toEqual([]);
    expect(assignableRoles("viewer")).toEqual([]);
  });
});

describe("permissões", () => {
  it("consulta o conjunto vindo do banco", () => {
    const p = toPermissionSet([{ resource: "brands", action: "read" }]);
    expect(can(p, "brands", "read")).toBe(true);
    expect(can(p, "brands", "update")).toBe(false);
  });
});

describe("teste gratuito", () => {
  it("calcula dias restantes", () => {
    const now = new Date("2026-12-09T12:00:00Z");
    expect(trialDaysLeft("2026-12-16T12:00:00Z", now)).toBe(7);
    expect(trialDaysLeft("2026-12-09T13:00:00Z", now)).toBe(1);
    expect(trialDaysLeft("2026-12-08T12:00:00Z", now)).toBe(0);
    expect(trialDaysLeft(null, now)).toBe(0);
  });
});
