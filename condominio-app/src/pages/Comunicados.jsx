import React, { useState } from "react";
import { Megaphone, Pin, Plus, Trash2, Send } from "lucide-react";
import { backend } from "../lib/backend.js";
import { useApp } from "../lib/contexto.js";
import { useLista } from "../lib/hooks.js";
import { fmtDataHora } from "../lib/util.js";
import { Botao, Cabecalho, Campo, Carregando, Modal, Vazio, useAcao, useAviso, confirmar } from "../components/ui.jsx";

export default function Comunicados() {
  const { condo, ehGestor, nome } = useApp();
  const [lista, carregando, recarregar] = useLista("comunicados", { where: [["condominio_id", "eq", condo.id]], order: ["criado_em", "desc"] }, { ouvir: condo.id });
  const [novo, setNovo] = useState(false);
  const [rodar] = useAcao();
  const ordenada = [...lista].sort((a, b) => b.fixado - a.fixado);

  return (
    <div className="pagina">
      <Cabecalho titulo="Comunicados" sub="Avisos oficiais da gestão do condomínio">
        {ehGestor && <Botao icone={Plus} onClick={() => setNovo(true)}>Novo comunicado</Botao>}
      </Cabecalho>
      {carregando ? <Carregando /> : ordenada.length === 0 ? (
        <Vazio icone={Megaphone} titulo="Nenhum comunicado publicado" />
      ) : (
        <div className="pilha">
          {ordenada.map((c) => (
            <article key={c.id} className={`cartao comunicado ${c.fixado ? "fixado" : ""}`}>
              <div className="cartao-topo">
                <h2>{c.fixado && <Pin size={16} />} {c.titulo}</h2>
                {ehGestor && (
                  <div className="acoes-linha">
                    <button className="icone-btn" title={c.fixado ? "Desafixar" : "Fixar no topo"} onClick={() => rodar(() => backend.atualizar("comunicados", c.id, { fixado: !c.fixado }).then(recarregar))}><Pin size={16} /></button>
                    <button className="icone-btn perigo" title="Apagar" onClick={() => confirmar("Apagar este comunicado?").then((ok) => ok && (rodar(() => backend.remover("comunicados", c.id).then(recarregar), "Comunicado apagado.")))}><Trash2 size={16} /></button>
                  </div>
                )}
              </div>
              <p className="texto-longo">{c.corpo}</p>
              <small className="sub">{nome(c.autor_id)} · {fmtDataHora(c.criado_em)}</small>
            </article>
          ))}
        </div>
      )}
      <NovoComunicado aberto={novo} aoFechar={() => setNovo(false)} aoSalvar={recarregar} />
    </div>
  );
}

function NovoComunicado({ aberto, aoFechar, aoSalvar }) {
  const { condo, temWhatsapp } = useApp();
  const avisar = useAviso();
  const [f, setF] = useState({ titulo: "", corpo: "", fixado: false, whatsapp: true });
  const [rodar, ocupado] = useAcao();
  async function salvar() {
    if (!f.titulo.trim() || !f.corpo.trim()) return avisar("Preencha título e texto.", "erro");
    await rodar(async () => {
      const c = await backend.inserir("comunicados", { condominio_id: condo.id, titulo: f.titulo.trim(), corpo: f.corpo.trim(), fixado: f.fixado });
      if (f.whatsapp && temWhatsapp) {
        try {
          const r = await backend.notificarWhatsApp({ tipo: "comunicado", id: c.id });
          avisar(`Comunicado publicado e enviado para ${r?.enviados ?? 0} WhatsApp${r?.simulado ? " (simulado)" : ""}.`);
        } catch (e) {
          avisar("Comunicado publicado, mas o envio pelo WhatsApp falhou: " + (e.message || e), "erro");
        }
      } else avisar("Comunicado publicado.");
      setF({ titulo: "", corpo: "", fixado: false, whatsapp: true });
      aoSalvar();
      aoFechar();
    });
  }
  return (
    <Modal titulo="Novo comunicado" aberto={aberto} aoFechar={aoFechar} rodape={<Botao icone={Send} carregando={ocupado} onClick={salvar}>Publicar</Botao>}>
      <Campo rotulo="Título"><input value={f.titulo} onChange={(e) => setF({ ...f, titulo: e.target.value })} /></Campo>
      <Campo rotulo="Texto"><textarea rows={7} value={f.corpo} onChange={(e) => setF({ ...f, corpo: e.target.value })} /></Campo>
      <label className="check"><input type="checkbox" checked={f.fixado} onChange={(e) => setF({ ...f, fixado: e.target.checked })} /> Fixar no topo</label>
      {temWhatsapp && <label className="check"><input type="checkbox" checked={f.whatsapp} onChange={(e) => setF({ ...f, whatsapp: e.target.checked })} /> Enviar também no WhatsApp de quem autorizou</label>}
    </Modal>
  );
}
