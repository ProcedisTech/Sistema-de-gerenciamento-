import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { JourneyPatientContextHeader } from "./JourneyView.jsx";

describe("JourneyPatientContextHeader", () => {
  it("nao renderiza nada sem paciente", () => {
    const { container } = render(
      <JourneyPatientContextHeader pacienteAtual={null} />,
    );
    expect(container).toBeEmptyDOMElement();
  });

  it("mostra iniciais, nome, idade e alerta truncado", () => {
    const longo = "x".repeat(60);
    render(
      <JourneyPatientContextHeader
        pacienteAtual={{
          nome: "Ana Lima",
          idade: 30,
          alertasClinicosAtivos: [{ titulo: "Alergia", valor: longo }],
        }}
        getPatientInitials={() => "AL"}
      />,
    );
    expect(screen.getByText("AL")).toBeInTheDocument();
    expect(screen.getByText("Ana Lima")).toBeInTheDocument();
    expect(screen.getByText("30 anos")).toBeInTheDocument();
    expect(screen.getByText("Em atendimento")).toBeInTheDocument();
    expect(screen.getByTitle(`Alergia: ${longo}`).textContent).toHaveLength(48);
    expect(screen.queryByText("Cancelar")).toBeNull();
  });

  it("cancelar abre o modal, continuar fecha e sair chama onCancelJourney", async () => {
    const user = userEvent.setup();
    const onCancelJourney = vi.fn();
    render(
      <JourneyPatientContextHeader
        pacienteAtual={{ nome: "Ana Lima" }}
        onCancelJourney={onCancelJourney}
      />,
    );
    await user.click(screen.getByText("Cancelar"));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    await user.click(screen.getByText("Continuar atendimento"));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(onCancelJourney).not.toHaveBeenCalled();
    await user.click(screen.getByText("Cancelar"));
    await user.click(screen.getByText("Sair"));
    expect(onCancelJourney).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
