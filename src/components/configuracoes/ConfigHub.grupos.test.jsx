import React from "react";
import { render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({ termos: [], clinica: null }));
vi.mock("../../services/api", () => ({
  termosApi: { list: () => Promise.resolve(api.termos) },
  clinicaApi: { buscar: () => Promise.resolve(api.clinica) },
}));
import { ConfigHub } from "./ConfigHub";

const TODAS = {
  canSeeAnamnese: true,
  canSeeProcedimentos: true,
  canSeeTermos: true,
  canSeePerfil: true,
  canSeeClinica: true,
  canSeeAgendaConfig: true,
  canSeeEquipe: true,
};

const titulosDosGrupos = () =>
  screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent);
const cardsDoGrupo = (nome) =>
  within(screen.getByRole("region", { name: nome }))
    .getAllByRole("button")
    .map((b) => b.querySelector("p").textContent);

beforeEach(() => {
  api.termos = [{ id: 1, ativo: true }];
  api.clinica = { anamnesePadraoId: 9 };
});

describe("ConfigHub em três grupos", () => {
  it("mostra os três grupos com frase e os cards na ordem aprovada", async () => {
    render(<ConfigHub {...TODAS} onSelectCategory={vi.fn()} />);
    expect(titulosDosGrupos()).toEqual([
      "Minhas configurações",
      "Configurações da clínica",
      "Configurações de atendimento",
    ]);
    expect(screen.getByText("Valem só para você")).toBeInTheDocument();
    expect(screen.getByText("Valem para toda a equipe")).toBeInTheDocument();
    expect(screen.getByText("Usadas durante o atendimento")).toBeInTheDocument();
    expect(cardsDoGrupo("Minhas configurações")).toEqual(["Meu Perfil"]);
    expect(cardsDoGrupo("Configurações da clínica")).toEqual([
      "Dados da Clínica",
      "Agenda",
      "Pacientes",
    ]);
    expect(cardsDoGrupo("Configurações de atendimento")).toEqual([
      "Procedimentos",
      "Anamnese",
      "Termos e assinatura",
    ]);
    expect(screen.queryByText("Organização")).toBeNull();
    await waitFor(() => expect(screen.queryByText("Pendente")).toBeNull());
  });

  it("grupo sem card visível some", () => {
    render(
      <ConfigHub canSeePerfil canSeeProcedimentos onSelectCategory={vi.fn()} />,
    );
    expect(titulosDosGrupos()).toEqual([
      "Minhas configurações",
      "Configurações de atendimento",
    ]);
    expect(cardsDoGrupo("Configurações de atendimento")).toEqual([
      "Procedimentos",
    ]);
  });

  it("selo Pendente de termos vai para o card Termos e assinatura; o de fichas fica na Anamnese", async () => {
    api.termos = [];
    api.clinica = {};
    render(<ConfigHub {...TODAS} onSelectCategory={vi.fn()} />);
    await waitFor(() => expect(screen.getAllByText("Pendente")).toHaveLength(2));
    const comSelo = screen
      .getAllByText("Pendente")
      .map((s) => s.closest("button").querySelector("p").textContent);
    expect(comSelo.sort()).toEqual(["Anamnese", "Termos e assinatura"]);
  });

  it("clicar no card devolve a key nova", () => {
    const onSelectCategory = vi.fn();
    render(<ConfigHub {...TODAS} onSelectCategory={onSelectCategory} />);
    screen.getByText("Termos e assinatura").closest("button").click();
    screen.getByText("Dados da Clínica").closest("button").click();
    expect(onSelectCategory.mock.calls).toEqual([
      ["termos-assinatura"],
      ["dados-clinica"],
    ]);
  });
});
