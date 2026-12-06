import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App.jsx";
import { AvisoProvider } from "./components/ui.jsx";
import "./styles.css";

// Instalação como app (PWA). Em páginas incorporadas o navegador não permite; ignoramos.
window.addEventListener("load", () => {
  try {
    if (window.top === window) navigator.serviceWorker?.register("sw.js").catch(() => {});
  } catch {}
});

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <AvisoProvider>
      <App />
    </AvisoProvider>
  </React.StrictMode>
);
