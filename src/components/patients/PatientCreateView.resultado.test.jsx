import React from "react";
import { fireEvent, render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { PatientCreateView } from "./PatientCreateView.jsx";
import { PatientFilterPanel } from "./PatientFilterPanel.jsx";
import { PatientActiveFilterChips } from "./PatientActiveFilterChips.jsx";

vi.mock("./PatientForm.jsx", () => ({
  PatientForm: () => React.createElement("p", null, "formulario"),
}));
vi.mock("../../hooks/usePapel", () => ({
  usePapel: () => ({ isNivel1: true }),
}));
vi.mock("../hooks/useAgoraDaClinica.js", () => ({
  useAgoraDaClinica: () => ({
    fuso: "America/Sao_Paulo",
    hojeIso: "2026-11-27",
  }),
}));
vi.mock("../../contexts/useToast.js", () => ({
  useToast: () => ({ error: () => {}, success: () => {} }),
}));
vi.mock("../../services/api", () => ({
  pacientesApi: { create: vi.fn() },
  getPacienteCreateErrorFeedback: () => ({ banner: "erro" }),
}));

describe("cadastro com nível 1", () => {
  it("mostra acesso restrito e os dois voltar", () => {
    const voltar = vi.fn();
    const tela = render(
      <React.StrictMode>
        <PatientCreateView rota={{}} voltarParaLista={voltar} />
      </React.StrictMode>,
    );
    expect(tela.container.textContent).toContain("Acesso Restrito");
    expect(tela.container.textContent).toContain(
      "Não é permitido cadastrar novos pacientes.",
    );
    fireEvent.click(
      tela.getByRole("button", { name: "Voltar para Pacientes" }),
    );
    expect(voltar.mock.calls.length).toBe(1);
    expect(tela.container.textContent).not.toContain("formulario");
  });
});

describe("repasse do filtro", () => {
  it("alternar manda a definição e o marcado; o selo manda falso", () => {
    const onFilterChange = vi.fn();
    const ctx = {
      isSearching: false,
      patientListSortBy: "nome-asc",
      statusPlanoFilter: "",
      anamneseDesatualizadaFilter: false,
      semAgendamentoFuturoFilter: false,
      ehNovoFilter: false,
      ehAniversarianteFilter: false,
      quickFilter: "todos",
      setEhNovoFilter: vi.fn(),
    };
    const painel = render(
      <PatientFilterPanel ctx={ctx} onFilterChange={onFilterChange} />,
    );
    fireEvent.click(painel.getByRole("checkbox", { name: "Novos" }));
    expect(onFilterChange.mock.calls[0][0].id).toBe("novos");
    expect(onFilterChange.mock.calls[0][1]).toBe(true);

    const selos = render(
      <PatientActiveFilterChips
        ctx={{ ...ctx, ehNovoFilter: true }}
        onFilterChange={onFilterChange}
      />,
    );
    fireEvent.click(
      selos.getByRole("button", { name: "Remover filtro Novos" }),
    );
    const ultimo = onFilterChange.mock.calls.at(-1);
    expect(ultimo[0].id).toBe("novos");
    expect(ultimo[1]).toBe(false);

    const limpo = render(
      <PatientFilterPanel
        ctx={{ ...ctx, ehNovoFilter: true }}
        onFilterChange={onFilterChange}
      />,
    );
    fireEvent.click(limpo.getByRole("button", { name: "Limpar todos" }));
    const limpeza = onFilterChange.mock.calls.at(-1);
    expect(limpeza[0]).toBe(null);
    expect(limpeza[1]).toBe(false);
  });
});
