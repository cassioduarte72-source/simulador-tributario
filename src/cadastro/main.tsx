import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { CadastroPage } from "./CadastroPage";

const root = document.getElementById("root");
if (!root) throw new Error("Elemento #root não encontrado.");

createRoot(root).render(
  <StrictMode>
    <CadastroPage />
  </StrictMode>,
);
