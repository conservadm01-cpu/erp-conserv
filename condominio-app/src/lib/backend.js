import { criarBackendSupabase } from "./supabaseBackend.js";
import { criarBackendDemo } from "./demoBackend.js";

const url = import.meta.env.VITE_SUPABASE_URL;
const chave = import.meta.env.VITE_SUPABASE_ANON_KEY;
const configurado = url && chave && !url.includes("SEU-PROJETO");

// Sem Supabase configurado, o app abre em modo demonstração.
export const backend = configurado ? criarBackendSupabase(url, chave) : criarBackendDemo();
