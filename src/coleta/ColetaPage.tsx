import { previaDoSimulador } from "./mapToSimulation";
import { ColetaForm } from "./ColetaForm";
import { obterProfissao } from "./profissoes";
import "./ColetaForm.css";
import "./pagina.css";

export function ColetaPage() {
  const id = new URLSearchParams(window.location.search).get("profissao") ?? "educacao-fisica";
  const profissao = obterProfissao(id);

  if (!profissao) {
    return (
      <main className="foco-coleta">
        <div className="miolo">
          <p className="marca">Foco Contabilidade Digital</p>
          <h1>Esta profissão ainda não está no formulário</h1>
          <p className="apoio">
            O primeiro caso é o profissional de educação física. Médico e criador de conteúdo entram depois, na mesma estrutura.
          </p>
          <p className="nota-interna">
            <a href="coleta.html">Abrir o formulário de educação física</a>
          </p>
        </div>
      </main>
    );
  }

  return (
    <ColetaForm profissao={profissao} webhookUrl={import.meta.env.VITE_FOCO_WEBHOOK_URL} simular={previaDoSimulador}>
      <p className="nota-interna">
        <a href="./index.html">Abrir o simulador completo</a>
      </p>
    </ColetaForm>
  );
}
