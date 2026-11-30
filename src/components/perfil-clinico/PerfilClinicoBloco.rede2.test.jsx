import React from "react";
import { render, screen, fireEvent, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { PerfilClinicoBloco } from "./PerfilClinicoBloco.jsx";

const vazio = {
  alergias: [],
  alergiasPrincipioAtivo: [],
  medicamentosEmUso: [],
  antecedentes: [],
};
const cheio = {
  alergias: [{ id: 1, nome: "Amendoim" }],
  alergiasPrincipioAtivo: [
    { id: 2, nome: "Dipirona", reacaoAdversaId: 7, reacaoNome: "Urticaria" },
  ],
  medicamentosEmUso: [
    {
      id: 3,
      nome: "Losartana",
      dose: "50 mg",
      frequencia: "1x/dia",
      usoContinuo: true,
    },
  ],
  antecedentes: [{ id: 4, nome: "Hipertensao", tipoCodigo: "CRONICO" }],
};

function montar(props = {}) {
  const base = {
    state: vazio,
    isLoading: false,
    error: null,
    load: vi.fn(),
    addItem: vi.fn(),
    removeItem: vi.fn(),
    updateObservacao: vi.fn(),
    updateMedicamentoExtra: vi.fn(),
    updateReacaoAdversa: vi.fn(),
    buscarAlimentos: async () => [],
    buscarPrincipiosAtivos: async () => [],
    buscarMedicamentos: async () => [],
    buscarAntecedentes: async () => [],
  };
  const all = { ...base, ...props };
  return { ...render(<PerfilClinicoBloco {...all} />), props: all };
}

function expandir(sec) {
  fireEvent.click(within(sec).getByTitle("Editar observação"));
}

describe("rede2 - bloco do perfil clinico", () => {
  it("carregando: esqueleto pulsante, sem titulo nem secoes", () => {
    const { container } = montar({ isLoading: true });
    expect(container.firstChild.className).toContain("animate-pulse");
    expect(container.querySelectorAll("h3,h4,section")).toHaveLength(0);
    expect(container.querySelectorAll(".bg-slate-200").length).toBeGreaterThan(
      0,
    );
  });

  it("vazio: 0 de 4 areas, banner sem icone, quatro secoes com h4", () => {
    const { container } = montar();
    expect(screen.getByText(/^0 de 4/)).toBeTruthy();
    const banner = container.querySelector(".bg-slate-50.border-slate-200");
    expect(banner).toBeTruthy();
    expect(banner.querySelector("svg")).toBeNull();
    expect(container.querySelectorAll("section")).toHaveLength(4);
    const h4 = [...container.querySelectorAll("h4")].map((h) =>
      h.textContent.trim(),
    );
    expect(h4).toHaveLength(4);
    expect(h4[0]).toBe("Alergias alimentares");
    expect(h4[2]).toBe("Medicamentos em uso");
    expect(h4[3]).toBe("Antecedentes");
    expect(h4[1].length).toBeGreaterThan(5);
    expect(container.querySelectorAll("h3")).toHaveLength(1);
    expect(container.querySelectorAll("svg").length).toBeGreaterThanOrEqual(5);
  });

  it("parcial e completo: banner muda de cor, texto e icone", () => {
    const parcial = montar({
      state: {
        ...vazio,
        alergias: cheio.alergias,
        antecedentes: cheio.antecedentes,
      },
    });
    const b1 = parcial.container.querySelector(".bg-\\[\\#fffbeb\\]");
    expect(b1).toBeTruthy();
    expect(b1.textContent).toContain("2 de 4");
    expect(b1.querySelector("svg")).toBeTruthy();
    parcial.unmount();

    const completo = montar({ state: cheio });
    const b2 = completo.container.querySelector(
      ".bg-\\[\\#e6f7f5\\].border-\\[\\#00a88e\\]",
    );
    expect(b2).toBeTruthy();
    expect(b2.textContent).toContain("4 de 4");
    expect(b2.querySelector("svg").getAttribute("aria-hidden")).toBe("true");
    expect(completo.container.querySelector(".bg-\\[\\#fffbeb\\]")).toBeNull();
  });

  it("salvando e alteracoes nao salvas: so quando editavel", () => {
    const a = montar({ isSaving: true, isDirty: true });
    expect(a.container.querySelector(".animate-spin")).toBeTruthy();
    expect(
      a.container.querySelector(".border-amber-200.bg-amber-50.text-amber-800"),
    ).toBeTruthy();
    a.unmount();
    const b = montar({ isSaving: true, isDirty: true, readOnly: true });
    expect(b.container.querySelector(".animate-spin")).toBeNull();
    expect(
      b.container.querySelector(".border-amber-200.bg-amber-50.text-amber-800"),
    ).toBeNull();
    b.unmount();
    const c = montar();
    expect(c.container.querySelector(".animate-spin")).toBeNull();
  });

  it("subtitulo muda no somente-leitura", () => {
    const a = montar();
    const sub = a.container.querySelector("h3 + p").textContent;
    a.unmount();
    const b = montar({ readOnly: true });
    expect(b.container.querySelector("h3 + p").textContent).toBe(
      "Registro permanente atual do paciente",
    );
    expect(sub).not.toBe("Registro permanente atual do paciente");
    expect(sub.startsWith("Registro permanente")).toBe(true);
  });

  it("erro 404: mensagem, botao chama load, sem banner de status", () => {
    const load = vi.fn();
    const { container } = montar({ error: { status: 404 }, load });
    expect(screen.getByText("Paciente não encontrado.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Tentar novamente/ }));
    expect(load).toHaveBeenCalledTimes(1);
    expect(container.querySelector(".bg-slate-50.border-slate-200")).toBeNull();
  });

  it("erro 403 em somente-leitura: mensagem sem botao", () => {
    montar({ error: { status: 403 }, readOnly: true });
    expect(
      screen.getByText("Paciente não pertence a esta clínica."),
    ).toBeTruthy();
    expect(
      screen.queryByRole("button", { name: /Tentar novamente/ }),
    ).toBeNull();
  });

  it("somente-leitura mostra os itens por secao, com o tipo do antecedente", () => {
    const { container } = montar({
      state: cheio,
      readOnly: true,
      tiposByCodigo: { CRONICO: "Cronico" },
    });
    const secoes = container.querySelectorAll("section");
    expect(within(secoes[0]).getByText("Amendoim")).toBeTruthy();
    expect(within(secoes[1]).getByText("Dipirona")).toBeTruthy();
    expect(within(secoes[2]).getByText("Losartana")).toBeTruthy();
    expect(within(secoes[2]).getByText(/Dose: 50 mg/)).toBeTruthy();
    expect(within(secoes[3]).getByText("Hipertensao")).toBeTruthy();
    expect(within(secoes[3]).getByText("Cronico")).toBeTruthy();
    expect(container.querySelector("input")).toBeNull();
  });

  it("editavel: medicamento ganha dose, frequencia e uso continuo", () => {
    const updateMedicamentoExtra = vi.fn();
    const { container } = montar({ state: cheio, updateMedicamentoExtra });
    const sec = container.querySelectorAll("section")[2];
    expandir(sec);
    const dose = within(sec).getByPlaceholderText("ex.: 500 mg");
    expect(dose.value).toBe("50 mg");
    fireEvent.change(dose, { target: { value: "100 mg" } });
    expect(updateMedicamentoExtra).toHaveBeenLastCalledWith(3, {
      dose: "100 mg",
    });
    const freq = within(sec).getByPlaceholderText("ex.: 1x/dia");
    fireEvent.change(freq, { target: { value: "2x/dia" } });
    expect(updateMedicamentoExtra).toHaveBeenLastCalledWith(3, {
      frequencia: "2x/dia",
    });
    const chk = within(sec).getByRole("checkbox");
    expect(chk.checked).toBe(true);
    fireEvent.click(chk);
    expect(updateMedicamentoExtra).toHaveBeenLastCalledWith(3, {
      usoContinuo: false,
    });
  });

  it("editavel: reacoes adversas alternam pelo updateReacoesAdversas", () => {
    const updateReacoesAdversas = vi.fn();
    const { container } = montar({
      state: cheio,
      updateReacoesAdversas,
      reacoesAdversas: [
        { id: 7, nome: "Urticaria" },
        { id: 8, nome: "Edema" },
      ],
    });
    const sec = container.querySelectorAll("section")[1];
    expandir(sec);
    const urt = within(sec).getByRole("button", { name: "Urticaria" });
    const ede = within(sec).getByRole("button", { name: "Edema" });
    expect(urt.getAttribute("aria-pressed")).toBe("true");
    expect(ede.getAttribute("aria-pressed")).toBe("false");
    expect(urt.className).toContain("border-purple-400");
    fireEvent.click(ede);
    expect(updateReacoesAdversas).toHaveBeenLastCalledWith(2, [
      { reacaoAdversaId: 7, reacaoNome: "Urticaria" },
      { reacaoAdversaId: 8, reacaoNome: "Edema" },
    ]);
    fireEvent.click(urt);
    expect(updateReacoesAdversas).toHaveBeenLastCalledWith(2, []);
  });

  it("sem updateReacoesAdversas cai no updateReacaoAdversa", () => {
    const updateReacaoAdversa = vi.fn();
    const { container } = montar({
      state: cheio,
      updateReacoesAdversas: undefined,
      updateReacaoAdversa,
      reacoesAdversas: [
        { id: 7, nome: "Urticaria" },
        { id: 8, nome: "Edema" },
      ],
    });
    const sec = container.querySelectorAll("section")[1];
    expandir(sec);
    fireEvent.click(within(sec).getByRole("button", { name: "Urticaria" }));
    expect(updateReacaoAdversa).toHaveBeenLastCalledWith(2, null, null);
    fireEvent.click(within(sec).getByRole("button", { name: "Edema" }));
    expect(updateReacaoAdversa).toHaveBeenLastCalledWith(2, 7, "Urticaria");
  });

  it("reacao legada por id unico aparece marcada", () => {
    const { container } = montar({
      state: {
        ...vazio,
        alergiasPrincipioAtivo: [{ id: 2, nome: "X", reacaoAdversaId: 8 }],
      },
      reacoesAdversas: [
        { id: 7, nome: "A" },
        { id: 8, nome: "B" },
      ],
    });
    const sec = container.querySelectorAll("section")[1];
    expandir(sec);
    expect(
      within(sec)
        .getByRole("button", { name: "B" })
        .getAttribute("aria-pressed"),
    ).toBe("true");
    expect(
      within(sec)
        .getByRole("button", { name: "A" })
        .getAttribute("aria-pressed"),
    ).toBe("false");
  });

  it("lista de reacoes tem prioridade sobre o id unico", () => {
    const { container } = montar({
      state: {
        ...vazio,
        alergiasPrincipioAtivo: [
          {
            id: 2,
            nome: "X",
            reacaoAdversaId: 8,
            reacoes: [{ reacaoAdversaId: 7, reacaoNome: "A" }],
          },
        ],
      },
      reacoesAdversas: [
        { id: 7, nome: "A" },
        { id: 8, nome: "B" },
      ],
    });
    const sec = container.querySelectorAll("section")[1];
    expandir(sec);
    expect(
      within(sec)
        .getByRole("button", { name: "A" })
        .getAttribute("aria-pressed"),
    ).toBe("true");
    expect(
      within(sec)
        .getByRole("button", { name: "B" })
        .getAttribute("aria-pressed"),
    ).toBe("false");
  });

  it("somente-leitura: sem reacoes adversas nem campos de medicamento", () => {
    const { container } = montar({
      state: cheio,
      readOnly: true,
      reacoesAdversas: [{ id: 7, nome: "Urticaria" }],
    });
    expect(container.querySelector("fieldset")).toBeNull();
    expect(container.querySelector("input[type=checkbox]")).toBeNull();
  });
});
