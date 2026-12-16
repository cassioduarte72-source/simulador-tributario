import { useState } from "react";
import { carregarRascunho } from "./armazen";
import { CadastroForm } from "./CadastroForm";
import { obterFicha } from "./profissoes";
import "./pagina.css";

function idInicial(): string {
  const query = new URLSearchParams(window.location.search).get("profissao");
  if (query && obterFicha(query)) return query;
  const fisicas = carregarRascunho("educacao-fisica");
  const odonto = carregarRascunho("dentista");
  if (fisicas && odonto) return fisicas.atualizadoEm >= odonto.atualizadoEm ? "educacao-fisica" : "dentista";
  return fisicas?.profissaoId ?? odonto?.profissaoId ?? "educacao-fisica";
}

export function CadastroPage() {
  const [profissaoId, setProfissaoId] = useState(idInicial);
  return (
    <CadastroForm
      profissaoId={profissaoId}
      extracaoUrl={import.meta.env.VITE_FOCO_EXTRACAO_URL}
      cadastroUrl={import.meta.env.VITE_FOCO_CADASTRO_URL}
      onTrocarProfissao={(id) => {
        const url = new URL(window.location.href);
        url.searchParams.set("profissao", id);
        window.history.replaceState(null, "", url);
        setProfissaoId(id);
      }}
    />
  );
}
