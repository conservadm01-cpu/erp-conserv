import React, { useEffect, useRef, useState } from "react";
import { Eye, EyeOff, Maximize2, Pencil, Plus, Trash2, Video, VideoOff, ShieldAlert } from "lucide-react";
import { backend } from "../lib/backend.js";
import { useApp } from "../lib/contexto.js";
import { useLista } from "../lib/hooks.js";
import { Botao, Cabecalho, Campo, Carregando, Modal, Selo, Vazio, useAcao, confirmar } from "../components/ui.jsx";

const TIPOS = {
  hls: "Vídeo ao vivo HLS (.m3u8)",
  mjpeg: "Vídeo MJPEG (http…/video.mjpg)",
  imagem: "Foto atualizada (snapshot JPG)",
  embed: "Página do DVR / nuvem (iframe)",
};

export default function Cameras() {
  const { condo, ehGestor, ehEquipe } = useApp();
  const [cams, carregando, recarregar] = useLista("cameras", { where: [["condominio_id", "eq", condo.id]], order: ["ordem", "asc"] });
  const [edit, setEdit] = useState(null);
  const [tela, setTela] = useState(null);
  const [colunas, setColunas] = useState(2);
  const [rodar] = useAcao();

  // O RLS já filtra no servidor; repetimos aqui para o modo demonstração.
  const visiveis = cams.filter((c) => ehEquipe || (c.visivel_moradores && c.ativa));

  return (
    <div className="pagina">
      <Cabecalho titulo="Câmeras" sub={ehEquipe ? "Monitoramento do condomínio" : "Câmeras liberadas pela gestão para os moradores"}>
        <div className="segmentado pequeno">
          {[1, 2, 3].map((n) => <button key={n} className={colunas === n ? "ativo" : ""} onClick={() => setColunas(n)}>{n}×</button>)}
        </div>
        {ehGestor && <Botao icone={Plus} onClick={() => setEdit({})}>Adicionar câmera</Botao>}
      </Cabecalho>

      {ehGestor && (
        <div className="alerta alerta-info">
          <ShieldAlert size={16} />
          <span>Moradores só veem as câmeras marcadas como <strong>visíveis para moradores</strong>. Portaria e gestão veem todas. Pela LGPD, evite liberar câmeras que filmem portas de unidades.</span>
        </div>
      )}

      {carregando ? <Carregando /> : visiveis.length === 0 ? (
        <Vazio icone={VideoOff} titulo="Nenhuma câmera disponível">{ehGestor ? "Adicione as câmeras do condomínio." : "A gestão ainda não liberou câmeras para moradores."}</Vazio>
      ) : (
        <div className="grade-cameras" style={{ "--cols": colunas }}>
          {visiveis.map((c) => (
            <div key={c.id} className={`camera ${c.ativa ? "" : "inativa"}`}>
              <Player cam={c} />
              <div className="camera-barra">
                <div>
                  <strong>{c.nome}</strong>
                  {c.local && <small>{c.local}</small>}
                </div>
                <div className="acoes-linha">
                  {ehEquipe && (c.visivel_moradores ? <Selo cor="verde"><Eye size={11} /> moradores</Selo> : <Selo><EyeOff size={11} /> só equipe</Selo>)}
                  <button className="icone-btn" title="Tela cheia" onClick={() => setTela(c)}><Maximize2 size={16} /></button>
                  {ehGestor && <>
                    <button className="icone-btn" title="Editar" onClick={() => setEdit(c)}><Pencil size={16} /></button>
                    <button className="icone-btn perigo" title="Remover" onClick={() => confirmar(`Remover a câmera "${c.nome}"?`).then((ok) => ok && (rodar(() => backend.remover("cameras", c.id).then(recarregar), "Câmera removida.")))}><Trash2 size={16} /></button>
                  </>}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {edit && <EditarCamera cam={edit} aoFechar={() => setEdit(null)} aoSalvar={recarregar} proximaOrdem={cams.length + 1} />}
      {tela && (
        <Modal titulo={tela.nome} aberto largo aoFechar={() => setTela(null)}>
          <div className="camera camera-grande"><Player cam={tela} /></div>
        </Modal>
      )}
    </div>
  );
}

function Player({ cam }) {
  const video = useRef(null);
  const [erro, setErro] = useState(false);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    setErro(false);
    if (cam.tipo !== "hls" || !cam.ativa) return;
    const v = video.current;
    let hls;
    let vivo = true;
    if (v.canPlayType("application/vnd.apple.mpegurl")) {
      v.src = cam.url; // Safari/iPhone tocam HLS nativamente
    } else {
      import("hls.js").then(({ default: Hls }) => {
        if (!vivo) return;
        if (!Hls.isSupported()) return setErro(true);
        hls = new Hls({ liveDurationInfinity: true, lowLatencyMode: true });
        hls.on(Hls.Events.ERROR, (_, d) => d.fatal && setErro(true));
        hls.loadSource(cam.url);
        hls.attachMedia(v);
      });
    }
    return () => {
      vivo = false;
      hls?.destroy();
    };
  }, [cam.url, cam.tipo, cam.ativa]);

  // Snapshot: recarrega a imagem a cada 5 s.
  useEffect(() => {
    if (cam.tipo !== "imagem" || !cam.ativa) return;
    const t = setInterval(() => setTick((x) => x + 1), 5000);
    return () => clearInterval(t);
  }, [cam.tipo, cam.ativa]);

  if (!cam.ativa) return <div className="camera-tela off"><VideoOff /> Câmera desativada</div>;
  if (erro) return <div className="camera-tela off"><VideoOff /> Sem sinal</div>;
  const sep = cam.url.includes("?") ? "&" : "?";
  return (
    <div className="camera-tela">
      {cam.tipo === "hls" && <video ref={video} muted autoPlay playsInline controls />}
      {cam.tipo === "mjpeg" && <img src={cam.url} alt={cam.nome} onError={() => setErro(true)} />}
      {cam.tipo === "imagem" && <img src={`${cam.url}${sep}t=${tick}`} alt={cam.nome} onError={() => setErro(true)} />}
      {cam.tipo === "embed" && <iframe src={cam.url} title={cam.nome} allow="autoplay; fullscreen" referrerPolicy="no-referrer" />}
      <span className="ao-vivo"><Video size={11} /> {cam.tipo === "imagem" ? "atualiza a cada 5 s" : "ao vivo"}</span>
    </div>
  );
}

function EditarCamera({ cam, aoFechar, aoSalvar, proximaOrdem }) {
  const { condo } = useApp();
  const [f, setF] = useState({ nome: "", local: "", tipo: "hls", url: "", visivel_moradores: false, ativa: true, ordem: proximaOrdem, ...cam });
  const [rodar, ocupado] = useAcao();
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value });
  async function salvar() {
    const dados = { nome: f.nome.trim(), local: f.local || null, tipo: f.tipo, url: f.url.trim(), visivel_moradores: f.visivel_moradores, ativa: f.ativa, ordem: Number(f.ordem) || 0 };
    const ok = await rodar(async () => {
      if (!dados.nome || !dados.url) throw new Error("Informe nome e endereço da câmera.");
      if (!/^https:\/\//i.test(dados.url)) throw new Error("Use um endereço https:// (navegadores bloqueiam vídeo http em sites seguros).");
      if (cam.id) await backend.atualizar("cameras", cam.id, dados);
      else await backend.inserir("cameras", { ...dados, condominio_id: condo.id });
      return true;
    }, "Câmera salva.");
    if (ok) { aoSalvar(); aoFechar(); }
  }
  return (
    <Modal titulo={cam.id ? "Editar câmera" : "Adicionar câmera"} aberto aoFechar={aoFechar} rodape={<Botao carregando={ocupado} onClick={salvar}>Salvar</Botao>}>
      <div className="linha">
        <Campo rotulo="Nome" className="cresce"><input value={f.nome} onChange={set("nome")} placeholder="Portaria — entrada" /></Campo>
        <Campo rotulo="Local"><input value={f.local || ""} onChange={set("local")} placeholder="Térreo" /></Campo>
      </div>
      <Campo rotulo="Tipo de transmissão"><select value={f.tipo} onChange={set("tipo")}>{Object.entries(TIPOS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Campo>
      <Campo rotulo="Endereço (URL)" dica="Câmeras IP/DVR usam RTSP, que o navegador não abre. Converta para HLS com um gateway (MediaMTX, go2rtc) ou use o link de compartilhamento da nuvem do fabricante. Veja o README.">
        <input value={f.url} onChange={set("url")} placeholder="https://cameras.seucondominio.com.br/portaria/index.m3u8" />
      </Campo>
      <label className="check"><input type="checkbox" checked={f.visivel_moradores} onChange={set("visivel_moradores")} /> Visível para os moradores</label>
      <label className="check"><input type="checkbox" checked={f.ativa} onChange={set("ativa")} /> Câmera ativa</label>
    </Modal>
  );
}
