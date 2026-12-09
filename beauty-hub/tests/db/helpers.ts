import { Client, Pool } from "pg";
import { readFileSync, readdirSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { cnpjCheckDigits } from "@/lib/validation";

export const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
const ROOT = fileURLToPath(new URL("../..", import.meta.url));
const TEST_DB = "beauty_hub_test";

/** Recria o banco de teste e aplica o shim do Supabase + todas as migrations em ordem. */
export async function createTestDatabase(): Promise<Db> {
  if (!TEST_DATABASE_URL) throw new Error("Defina TEST_DATABASE_URL.");
  const admin = new Client({ connectionString: TEST_DATABASE_URL });
  await admin.connect();
  await admin.query(`drop database if exists ${TEST_DB} with (force)`);
  await admin.query(`create database ${TEST_DB}`);
  await admin.end();

  const url = new URL(TEST_DATABASE_URL);
  url.pathname = `/${TEST_DB}`;
  const pool = new Pool({ connectionString: url.toString(), max: 4 });
  await pool.query(readFileSync(join(ROOT, "tests/db/supabase-shim.sql"), "utf8"));
  const dir = join(ROOT, "supabase/migrations");
  for (const file of readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) {
    try {
      await pool.query(readFileSync(join(dir, file), "utf8"));
    } catch (e) {
      throw new Error(`Falha ao aplicar ${file}: ${(e as Error).message}`);
    }
  }
  return new Db(pool);
}

let cnpjSeq = 0;
/** CNPJ numérico válido e único para os testes. */
export function nextCnpj(): string {
  cnpjSeq += 1;
  const base = `${String(10000000 + cnpjSeq * 7919).slice(0, 8)}0001`;
  return base + cnpjCheckDigits(base);
}

export class Db {
  constructor(public pool: Pool) {}

  async close() {
    await this.pool.end();
  }

  /** Consulta como superusuário (equivalente ao service role / SQL Editor). */
  async sql<T = any>(text: string, params: unknown[] = []): Promise<T[]> {
    return (await this.pool.query(text, params)).rows as T[];
  }

  async createUser(email: string, opts: { confirmed?: boolean; name?: string } = {}): Promise<string> {
    const id = randomUUID();
    await this.sql(
      "insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data) values ($1,$2,$3,$4)",
      [id, email, opts.confirmed === false ? null : new Date(), { full_name: opts.name ?? email.split("@")[0] }],
    );
    return id;
  }

  /** Executa como usuário autenticado (uid) ou anônimo (null), com RLS ativa. */
  async as<T = any>(uid: string | null, text: string, params: unknown[] = []): Promise<T[]> {
    const client = await this.pool.connect();
    try {
      await client.query("begin");
      await client.query(`set local role ${uid ? "authenticated" : "anon"}`);
      await client.query("select set_config('request.jwt.claims', $1, true)", [
        JSON.stringify(uid ? { sub: uid, role: "authenticated" } : { role: "anon" }),
      ]);
      const res = await client.query(text, params);
      await client.query("commit");
      return res.rows as T[];
    } catch (e) {
      await client.query("rollback");
      throw e;
    } finally {
      client.release();
    }
  }

  /** Retorna um único valor escalar. */
  async one<T = any>(uid: string | null, text: string, params: unknown[] = []): Promise<T> {
    const rows = await this.as(uid, text, params);
    const row = rows[0] ?? {};
    return Object.values(row)[0] as T;
  }
}
