import { useCallback, useEffect, useRef, useState } from "react";
import { backend } from "./backend.js";

// Lê uma tabela e (opcionalmente) recarrega sozinho quando ela muda.
export function useLista(tabela, opcoes, { ouvir, desligado } = {}) {
  const [dados, setDados] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const chave = JSON.stringify([tabela, opcoes]);
  const ultimo = useRef(0);

  const recarregar = useCallback(async () => {
    if (desligado) return;
    const n = ++ultimo.current;
    try {
      const r = await backend.listar(tabela, opcoes);
      if (n === ultimo.current) setDados(r);
    } catch (e) {
      console.error(tabela, e);
    } finally {
      if (n === ultimo.current) setCarregando(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave, desligado]);

  useEffect(() => {
    setCarregando(true);
    recarregar();
  }, [recarregar]);

  useEffect(() => {
    if (ouvir === undefined || desligado) return;
    let t;
    const off = backend.ouvir(tabela, ouvir, () => {
      clearTimeout(t);
      t = setTimeout(recarregar, 150);
    });
    return () => {
      clearTimeout(t);
      off();
    };
  }, [tabela, ouvir, recarregar, desligado]);

  return [dados, carregando, recarregar, setDados];
}
