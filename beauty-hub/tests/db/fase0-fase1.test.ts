/**
 * Testes de banco — Fase 0 (fundação, licenças) e Fase 1 (BH01/BH02).
 * Executam as migrations reais em PostgreSQL e validam RLS com usuários distintos.
 *
 *   TEST_DATABASE_URL=postgres://postgres@127.0.0.1:5432/postgres npm run test:db
 *
 * Os testes são sequenciais e compartilham estado (cenário de ponta a ponta).
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDatabase, Db, nextCnpj, TEST_DATABASE_URL } from "./helpers";

const RLS = /row-level security|permission denied/;

describe.skipIf(!TEST_DATABASE_URL)("Fase 0 + Fase 1 — banco de dados", () => {
  let db: Db;
  const u: Record<string, string> = {};
  const org: Record<string, string> = {};
  const cnpj = { A: nextCnpj(), B: nextCnpj(), C: nextCnpj(), D: nextCnpj(), E: nextCnpj() };
  let subA = "";
  let brand1 = "";
  let brand2 = "";
  let daveMember = "";

  beforeAll(async () => {
    db = await createTestDatabase();
    for (const name of ["alice", "bob", "carol", "dave", "erin", "mallory", "gina", "harry", "ivan"]) {
      u[name] = await db.createUser(`${name}@exemplo.com.br`);
    }
    u.frank = await db.createUser("frank@exemplo.com.br", { confirmed: false });
  });

  afterAll(async () => {
    await db?.close();
  });

  // ---------------------------------------------------------------------------
  describe("Fase 0 — fundação e segurança", () => {
    it("valida CNPJ numérico e alfanumérico no banco", async () => {
      expect(await db.one(null, "select public.is_valid_cnpj('11.222.333/0001-81')")).toBe(true);
      expect(await db.one(null, "select public.is_valid_cnpj('11.222.333/0001-82')")).toBe(false);
      expect(await db.one(null, "select public.is_valid_cnpj('12.ABC.345/01DE-35')")).toBe(true);
      expect(await db.one(null, "select public.is_valid_cnpj('00000000000000')")).toBe(false);
    });

    it("usuário anônimo não acessa tabelas nem funções de negócio", async () => {
      await expect(db.as(null, "select * from public.organizations")).rejects.toThrow(RLS);
      await expect(db.as(null, "select * from public.modules")).rejects.toThrow(RLS);
      await expect(db.as(null, "select public.get_workspace()")).rejects.toThrow(RLS);
      await expect(
        db.as(null, "select public.create_organization('brand_company','X Ltda')"),
      ).rejects.toThrow(RLS);
    });

    it("não permite inserir organização diretamente (somente via função)", async () => {
      await expect(
        db.as(u.alice, "insert into public.organizations(organization_type,legal_name) values ('brand_company','Hack Ltda')"),
      ).rejects.toThrow(RLS);
    });

    it("rejeita CNPJ inválido e duplicado", async () => {
      await expect(
        db.as(u.alice, "select public.create_organization('brand_company','Empresa A Ltda',null,'11222333000182')"),
      ).rejects.toThrow(/CNPJ inválido/);
    });

    it("cria organização e torna o criador proprietário", async () => {
      org.A = await db.one(u.alice,
        "select public.create_organization('brand_company','Empresa A Cosméticos Ltda','Empresa A',$1,null,'simples_nacional','sp','São Paulo')",
        [cnpj.A]);
      const ws = await db.as(u.alice, "select * from public.get_workspace()");
      expect(ws).toHaveLength(1);
      expect(ws[0]).toMatchObject({ organization_id: org.A, role: "org_owner", access_via: "member" });
      const st = await db.one(u.alice, "select state from public.organizations where id=$1", [org.A]);
      expect(st).toBe("SP");
      await expect(
        db.as(u.bob, "select public.create_organization('brand_company','Outra',null,$1)", [cnpj.A]),
      ).rejects.toThrow(/Já existe uma organização/);
    });

    it("isola organizações entre clientes", async () => {
      org.B = await db.one(u.bob, "select public.create_organization('brand_company','Empresa B Ltda',null,$1)", [cnpj.B]);
      expect(await db.as(u.alice, "select id from public.organizations where id=$1", [org.B])).toHaveLength(0);
      expect(await db.as(u.bob, "select id from public.organizations where id=$1", [org.A])).toHaveLength(0);
      const upd = await db.as(u.alice, "update public.organizations set trade_name='invadido' where id=$1 returning id", [org.B]);
      expect(upd).toHaveLength(0);
      expect(await db.as(u.alice, "select * from public.get_my_permissions($1)", [org.B])).toHaveLength(0);
      await expect(db.as(u.alice, "select public.get_license_status($1)", [org.B])).rejects.toThrow(/Sem acesso/);
      await expect(db.as(u.alice, "select * from public.get_org_members($1)", [org.B])).rejects.toThrow(/Sem permissão/);
    });

    it("cliente não altera tipo, vínculo ou bloqueio da organização", async () => {
      await expect(
        db.as(u.alice, "update public.organizations set organization_type='controller' where id=$1", [org.A]),
      ).rejects.toThrow(/não podem ser alterados/);
      await expect(
        db.as(u.alice, "update public.organizations set status='blocked' where id=$1", [org.A]),
      ).rejects.toThrow(/apenas pela plataforma/);
    });

    it("trilha de auditoria é gravada e não pode ser alterada pelo cliente", async () => {
      const logs = await db.as(u.alice, "select action, entity_table from public.audit_logs where organization_id=$1", [org.A]);
      expect(logs.some((l) => l.entity_table === "organizations" && l.action === "insert")).toBe(true);
      expect(logs.some((l) => l.entity_table === "organization_members")).toBe(true);
      await expect(
        db.as(u.alice, "insert into public.audit_logs(organization_id,action,entity_table) values ($1,'fake','x')", [org.A]),
      ).rejects.toThrow(RLS);
      await expect(db.as(u.alice, "delete from public.audit_logs")).rejects.toThrow(RLS);
      await expect(db.as(u.alice, "update public.audit_logs set action='x'")).rejects.toThrow(RLS);
      expect(await db.as(u.bob, "select id from public.audit_logs where organization_id=$1", [org.A])).toHaveLength(0);
    });
  });

  // ---------------------------------------------------------------------------
  describe("Fase 0 — licenciamento", () => {
    it("sem assinatura, o módulo BH02 está bloqueado (BH01 é base)", async () => {
      expect(await db.one(u.alice, "select public.has_module_access($1,'BH01')", [org.A])).toBe(true);
      expect(await db.one(u.alice, "select public.has_module_access($1,'BH02')", [org.A])).toBe(false);
      await expect(
        db.as(u.alice, "insert into public.brands(owner_organization_id,name,slug) values ($1,'Marca A','marca-a')", [org.A]),
      ).rejects.toThrow(RLS);
    });

    it("somente administrador da organização inicia o teste", async () => {
      await expect(db.as(u.mallory, "select public.start_plan_trial($1,'START')", [org.A])).rejects.toThrow(/Apenas proprietário/);
      await expect(db.as(u.bob, "select public.start_plan_trial($1,'START')", [org.A])).rejects.toThrow(/Apenas proprietário/);
    });

    it("inicia teste de 7 dias com os módulos do pacote", async () => {
      subA = await db.one(u.alice, "select public.start_plan_trial($1,'START')", [org.A]);
      const [s] = await db.as(u.alice,
        "select status, extract(epoch from trial_ends_at - trial_started_at)/86400 as days, transaction_fee_rate from public.subscriptions where id=$1",
        [subA]);
      expect(s.status).toBe("trialing");
      expect(Number(s.days)).toBe(7);
      expect(Number(s.transaction_fee_rate)).toBe(0);
      expect(await db.one(u.alice, "select public.has_module_access($1,'BH02')", [org.A])).toBe(true);
      expect(await db.one(u.alice, "select public.has_module_access($1,'BH04')", [org.A])).toBe(false);
      const status = await db.one(u.alice, "select public.get_license_status($1)", [org.A]);
      expect(status.source).toBe("own");
      expect(status.subscription.limits).toMatchObject({ users: 3, brands: 1 });
    });

    it("teste gratuito só pode ser usado uma vez (e o CNPJ fica travado)", async () => {
      await expect(db.as(u.alice, "select public.start_plan_trial($1,'BUSINESS')", [org.A])).rejects.toThrow(/apenas uma vez/);
      await expect(
        db.as(u.alice, "update public.organizations set cnpj=$2 where id=$1", [org.A, cnpj.E]),
      ).rejects.toThrow(/CNPJ não pode ser alterado/);
    });

    it("teste exige CNPJ cadastrado", async () => {
      const noCnpj = await db.one(u.bob, "select public.create_organization('salon','Salão Sem CNPJ')");
      await expect(db.as(u.bob, "select public.start_plan_trial($1,'PROFESSIONAL')", [noCnpj])).rejects.toThrow(/CNPJ/);
    });

    it("cliente não altera assinatura, status, preço ou módulos diretamente", async () => {
      await expect(db.as(u.alice, "update public.subscriptions set status='active' where id=$1", [subA])).rejects.toThrow(RLS);
      await expect(
        db.as(u.alice, "update public.subscriptions set trial_ends_at=now()+interval '1 year' where id=$1", [subA]),
      ).rejects.toThrow(RLS);
      await expect(
        db.as(u.alice, "insert into public.subscription_modules(subscription_id,module_code,source) values ($1,'BH16','addon')", [subA]),
      ).rejects.toThrow(RLS);
      await expect(db.as(u.alice, "update public.plans set base_monthly_price=0.01 returning code")).resolves.toHaveLength(0);
    });

    it("módulo avulso exige módulo lançado e preço aprovado", async () => {
      await expect(db.as(u.alice, "select public.request_module_addon($1,'BH04')", [subA])).rejects.toThrow(/em desenvolvimento/);
      await db.sql("update public.modules set is_released=true where code='BH04'");
      await expect(db.as(u.alice, "select public.request_module_addon($1,'BH04')", [subA])).rejects.toThrow(/não foi aprovado/);
    });

    it("módulo avulso usa o preço do catálogo (o cliente não informa preço)", async () => {
      await db.sql("update public.modules set monthly_price=99.90, price_approved=true where code='BH04'");
      await db.as(u.alice, "select public.request_module_addon($1,'BH04')", [subA]);
      const price = await db.one(u.alice,
        "select monthly_price from public.subscription_modules where subscription_id=$1 and module_code='BH04'", [subA]);
      expect(Number(price)).toBe(99.9);
      expect(await db.one(u.alice, "select public.has_module_access($1,'BH04')", [org.A])).toBe(true);
      await expect(
        db.as(u.alice, "select public.request_module_addon($1,'BH05',0)", [subA]),
      ).rejects.toThrow(/does not exist/);
      await expect(db.as(u.bob, "select public.request_module_addon($1,'BH05')", [subA])).rejects.toThrow(/Sem permissão/);
    });

    it("cadastra marca dentro do limite e bloqueia acima do limite contratado", async () => {
      brand1 = await db.one(u.alice,
        "insert into public.brands(owner_organization_id,name,slug,primary_color) values ($1,'Marca A','Marca-A','#aa3366') returning id",
        [org.A]);
      const [b] = await db.as(u.alice, "select slug, primary_color, created_by from public.brands where id=$1", [brand1]);
      expect(b).toMatchObject({ slug: "marca-a", primary_color: "#AA3366", created_by: u.alice });
      await expect(
        db.as(u.alice, "insert into public.brands(owner_organization_id,name,slug) values ($1,'Marca A2','marca-a2')", [org.A]),
      ).rejects.toThrow(/Limite contratado de marcas/);
    });

    it("outro cliente não vê nem altera marcas", async () => {
      expect(await db.as(u.bob, "select id from public.brands where id=$1", [brand1])).toHaveLength(0);
      expect(await db.as(u.bob, "update public.brands set name='x' where id=$1 returning id", [brand1])).toHaveLength(0);
      await expect(
        db.as(u.bob, "insert into public.brands(owner_organization_id,name,slug) values ($1,'Intrusa','intrusa')", [org.A]),
      ).rejects.toThrow(RLS);
    });

    it("a empresa titular da marca não pode ser trocada", async () => {
      await expect(
        db.as(u.alice, "update public.brands set owner_organization_id=$2 where id=$1", [brand1, org.B]),
      ).rejects.toThrow(/titular da marca/);
    });
  });

  // ---------------------------------------------------------------------------
  describe("Fase 1 — usuários, convites e papéis", () => {
    let inviteDave = "";
    it("convida usuários respeitando a hierarquia de papéis", async () => {
      inviteDave = await db.one(u.alice, "select public.invite_member($1,'DAVE@exemplo.com.br','viewer')", [org.A]);
      const inviteGina = await db.one(u.alice, "select public.invite_member($1,'gina@exemplo.com.br','org_admin')", [org.A]);
      await expect(db.as(u.mallory, "select public.respond_invitation($1,true)", [inviteGina])).rejects.toThrow(/não encontrado/);
      await db.as(u.gina, "select public.respond_invitation($1,true)", [inviteGina]);
      expect(await db.one(u.gina, "select public.member_role_in($1)::text", [org.A])).toBe("org_admin");

      await expect(
        db.as(u.gina, "select public.invite_member($1,'x@exemplo.com.br','org_owner')", [org.A]),
      ).rejects.toThrow(/igual ou superior/);
      await expect(
        db.as(u.gina, "select public.invite_member($1,'x@exemplo.com.br','org_admin')", [org.A]),
      ).rejects.toThrow(/igual ou superior/);
    });

    it("aplica o limite contratado de usuários (inclui convites pendentes)", async () => {
      // START: 3 usuários. Ativos: alice, gina. Pendente: dave. Novo convite => 4.
      await expect(
        db.as(u.gina, "select public.invite_member($1,'harry@exemplo.com.br','finance')", [org.A]),
      ).rejects.toThrow(/Limite contratado de usuários/);
    });

    it("aceite exige o e-mail convidado e confirmado", async () => {
      const inviteFrank = await db.one(u.bob, "select public.invite_member($1,'frank@exemplo.com.br','viewer')", [org.B]);
      await expect(db.as(u.frank, "select public.respond_invitation($1,true)", [inviteFrank])).rejects.toThrow(/Confirme seu e-mail/);
      const mine = await db.as(u.dave, "select * from public.get_my_invitations()");
      expect(mine.map((i) => i.invitation_id)).toEqual([inviteDave]);
      daveMember = await db.one(u.dave, "select public.respond_invitation($1,true)", [inviteDave]);
      await expect(db.as(u.dave, "select public.respond_invitation($1,true)", [inviteDave])).rejects.toThrow(/expirado ou já utilizado/);
    });

    it("visualizador lê, mas não altera", async () => {
      expect(await db.as(u.dave, "select id from public.organizations where id=$1", [org.A])).toHaveLength(1);
      expect(await db.as(u.dave, "select id from public.brands where id=$1", [brand1])).toHaveLength(1);
      expect(await db.as(u.dave, "update public.organizations set city='X' where id=$1 returning id", [org.A])).toHaveLength(0);
      expect(await db.as(u.dave, "update public.brands set name='X' where id=$1 returning id", [brand1])).toHaveLength(0);
      await expect(db.as(u.dave, "select * from public.get_org_members($1)", [org.A])).rejects.toThrow(/Sem permissão/);
      expect(await db.as(u.dave, "select id from public.audit_logs where organization_id=$1", [org.A])).toHaveLength(0);
      await expect(db.as(u.dave, "select public.start_plan_trial($1,'START')", [org.A])).rejects.toThrow(/Apenas proprietário/);
    });

    it("administrador não gerencia o proprietário nem a si mesmo", async () => {
      const members = await db.as(u.gina, "select * from public.get_org_members($1)", [org.A]);
      const aliceMember = members.find((m) => m.user_id === u.alice).member_id;
      const ginaMember = members.find((m) => m.user_id === u.gina).member_id;
      await expect(
        db.as(u.gina, "select public.update_member($1,'viewer','active')", [aliceMember]),
      ).rejects.toThrow(/igual ou superior/);
      await expect(db.as(u.gina, "select public.remove_member($1)", [aliceMember])).rejects.toThrow(/igual ou superior/);
      await expect(
        db.as(u.gina, "select public.update_member($1,'viewer','active')", [ginaMember]),
      ).rejects.toThrow(/próprio/);
      await expect(
        db.as(u.alice, "select public.update_member($1,'viewer','active')", [aliceMember]),
      ).rejects.toThrow(/próprio/);
    });

    it("a organização mantém ao menos um proprietário ativo", async () => {
      await expect(
        db.sql("update public.organization_members set role='viewer' where organization_id=$1 and user_id=$2", [org.A, u.alice]),
      ).rejects.toThrow(/proprietário ativo/);
    });

    it("usuário com escopo por marca só vê as marcas atribuídas", async () => {
      await db.sql("update public.license_limits set limit_value=5 where subscription_id=$1 and limit_code='brands'", [subA]);
      brand2 = await db.one(u.alice,
        "insert into public.brands(owner_organization_id,name,slug) values ($1,'Marca B','marca-b') returning id", [org.A]);
      await db.as(u.gina, "select public.update_member($1,'viewer','active',false,$2::uuid[])", [daveMember, [brand1]]);
      const seen = await db.as(u.dave, "select id from public.brands where owner_organization_id=$1", [org.A]);
      expect(seen.map((r) => r.id)).toEqual([brand1]);
      await expect(
        db.as(u.gina, "select public.update_member($1,'viewer','active',false,$2::uuid[])", [daveMember, [org.B]]),
      ).rejects.toThrow(/não pertence/);
      const scopeLog = await db.as(u.alice,
        "select 1 from public.audit_logs where organization_id=$1 and entity_table='member_brand_scopes'", [org.A]);
      expect(scopeLog.length).toBeGreaterThan(0);
    });

    it("usuário removido perde o acesso", async () => {
      await db.as(u.gina, "select public.remove_member($1)", [daveMember]);
      expect(await db.as(u.dave, "select id from public.organizations where id=$1", [org.A])).toHaveLength(0);
      expect(await db.as(u.dave, "select id from public.brands")).toHaveLength(0);
    });
  });

  // ---------------------------------------------------------------------------
  describe("Fase 1 — controladora e empresas vinculadas", () => {
    let grantId = "";

    it("controladora cadastra empresa filha; não permite neto nem terceiros", async () => {
      org.C = await db.one(u.carol, "select public.create_organization('controller','Grupo C Participações Ltda','Grupo C',$1)", [cnpj.C]);
      org.D = await db.one(u.carol,
        "select public.create_organization('brand_company','Marca D Ltda','Marca D',$1,$2)", [cnpj.D, org.C]);
      expect(await db.one(u.carol, "select parent_organization_id from public.organizations where id=$1", [org.D])).toBe(org.C);
      await expect(
        db.as(u.carol, "select public.create_organization('brand_company','Neto Ltda',null,$1,$2)", [cnpj.E, org.D]),
      ).rejects.toThrow(/Somente uma controladora/);
      await expect(
        db.as(u.mallory, "select public.create_organization('brand_company','Intrusa Ltda',null,null,$1)", [org.C]),
      ).rejects.toThrow(/Sem permissão/);
      await expect(
        db.as(u.alice, "select public.create_organization('brand_company','Filha de A',null,null,$1)", [org.A]),
      ).rejects.toThrow(/Somente uma controladora/);
    });

    it("membro da controladora não acessa a filha sem concessão", async () => {
      const inv = await db.one(u.carol, "select public.invite_member($1,'ivan@exemplo.com.br','org_admin')", [org.C]);
      await db.as(u.ivan, "select public.respond_invitation($1,true)", [inv]);
      expect(await db.as(u.ivan, "select id from public.organizations where id=$1", [org.D])).toHaveLength(0);
      const overview = await db.as(u.ivan, "select * from public.get_controller_overview($1)", [org.C]);
      expect(overview).toHaveLength(1);
      expect(overview[0].access_level).toBeNull();
      expect(overview[0].brand_count).toBeNull();
    });

    it("controladora não pode se autoconceder acesso", async () => {
      await expect(
        db.as(u.ivan, "select public.grant_controller_access($1,'manage')", [org.D]),
      ).rejects.toThrow(/Somente administradores da própria empresa/);
    });

    it("concessão de leitura: controladora consulta, mas não altera", async () => {
      grantId = await db.one(u.carol, "select public.grant_controller_access($1,'read',null,null,'Consolidação mensal')", [org.D]);
      expect(await db.as(u.ivan, "select id from public.organizations where id=$1", [org.D])).toHaveLength(1);
      const ws = await db.as(u.ivan, "select organization_id, access_via, access_level from public.get_workspace()");
      expect(ws).toContainEqual({ organization_id: org.D, access_via: "controller", access_level: "read" });
      expect(await db.as(u.ivan, "update public.organizations set city='X' where id=$1 returning id", [org.D])).toHaveLength(0);
    });

    it("concessão de gestão permite alterar dados, mas nunca usuários, concessões ou licença", async () => {
      grantId = await db.one(u.carol, "select public.grant_controller_access($1,'manage')", [org.D]);
      expect(
        await db.as(u.ivan, "update public.organizations set city='Campinas' where id=$1 returning id", [org.D]),
      ).toHaveLength(1);
      await expect(
        db.as(u.ivan, "select public.invite_member($1,'z@exemplo.com.br','viewer')", [org.D]),
      ).rejects.toThrow(/Sem permissão/);
      await expect(db.as(u.ivan, "select public.start_plan_trial($1,'START')", [org.D])).rejects.toThrow(/Apenas proprietário/);
      const perms = await db.as(u.ivan, "select resource, action::text from public.get_my_permissions($1)", [org.D]);
      expect(perms).toContainEqual({ resource: "members", action: "read" });
      expect(perms).not.toContainEqual({ resource: "members", action: "create" });
    });

    it("concessão limitada a recursos específicos", async () => {
      grantId = await db.one(u.carol, "select public.grant_controller_access($1,'read',array['organizations'])", [org.D]);
      expect(await db.one(u.ivan, "select public.has_org_permission($1,'organizations','read')", [org.D])).toBe(true);
      expect(await db.one(u.ivan, "select public.has_org_permission($1,'audit','read')", [org.D])).toBe(false);
      await expect(
        db.as(u.carol, "select public.grant_controller_access($1,'read',array['inexistente'])", [org.D]),
      ).rejects.toThrow(/Recurso de permissão inválido/);
    });

    it("concessão expirada ou revogada encerra o acesso", async () => {
      await db.sql(
        "update public.controller_access_grants set valid_from=now()-interval '2 days', valid_until=now()-interval '1 day' where id=$1",
        [grantId]);
      expect(await db.as(u.ivan, "select id from public.organizations where id=$1", [org.D])).toHaveLength(0);
      await db.sql("update public.controller_access_grants set valid_until=null where id=$1", [grantId]);
      expect(await db.as(u.ivan, "select id from public.organizations where id=$1", [org.D])).toHaveLength(1);
      await db.as(u.ivan, "select public.revoke_controller_access($1)", [grantId]);
      expect(await db.as(u.ivan, "select id from public.organizations where id=$1", [org.D])).toHaveLength(0);
    });

    it("contrato da controladora cobre as empresas filhas", async () => {
      expect(await db.one(u.carol, "select public.has_module_access($1,'BH02')", [org.D])).toBe(false);
      await db.as(u.carol, "select public.start_plan_trial($1,'ENTERPRISE')", [org.C]);
      expect(await db.one(u.carol, "select public.has_module_access($1,'BH02')", [org.D])).toBe(true);
      const st = await db.one(u.carol, "select public.get_license_status($1)", [org.D]);
      expect(st.source).toBe("controller");
      await expect(db.as(u.carol, "select public.start_plan_trial($1,'START')", [org.D])).rejects.toThrow(/coberta pelo contrato/);
      await db.as(u.carol,
        "insert into public.brands(owner_organization_id,name,slug) values ($1,'Marca D','marca-d')", [org.D]);
    });
  });

  // ---------------------------------------------------------------------------
  describe("Fase 0 — ciclo da assinatura e backoffice", () => {
    it("teste expirado bloqueia o módulo (dados continuam legíveis)", async () => {
      await db.sql(
        "update public.subscriptions set trial_started_at=now()-interval '8 days', trial_ends_at=now()-interval '1 day' where id=$1",
        [subA]);
      expect(await db.one(u.alice, "select public.has_module_access($1,'BH02')", [org.A])).toBe(false);
      expect(await db.as(u.alice, "select id from public.brands where id=$1", [brand1])).toHaveLength(1);
      expect(await db.as(u.alice, "update public.brands set name='Nova' where id=$1 returning id", [brand1])).toHaveLength(0);
      expect(Number(await db.sql("select public.refresh_subscription_statuses() as n").then((r) => r[0].n))).toBeGreaterThan(0);
      expect(await db.one(u.alice, "select status::text from public.subscriptions where id=$1", [subA])).toBe("expired");
      await expect(db.as(u.alice, "select public.refresh_subscription_statuses()")).rejects.toThrow(/restrita à plataforma/);
    });

    it("administrador da plataforma não acessa dados operacionais dos clientes", async () => {
      await db.sql("insert into public.platform_admins(user_id,display_name) values ($1,'Erin')", [u.erin]);
      expect(await db.as(u.erin, "select id from public.brands")).toHaveLength(0);
      expect(await db.as(u.erin, "select id from public.organization_members")).toHaveLength(0);
      expect((await db.as(u.erin, "select id from public.subscriptions")).length).toBeGreaterThanOrEqual(2);
    });

    it("ativação exige preço aprovado e cria contrato de 12 meses com cobrança mensal", async () => {
      await expect(db.as(u.alice, "select public.platform_activate_subscription($1)", [subA])).rejects.toThrow(/restrita à plataforma/);
      await expect(db.as(u.erin, "select public.platform_activate_subscription($1)", [subA])).rejects.toThrow(/não foi aprovado/);
      await expect(
        db.as(u.erin, "update public.plans set transaction_fee_rate=0.05 where code='START'"),
      ).rejects.toThrow(/check constraint/);
      await db.as(u.erin, "update public.plans set base_monthly_price=249, price_approved=true where code='START'");
      await db.as(u.erin, "select public.platform_activate_subscription($1)", [subA]);
      const [s] = await db.as(u.alice,
        "select status::text, (contract_ends_at = contract_started_at + interval '12 months') as annual, next_billing_date - current_period_start as cycle, monthly_base_price, public.subscription_monthly_total(id) as total from public.subscriptions where id=$1",
        [subA]);
      expect(s.status).toBe("active");
      expect(s.annual).toBe(true);
      expect(Number(s.cycle)).toBeGreaterThanOrEqual(28);
      expect(Number(s.monthly_base_price)).toBe(249);
      expect(Number(s.total)).toBeCloseTo(348.9);
      expect(await db.one(u.alice, "select public.has_module_access($1,'BH02')", [org.A])).toBe(true);
    });

    it("cancelamento de avulso em contrato ativo vale até o fim do contrato anual", async () => {
      await db.as(u.alice, "select public.cancel_module_addon($1,'BH04')", [subA]);
      const [m] = await db.as(u.alice,
        "select sm.status, sm.ends_at = s.contract_ends_at as at_end from public.subscription_modules sm join public.subscriptions s on s.id=sm.subscription_id where sm.subscription_id=$1 and sm.module_code='BH04'",
        [subA]);
      expect(m).toMatchObject({ status: "scheduled_cancel", at_end: true });
      expect(await db.one(u.alice, "select public.has_module_access($1,'BH04')", [org.A])).toBe(true);
    });

    it("suspensão pela plataforma bloqueia os módulos", async () => {
      await db.as(u.erin, "select public.platform_set_subscription_status($1,'suspended','Inadimplência')", [subA]);
      expect(await db.one(u.alice, "select public.has_module_access($1,'BH02')", [org.A])).toBe(false);
      const ev = await db.as(u.alice, "select event_type from public.subscription_events where subscription_id=$1 order by created_at", [subA]);
      expect(ev.map((e) => e.event_type)).toEqual(
        expect.arrayContaining(["trial_started", "module_added", "contract_activated", "status_changed"]));
    });
  });
});
