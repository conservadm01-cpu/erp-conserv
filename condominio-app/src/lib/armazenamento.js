// localStorage com reserva em memória: em navegadores que bloqueiam o
// armazenamento (modo privado, páginas incorporadas) o app continua funcionando,
// só não guarda os dados ao recarregar.
const memoria = new Map();
let disponivel = true;
try {
  const k = "__teste__";
  window.localStorage.setItem(k, "1");
  window.localStorage.removeItem(k);
} catch {
  disponivel = false;
}

export const armazenamento = {
  persistente: disponivel,
  getItem(k) {
    if (disponivel) try { return window.localStorage.getItem(k); } catch {}
    return memoria.has(k) ? memoria.get(k) : null;
  },
  setItem(k, v) {
    if (disponivel) try { window.localStorage.setItem(k, v); return; } catch {}
    memoria.set(k, String(v));
  },
  removeItem(k) {
    if (disponivel) try { window.localStorage.removeItem(k); } catch {}
    memoria.delete(k);
  },
};
