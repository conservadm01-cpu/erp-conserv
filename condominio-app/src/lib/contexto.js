import { createContext, useContext } from "react";

// Estado global do usuário logado e do condomínio selecionado.
export const AppCtx = createContext(null);
export const useApp = () => useContext(AppCtx);
