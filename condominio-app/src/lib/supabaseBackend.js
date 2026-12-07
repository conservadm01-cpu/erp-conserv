import { createClient } from "@supabase/supabase-js";

// Implementação real: Supabase Auth + Postgres com RLS + Realtime + Storage.
export function criarBackendSupabase(url, chave) {
  const sb = createClient(url, chave, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
  });

  const ok = ({ data, error }) => {
    if (error) throw error;
    return data;
  };

  function aplicarFiltros(q, where = []) {
    for (const [col, op, val] of where) {
      if (op === "in") q = q.in(col, val);
      else if (op === "is") q = q.is(col, val);
      else q = q[op](col, val); // eq, neq, gt, gte, lt, lte
    }
    return q;
  }

  return {
    modo: "supabase",
    auth: {
      async usuario() {
        const { data } = await sb.auth.getSession();
        const u = data.session?.user;
        return u ? { id: u.id, email: u.email } : null;
      },
      async entrar(email, senha) {
        const d = ok(await sb.auth.signInWithPassword({ email: email.trim(), password: senha }));
        return { id: d.user.id, email: d.user.email };
      },
      async cadastrar({ email, senha, ...meta }) {
        const d = ok(
          await sb.auth.signUp({
            email: email.trim(),
            password: senha,
            options: { data: meta, emailRedirectTo: window.location.origin },
          })
        );
        // Se o projeto exige confirmação de e-mail, não há sessão ainda.
        return { precisaConfirmar: !d.session };
      },
      async sair() {
        await sb.auth.signOut();
      },
      async recuperarSenha(email) {
        ok(await sb.auth.resetPasswordForEmail(email.trim(), { redirectTo: window.location.origin }));
      },
      async trocarSenha(senha) {
        ok(await sb.auth.updateUser({ password: senha }));
      },
      aoMudar(cb) {
        const { data } = sb.auth.onAuthStateChange((evento, sessao) => {
          const u = sessao?.user;
          cb(evento, u ? { id: u.id, email: u.email } : null);
        });
        return () => data.subscription.unsubscribe();
      },
    },

    async listar(tabela, { where, order, limit } = {}) {
      let q = aplicarFiltros(sb.from(tabela).select("*"), where);
      if (order) q = q.order(order[0], { ascending: order[1] !== "desc" });
      if (limit) q = q.limit(limit);
      return ok(await q);
    },
    async inserir(tabela, linha) {
      const linhas = ok(await sb.from(tabela).insert(linha).select());
      return Array.isArray(linha) ? linhas : linhas[0];
    },
    async atualizar(tabela, id, patch, chave = "id") {
      const linhas = ok(await sb.from(tabela).update(patch).eq(chave, id).select());
      if (!linhas.length) throw new Error("Você não tem permissão para alterar este registro.");
      return linhas[0];
    },
    async remover(tabela, id, chave = "id") {
      ok(await sb.from(tabela).delete().eq(chave, id));
    },
    async rpc(nome, args) {
      return ok(await sb.rpc(nome, args));
    },
    async enviarArquivo(arquivo, userId) {
      const ext = (arquivo.name.split(".").pop() || "jpg").toLowerCase();
      const caminho = `${userId}/${crypto.randomUUID()}.${ext}`;
      ok(await sb.storage.from("arquivos").upload(caminho, arquivo, { contentType: arquivo.type }));
      return sb.storage.from("arquivos").getPublicUrl(caminho).data.publicUrl;
    },
    // Arquivos privados: "privado" (Minha pasta) e "rostos" (fotos de identificação).
    // Guardados como "<bucket>:<caminho>"; abertos com link assinado de 5 minutos.
    async enviarArquivoPrivado(arquivo, userId, bucket = "privado") {
      const ext = (arquivo.name?.split(".").pop() || "bin").toLowerCase();
      const caminho = `${userId}/${crypto.randomUUID()}.${ext}`;
      ok(await sb.storage.from(bucket).upload(caminho, arquivo, { contentType: arquivo.type }));
      return `${bucket}:${caminho}`;
    },
    async urlArquivo(ref) {
      const m = ref?.match(/^(privado|rostos):(.+)$/);
      if (!m) return ref;
      const { data, error } = await sb.storage.from(m[1]).createSignedUrl(m[2], 300);
      if (error) throw error;
      return data.signedUrl;
    },
    async apagarArquivoPrivado(ref) {
      const m = ref?.match(/^(privado|rostos):(.+)$/);
      if (m) await sb.storage.from(m[1]).remove([m[2]]);
    },
    // Avisa quando a tabela muda (o RLS garante que só chegam linhas visíveis).
    ouvir(tabela, condominioId, cb) {
      const canal = sb
        .channel(`rt-${tabela}-${condominioId || "todos"}-${Math.random().toString(36).slice(2)}`)
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: tabela,
            ...(condominioId ? { filter: `condominio_id=eq.${condominioId}` } : {}),
          },
          (p) => cb(p.eventType, p.new, p.old)
        )
        .subscribe();
      return () => sb.removeChannel(canal);
    },
    // Chama uma Edge Function (ex.: "cobranca") e traz a mensagem de erro dela.
    async funcao(nome, corpo) {
      const { data, error } = await sb.functions.invoke(nome, { body: corpo });
      if (error) {
        let msg = error.message;
        try { const d = await error.context?.json(); if (d?.erro) msg = d.erro; } catch {}
        throw new Error(msg);
      }
      return data;
    },
    async notificarWhatsApp(payload) {
      const { data, error } = await sb.functions.invoke("whatsapp-notify", { body: payload });
      if (error) throw error;
      return data;
    },
  };
}
