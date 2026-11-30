import React, { StrictMode } from "react";
import {
  render,
  screen,
  fireEvent,
  waitFor,
  act,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../services/api", () => ({
  anamneseApi: {
    listCategorias: vi.fn(),
    listAllHabitos: vi.fn(),
    listFichas: vi.fn(),
    createHabito: vi.fn(),
    addAlternativas: vi.fn(),
    updateHabito: vi.fn(),
    deleteHabito: vi.fn(),
    reordenarAlternativas: vi.fn(),
  },
  dimensoesApi: { tiposResposta: vi.fn() },
  getApiErrorDetail: (e) => e?.detail || null,
}));
import { anamneseApi, dimensoesApi } from "../../services/api";
import { QuestionManager } from "./QuestionManager.jsx";

const PHOLD = "Digitar alternativa e pressionar Enter...";
const P1 = {
  id: 10,
  descricao: "P1",
  categoriaId: 1,
  categoriaNome: "Cat",
  tipoResposta: "escolha_unica",
  prioridade: "NORMAL",
  alternativas: [
    { id: 2, alternativa: "Não", ordem: 2 },
    { id: 1, alternativa: "Sim", ordem: 1 },
  ],
};
const PALERTA = {
  id: 11,
  descricao: "Alerta Q",
  categoriaId: 2,
  categoriaNome: "Outra",
  tipoResposta: "texto",
  prioridade: "ALERTA",
};
const PBOOL = {
  id: 12,
  descricao: "Bool Q",
  categoriaId: 1,
  tipoResposta: "booleano",
};
const PNUM = {
  id: 13,
  descricao: "Num Q",
  categoriaId: 1,
  tipoResposta: "numero",
};

function setup({ habitos = [P1], fichas = [], tipos, cats } = {}) {
  anamneseApi.listCategorias.mockResolvedValue(
    cats ?? [
      { id: 1, nome: "Cat" },
      { id: 2, nome: "Outra" },
    ],
  );
  dimensoesApi.tiposResposta.mockResolvedValue(
    tipos ?? [
      { tipo_resposta_id: 7, tipo: "escolha_unica" },
      { tipo_resposta_id: 8, tipo: "texto" },
      { tipo_resposta_id: 9, tipo: "booleano" },
      { tipo_resposta_id: 6, tipo: "numero" },
    ],
  );
  anamneseApi.listAllHabitos.mockResolvedValue(habitos);
  anamneseApi.listFichas.mockResolvedValue(fichas);
}
const abrirForm = (c, tipo = "7") => {
  fireEvent.click(screen.getByText("Nova Pergunta"));
  const sels = c.querySelectorAll("form select");
  fireEvent.change(sels[0], { target: { value: "1" } });
  fireEvent.change(sels[1], { target: { value: tipo } });
  fireEvent.change(c.querySelector("form textarea"), {
    target: { value: "Desc" },
  });
};
const add = (v) => {
  const i = screen.getByPlaceholderText(PHOLD);
  fireEvent.change(i, { target: { value: v } });
  fireEvent.keyDown(i, { key: "Enter" });
};
const linhasForm = (c) =>
  [...c.querySelectorAll("form span.flex-1")].map((s) => s.textContent);

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
});

describe("rede 15 · QuestionManager · listagem e filtros", () => {
  it("mostra carregando e depois a lista; chama as 4 leituras uma vez", async () => {
    setup();
    render(<QuestionManager />);
    expect(screen.getByText("Carregando perguntas...")).toBeTruthy();
    await screen.findByText("P1");
    expect(screen.queryByText("Carregando perguntas...")).toBeNull();
    for (const f of [
      anamneseApi.listCategorias,
      dimensoesApi.tiposResposta,
      anamneseApi.listAllHabitos,
      anamneseApi.listFichas,
    ])
      expect(f).toHaveBeenCalledTimes(1);
  });
  it("StrictMode: monta e lista", async () => {
    setup();
    render(
      <StrictMode>
        <QuestionManager />
      </StrictMode>,
    );
    await screen.findByText("P1");
  });
  it("vazio sem categoria travada e com categoria travada", async () => {
    setup({ habitos: [] });
    const { unmount } = render(<QuestionManager />);
    await screen.findByText("Nenhuma pergunta cadastrada");
    expect(
      screen.getByText("Crie perguntas para montar fichas de anamnese"),
    ).toBeTruthy();
    unmount();
    render(
      <QuestionManager
        embeddedInPanel
        lockedCategoryId={1}
        panelTitle="Hábitos"
      />,
    );
    await screen.findByText("Nenhuma pergunta nesta categoria");
    expect(
      screen.getByText('Use "Nova Pergunta" acima para adicionar à categoria'),
    ).toBeTruthy();
    expect(screen.getByText("Categoria:")).toBeTruthy();
    expect(screen.getByTitle("Hábitos").textContent).toBe("Hábitos");
    expect(screen.queryByText("Filtrar por categoria:")).toBeNull();
  });
  it("categoria travada sem panelTitle usa o nome da categoria", async () => {
    setup({ habitos: [] });
    render(<QuestionManager embeddedInPanel lockedCategoryId="2" />);
    await screen.findByText("Nenhuma pergunta nesta categoria");
    expect(screen.getByTitle("Outra")).toBeTruthy();
  });
  it("falha em uma leitura: avisa no console e segue com o resto vazio", async () => {
    setup();
    anamneseApi.listAllHabitos.mockRejectedValue(new Error("boom"));
    render(<QuestionManager />);
    await screen.findByText("Nenhuma pergunta cadastrada");
    expect(console.warn).toHaveBeenCalledWith("Hábitos:", "boom");
  });
  it("leitura que devolve algo que não é lista vira vazio", async () => {
    setup({ habitos: { x: 1 } });
    render(<QuestionManager />);
    await screen.findByText("Nenhuma pergunta cadastrada");
  });
  it("filtra por categoria", async () => {
    setup({ habitos: [P1, PALERTA] });
    const { container } = render(<QuestionManager />);
    await screen.findByText("P1");
    expect(screen.getByText("Alerta Q")).toBeTruthy();
    fireEvent.change(container.querySelector("select"), {
      target: { value: "2" },
    });
    expect(screen.queryByText("P1")).toBeNull();
    expect(screen.getByText("Alerta Q")).toBeTruthy();
    expect(screen.getByText("Todas")).toBeTruthy();
  });
  it("card ALERTA tem a borda e o fundo da descrição; NORMAL não; selos Alerta/Normal/Em uso", async () => {
    setup({
      habitos: [P1, PALERTA],
      fichas: [{ itens: [{ pergunta: { id: 10 } }, { perguntaId: 99 }, {}] }],
    });
    render(<QuestionManager />);
    await screen.findByText("P1");
    const cardA = screen.getByText("Alerta Q").closest("div.cursor-pointer");
    for (const c of [
      "border-red-300",
      "border-l-[4px]",
      "border-l-red-500",
      "bg-[#fff5f5]",
      "hover:border-red-400",
    ])
      expect(cardA.className).toContain(c);
    expect(within(cardA).getByText("⚠️ Alerta")).toBeTruthy();
    expect(within(cardA).queryByText("Em uso")).toBeNull();
    const cardN = screen.getByText("P1").closest("div.cursor-pointer");
    expect(cardN.className).not.toContain("border-l-red-500");
    expect(cardN.className).toContain("bg-white");
    expect(within(cardN).getByText("Normal")).toBeTruthy();
    expect(within(cardN).getByText("Em uso").getAttribute("title")).toBe(
      "Usada em uma ou mais fichas",
    );
    expect(within(cardN).getByText("Escolha Única")).toBeTruthy();
    expect(within(cardA).getByText("Texto")).toBeTruthy();
    expect(within(cardN).getByText("Cat")).toBeTruthy();
  });
  it("categoria sem nome mostra 'Sem categoria'; rótulos de tipo; pré-visualizações", async () => {
    setup({
      habitos: [
        PALERTA,
        PBOOL,
        PNUM,
        { id: 14, descricao: "Cru", tipoResposta: "outro" },
      ],
    });
    render(<QuestionManager />);
    await screen.findByText("Bool Q");
    expect(screen.getAllByText("Sem categoria").length).toBe(3);
    expect(screen.getByText("Sim/Não")).toBeTruthy();
    expect(screen.getByText("Número")).toBeTruthy();
    expect(screen.getByText("outro")).toBeTruthy();
    expect(screen.getAllByText("Pré-visualização").length).toBe(3);
    expect(screen.getAllByPlaceholderText("Resposta do paciente").length).toBe(
      2,
    );
    expect(screen.getByText("Sim")).toBeTruthy();
  });
  it("alternativas do card saem em ordem, com alça de arrastar", async () => {
    setup();
    render(<QuestionManager />);
    await screen.findByText("P1");
    const card = screen.getByText("P1").closest("div.cursor-pointer");
    const alts = [...card.querySelectorAll("span")]
      .map((s) => s.textContent)
      .filter((t) => t === "Sim" || t === "Não");
    expect(alts).toEqual(["Sim", "Não"]);
    const alca = card.querySelector('button[aria-roledescription="sortable"]');
    expect(alca.getAttribute("role")).toBe("button");
    expect(alca.getAttribute("type")).toBe("button");
  });
});

describe("rede 15 · QuestionManager · criar", () => {
  it("abre e fecha o formulário; Cancelar fecha", async () => {
    setup();
    render(<QuestionManager />);
    await screen.findByText("P1");
    fireEvent.click(screen.getByText("Nova Pergunta"));
    expect(screen.getByText("Criar Pergunta")).toBeTruthy();
    fireEvent.click(screen.getByText("Fechar"));
    expect(screen.queryByText("Criar Pergunta")).toBeNull();
    fireEvent.click(screen.getByText("Nova Pergunta"));
    fireEvent.click(screen.getByText("Cancelar"));
    expect(screen.queryByText("Criar Pergunta")).toBeNull();
  });
  it("campos vazios: banner 'Preencha: ...', aria-invalid, fechar aviso; não chama a api", async () => {
    setup();
    const { container } = render(<QuestionManager />);
    await screen.findByText("P1");
    fireEvent.click(screen.getByText("Nova Pergunta"));
    fireEvent.click(screen.getByText("Salvar Pergunta"));
    expect(
      screen.getByText("Preencha: Categoria, Tipo de resposta e Descrição"),
    ).toBeTruthy();
    const sels = container.querySelectorAll("form select");
    expect(sels[0].getAttribute("aria-invalid")).toBe("true");
    expect(sels[1].getAttribute("aria-invalid")).toBe("true");
    expect(
      container.querySelector("form textarea").getAttribute("aria-invalid"),
    ).toBe("true");
    expect(sels[0].className).toContain("border-2 border-red-500");
    expect(anamneseApi.createHabito).not.toHaveBeenCalled();
    fireEvent.click(screen.getByLabelText("Fechar aviso"));
    expect(screen.queryByText(/^Preencha:/)).toBeNull();
    fireEvent.change(sels[0], { target: { value: "1" } });
    fireEvent.change(sels[1], { target: { value: "8" } });
    fireEvent.change(container.querySelector("form textarea"), {
      target: { value: "x" },
    });
    expect(sels[0].getAttribute("aria-invalid")).toBe("false");
  });
  it("mensagem 'Preencha' com 2 e com 1 campo faltando", async () => {
    setup();
    const { container } = render(<QuestionManager />);
    await screen.findByText("P1");
    fireEvent.click(screen.getByText("Nova Pergunta"));
    const sels = container.querySelectorAll("form select");
    fireEvent.change(sels[0], { target: { value: "1" } });
    fireEvent.click(screen.getByText("Salvar Pergunta"));
    expect(
      screen.getByText("Preencha: Tipo de resposta e Descrição"),
    ).toBeTruthy();
    fireEvent.change(sels[1], { target: { value: "8" } });
    fireEvent.click(screen.getByText("Salvar Pergunta"));
    expect(screen.getByText("Preencha: Descrição")).toBeTruthy();
  });
  it("categoria travada: não pede categoria e envia a travada", async () => {
    setup({ habitos: [] });
    const { container } = render(
      <QuestionManager
        embeddedInPanel
        lockedCategoryId={1}
        panelTitle="Painel"
      />,
    );
    await screen.findByText("Nenhuma pergunta nesta categoria");
    fireEvent.click(screen.getByText("Nova Pergunta"));
    expect(container.querySelectorAll("form select").length).toBe(2);
    fireEvent.change(container.querySelector("form select"), {
      target: { value: "8" },
    });
    fireEvent.change(container.querySelector("form textarea"), {
      target: { value: "D" },
    });
    anamneseApi.createHabito.mockResolvedValue({ id: 5 });
    fireEvent.click(screen.getByText("Salvar Pergunta"));
    await waitFor(() =>
      expect(anamneseApi.createHabito).toHaveBeenCalledTimes(1),
    );
    expect(anamneseApi.createHabito.mock.calls[0][0]).toEqual({
      categoriaId: "1",
      tipoRespostaId: "8",
      descricao: "D",
      prioridade: "NORMAL",
    });
  });
  it("tipo de escolha com menos de 2 alternativas: erro e sem chamada", async () => {
    setup();
    const { container } = render(<QuestionManager />);
    await screen.findByText("P1");
    abrirForm(container);
    add("so uma");
    fireEvent.click(screen.getByText("Salvar Pergunta"));
    expect(
      screen.getByText(
        "Adicione pelo menos 2 alternativas para perguntas de escolha.",
      ),
    ).toBeTruthy();
    expect(anamneseApi.createHabito).not.toHaveBeenCalled();
  });
  it("alternativa repetida (trim e caixa): aviso, shake no item existente, borda do campo; só repete texto idêntico", async () => {
    setup();
    const { container } = render(<QuestionManager />);
    await screen.findByText("P1");
    abrirForm(container);
    add("Sim");
    expect(linhasForm(container)).toEqual(["Sim"]);
    expect(container.querySelectorAll('[class*="shake"]').length).toBe(0);
    add("  sIM ");
    expect(linhasForm(container)).toEqual(["Sim"]);
    expect(screen.getByText("Essa alternativa já existe.")).toBeTruthy();
    const shaken = container.querySelector('[class*="shake"]');
    expect(shaken.className).toContain("animate-[shake_0.4s_ease-in-out]");
    expect(shaken.textContent).toContain("Sim");
    const campo = screen.getByPlaceholderText(PHOLD);
    expect(campo.className).toContain("border-red-400");
    expect(campo.value).toBe("  sIM ");
    fireEvent.change(campo, { target: { value: "outra" } });
    expect(screen.queryByText("Essa alternativa já existe.")).toBeNull();
    expect(campo.className).toContain("border-[#a855f7]/20");
    add("Agua");
    add("Água");
    add("a  b");
    add("a b");
    expect(linhasForm(container)).toEqual([
      "Sim",
      "Agua",
      "Água",
      "a  b",
      "a b",
    ]);
  });
  it("aviso e shake somem sozinhos (shake em menos de 1,5 s, aviso em menos de 4,5 s)", async () => {
    setup();
    const { container } = render(<QuestionManager />);
    await screen.findByText("P1");
    abrirForm(container);
    add("x");
    add("x");
    expect(screen.getByText("Essa alternativa já existe.")).toBeTruthy();
    await waitFor(
      () =>
        expect(container.querySelectorAll('[class*="shake"]').length).toBe(0),
      { timeout: 1500 },
    );
    await waitFor(
      () =>
        expect(screen.queryByText("Essa alternativa já existe.")).toBeNull(),
      { timeout: 4500 },
    );
  }, 10000);
  it("botão + adiciona; vazio e só espaços não adicionam; remover renumera", async () => {
    setup();
    const { container } = render(<QuestionManager />);
    await screen.findByText("P1");
    abrirForm(container);
    add("   ");
    expect(linhasForm(container)).toEqual([]);
    const campo = screen.getByPlaceholderText(PHOLD);
    fireEvent.change(campo, { target: { value: "A" } });
    fireEvent.click(campo.parentElement.querySelector("button"));
    expect(linhasForm(container)).toEqual(["A"]);
    expect(campo.value).toBe("");
    add("B");
    add("C");
    const spans = container.querySelectorAll("form span.flex-1");
    fireEvent.click(spans[0].parentElement.querySelector("button"));
    expect(linhasForm(container)).toEqual(["B", "C"]);
    expect(
      [...container.querySelectorAll("form span.rounded-full")].map(
        (s) => s.textContent,
      ),
    ).toEqual(["1", "2"]);
  });
  it("mudar o tipo zera as alternativas; tipos sem alternativas escondem o bloco", async () => {
    setup();
    const { container } = render(<QuestionManager />);
    await screen.findByText("P1");
    abrirForm(container);
    add("A");
    fireEvent.change(container.querySelectorAll("form select")[1], {
      target: { value: "8" },
    });
    expect(screen.queryByPlaceholderText(PHOLD)).toBeNull();
    expect(screen.getAllByText("Pré-visualização").length).toBeGreaterThan(0);
    fireEvent.change(container.querySelectorAll("form select")[1], {
      target: { value: "7" },
    });
    expect(linhasForm(container)).toEqual([]);
  });
  it("duplicata que passa pelo aviso (dois Enter no mesmo ciclo): destaca as linhas e barra o salvar", async () => {
    setup();
    const { container } = render(<QuestionManager />);
    await screen.findByText("P1");
    abrirForm(container);
    const campo = screen.getByPlaceholderText(PHOLD);
    act(() => {
      fireEvent.change(campo, { target: { value: "x" } });
    });
    act(() => {
      fireEvent.keyDown(campo, { key: "Enter" });
      fireEvent.keyDown(campo, { key: "Enter" });
    });
    expect(linhasForm(container)).toEqual(["x", "x"]);
    const linhas = [...container.querySelectorAll("form span.flex-1")].map(
      (s) => s.parentElement,
    );
    for (const l of linhas) {
      expect(l.className).toContain("bg-red-50 ring-1 ring-red-300");
      expect(l.querySelector('[title="Alternativa duplicada"]')).toBeTruthy();
    }
    fireEvent.click(screen.getByText("Salvar Pergunta"));
    expect(
      screen.getByText("Remova alternativas duplicadas antes de salvar."),
    ).toBeTruthy();
    expect(anamneseApi.createHabito).not.toHaveBeenCalled();
  });
  it("sucesso: cria, manda alternativas com ordem, recarrega, fecha; StrictMode conta 1 clique", async () => {
    setup();
    anamneseApi.createHabito.mockResolvedValue({ id: 99 });
    anamneseApi.addAlternativas.mockResolvedValue([]);
    const { container } = render(
      <StrictMode>
        <QuestionManager />
      </StrictMode>,
    );
    await screen.findByText("P1");
    abrirForm(container);
    fireEvent.change(container.querySelector("form textarea"), {
      target: { value: "  Desc  " },
    });
    fireEvent.change(container.querySelectorAll("form select")[2], {
      target: { value: "ALERTA" },
    });
    add("A");
    add("B");
    const antes = anamneseApi.listAllHabitos.mock.calls.length;
    fireEvent.click(screen.getByText("Salvar Pergunta"));
    await waitFor(() =>
      expect(screen.queryByText("Criar Pergunta")).toBeNull(),
    );
    expect(anamneseApi.createHabito).toHaveBeenCalledTimes(1);
    expect(anamneseApi.createHabito).toHaveBeenCalledWith({
      categoriaId: "1",
      tipoRespostaId: "7",
      descricao: "Desc",
      prioridade: "ALERTA",
    });
    expect(anamneseApi.addAlternativas).toHaveBeenCalledTimes(1);
    expect(anamneseApi.addAlternativas).toHaveBeenCalledWith(99, [
      { alternativa: "A", ordem: 1 },
      { alternativa: "B", ordem: 2 },
    ]);
    expect(anamneseApi.listAllHabitos.mock.calls.length).toBeGreaterThan(antes);
  });
  it("tipo sem alternativas não chama addAlternativas; descrição é cortada em 300", async () => {
    setup();
    anamneseApi.createHabito.mockResolvedValue({ id: 5 });
    const { container } = render(<QuestionManager />);
    await screen.findByText("P1");
    abrirForm(container, "8");
    fireEvent.change(container.querySelector("form textarea"), {
      target: { value: "y".repeat(400) },
    });
    expect(screen.getByText("300/300")).toBeTruthy();
    expect(
      container.querySelector("form textarea").getAttribute("maxlength"),
    ).toBe("300");
    fireEvent.click(screen.getByText("Salvar Pergunta"));
    await waitFor(() =>
      expect(anamneseApi.createHabito).toHaveBeenCalledTimes(1),
    );
    expect(anamneseApi.createHabito.mock.calls[0][0].descricao.length).toBe(
      300,
    );
    expect(anamneseApi.addAlternativas).not.toHaveBeenCalled();
  });
  it("erro ao criar: mostra a mensagem (ou a padrão) e mantém o formulário", async () => {
    setup();
    anamneseApi.createHabito
      .mockRejectedValueOnce(new Error("Falhou geral"))
      .mockRejectedValueOnce({});
    const { container } = render(<QuestionManager />);
    await screen.findByText("P1");
    abrirForm(container, "8");
    fireEvent.click(screen.getByText("Salvar Pergunta"));
    await screen.findByText("Falhou geral");
    fireEvent.click(screen.getByText("Salvar Pergunta"));
    await screen.findByText("Erro ao criar pergunta.");
    expect(screen.getByText("Criar Pergunta")).toBeTruthy();
  });
  it("salvando: botão desabilitado enquanto espera", async () => {
    setup();
    let fim;
    anamneseApi.createHabito.mockReturnValue(
      new Promise((r) => {
        fim = r;
      }),
    );
    const { container } = render(<QuestionManager />);
    await screen.findByText("P1");
    abrirForm(container, "8");
    const b = screen.getByText("Salvar Pergunta").closest("button");
    fireEvent.click(b);
    await waitFor(() => expect(b.disabled).toBe(true));
    expect(b.getAttribute("type")).toBe("submit");
    await act(async () => {
      fim({ id: 1 });
    });
  });
});

describe("rede 15 · QuestionManager · editar", () => {
  async function abrirModal(habitos = [P1]) {
    setup({ habitos });
    const r = render(<QuestionManager />);
    await screen.findByText(habitos[0].descricao);
    fireEvent.click(screen.getAllByTitle("Editar")[0]);
    const modal = screen.getByText("Editar Pergunta").closest("div.fixed");
    return { ...r, modal };
  }
  it("abre pelo lápis e pelo clique no card; fecha em Cancelar e no X", async () => {
    const { modal } = await abrirModal();
    expect(within(modal).getByText("(não editável)")).toBeTruthy();
    expect(within(modal).getAllByText("Escolha Única").length).toBeGreaterThan(
      0,
    );
    expect(
      within(modal).getByPlaceholderText("Nova alternativa..."),
    ).toBeTruthy();
    fireEvent.click(within(modal).getByText("Cancelar"));
    expect(screen.queryByText("Editar Pergunta")).toBeNull();
    fireEvent.click(screen.getByText("P1"));
    expect(screen.getByText("Editar Pergunta")).toBeTruthy();
    fireEvent.click(
      screen.getByText("Editar Pergunta").parentElement.querySelector("button"),
    );
    expect(screen.queryByText("Editar Pergunta")).toBeNull();
  });
  it("linhas ordenadas, com alça; remover renumera", async () => {
    const { modal } = await abrirModal();
    expect(
      [...modal.querySelectorAll("span.flex-1")].map((s) => s.textContent),
    ).toEqual(["Sim", "Não"]);
    const rem = modal
      .querySelectorAll("span.flex-1")[0]
      .parentElement.querySelectorAll("button");
    fireEvent.click(rem[rem.length - 1]);
    expect(
      [...modal.querySelectorAll("span.flex-1")].map((s) => s.textContent),
    ).toEqual(["Não"]);
    expect(within(modal).getByText("1")).toBeTruthy();
  });
  it("alternativa repetida no modal: aviso, shake na linha existente, borda do campo, some sozinho", async () => {
    const { modal } = await abrirModal();
    const campo = within(modal).getByPlaceholderText("Nova alternativa...");
    fireEvent.change(campo, { target: { value: " sim " } });
    fireEvent.keyDown(campo, { key: "Enter" });
    expect(within(modal).getByText("Essa alternativa já existe.")).toBeTruthy();
    expect(modal.querySelectorAll("span.flex-1").length).toBe(2);
    expect(campo.className).toContain("border-red-400");
    expect(campo.value).toBe(" sim ");
    const sh = modal.querySelector('[class*="shake"]');
    expect(sh.className).toContain("animate-[shake_0.4s_ease-in-out]");
    expect(sh.textContent).toContain("Sim");
    await waitFor(
      () => expect(modal.querySelectorAll('[class*="shake"]').length).toBe(0),
      { timeout: 1500 },
    );
    await waitFor(
      () =>
        expect(
          within(modal).queryByText("Essa alternativa já existe."),
        ).toBeNull(),
      { timeout: 4500 },
    );
    fireEvent.change(campo, { target: { value: "sim" } });
    fireEvent.keyDown(campo, { key: "Enter" });
    fireEvent.change(campo, { target: { value: "z" } });
    expect(within(modal).queryByText("Essa alternativa já existe.")).toBeNull();
    expect(campo.className).toContain("border-[#a855f7]/20");
  }, 10000);
  it("botão + adiciona; vazio ignora", async () => {
    const { modal } = await abrirModal();
    const campo = within(modal).getByPlaceholderText("Nova alternativa...");
    fireEvent.change(campo, { target: { value: "  " } });
    fireEvent.click(campo.parentElement.querySelector("button"));
    expect(modal.querySelectorAll("span.flex-1").length).toBe(2);
    fireEvent.change(campo, { target: { value: "Talvez" } });
    fireEvent.click(campo.parentElement.querySelector("button"));
    expect(
      [...modal.querySelectorAll("span.flex-1")].map((s) => s.textContent),
    ).toEqual(["Sim", "Não", "Talvez"]);
    expect(campo.value).toBe("");
  });
  it("alternativas já duplicadas na origem: linhas destacadas e salvar barra", async () => {
    const dup = {
      ...P1,
      alternativas: [
        { id: 1, alternativa: "A", ordem: 1 },
        { id: 2, alternativa: "a", ordem: 2 },
        { id: 3, alternativa: "B", ordem: 3 },
      ],
    };
    const { modal } = await abrirModal([dup]);
    const linhas = [...modal.querySelectorAll("span.flex-1")].map(
      (s) => s.parentElement,
    );
    expect(linhas[0].className).toContain("border-red-400 bg-red-50");
    expect(linhas[1].className).toContain("border-red-400 bg-red-50");
    expect(linhas[2].className).not.toContain("bg-red-50");
    expect(
      modal.querySelectorAll('[title="Alternativa duplicada"]').length,
    ).toBe(2);
    fireEvent.click(within(modal).getByText("Salvar"));
    expect(
      within(modal).getByText("Não use textos duplicados nas alternativas."),
    ).toBeTruthy();
    expect(anamneseApi.updateHabito).not.toHaveBeenCalled();
  });
  it("validações do modal: descrição vazia e menos de 2 alternativas", async () => {
    const { modal } = await abrirModal();
    fireEvent.change(modal.querySelector("textarea"), {
      target: { value: " " },
    });
    fireEvent.click(within(modal).getByText("Salvar"));
    expect(
      within(modal).getByText(
        "Preencha categoria, tipo de resposta e descrição.",
      ),
    ).toBeTruthy();
    fireEvent.change(modal.querySelector("textarea"), {
      target: { value: "ok" },
    });
    const rem = modal
      .querySelectorAll("span.flex-1")[0]
      .parentElement.querySelectorAll("button");
    fireEvent.click(rem[rem.length - 1]);
    fireEvent.click(within(modal).getByText("Salvar"));
    expect(
      within(modal).getByText(
        "Adicione pelo menos 2 alternativas para perguntas de escolha.",
      ),
    ).toBeTruthy();
    expect(anamneseApi.updateHabito).not.toHaveBeenCalled();
  });
  it("sucesso: corpo com ids antigos e sem id nos novos, atualiza o card e fecha; StrictMode conta 1", async () => {
    setup();
    anamneseApi.updateHabito.mockResolvedValue({
      ...P1,
      descricao: "Nova desc",
      alternativas: P1.alternativas,
    });
    render(
      <StrictMode>
        <QuestionManager />
      </StrictMode>,
    );
    await screen.findByText("P1");
    fireEvent.click(screen.getByTitle("Editar"));
    const modal = screen.getByText("Editar Pergunta").closest("div.fixed");
    const campo = within(modal).getByPlaceholderText("Nova alternativa...");
    fireEvent.change(campo, { target: { value: "Talvez" } });
    fireEvent.keyDown(campo, { key: "Enter" });
    fireEvent.change(modal.querySelector("textarea"), {
      target: { value: " Nova desc " },
    });
    fireEvent.change(modal.querySelectorAll("select")[1], {
      target: { value: "ALERTA" },
    });
    fireEvent.click(within(modal).getByText("Salvar"));
    await waitFor(() =>
      expect(screen.queryByText("Editar Pergunta")).toBeNull(),
    );
    expect(anamneseApi.updateHabito).toHaveBeenCalledTimes(1);
    const [id, body] = anamneseApi.updateHabito.mock.calls[0];
    expect(id).toBe(10);
    expect(body.categoriaId).toBe("1");
    expect(body.tipoRespostaId).toBe("7");
    expect(body.descricao).toBe("Nova desc");
    expect(body.prioridade).toBe("ALERTA");
    expect(body.alternativas).toEqual([
      { alternativa: "Sim", ordem: 0, id: "1" },
      { alternativa: "Não", ordem: 1, id: "2" },
      { alternativa: "Talvez", ordem: 2 },
    ]);
    expect(await screen.findByText("Nova desc")).toBeTruthy();
  });
  it("erro ao salvar: mensagem do erro ou a padrão; modal continua", async () => {
    const { modal } = await abrirModal();
    anamneseApi.updateHabito
      .mockRejectedValueOnce(new Error("Sem permissão"))
      .mockRejectedValueOnce({ status: 500 });
    fireEvent.click(within(modal).getByText("Salvar"));
    await within(modal).findByText("Sem permissão");
    fireEvent.click(within(modal).getByText("Salvar"));
    await within(modal).findByText("Erro ao salvar pergunta.");
    expect(screen.getByText("Editar Pergunta")).toBeTruthy();
  });
  it("404 ao salvar: fecha o modal e recarrega a lista", async () => {
    const { modal } = await abrirModal();
    anamneseApi.updateHabito.mockRejectedValue({ status: 404 });
    const antes = anamneseApi.listAllHabitos.mock.calls.length;
    fireEvent.click(within(modal).getByText("Salvar"));
    await waitFor(() =>
      expect(screen.queryByText("Editar Pergunta")).toBeNull(),
    );
    await waitFor(() =>
      expect(anamneseApi.listAllHabitos.mock.calls.length).toBe(antes + 1),
    );
  });
  it("pergunta de tipo texto: modal sem bloco de alternativas e corpo sem alternativas", async () => {
    const { modal } = await abrirModal([PALERTA]);
    expect(
      within(modal).queryByPlaceholderText("Nova alternativa..."),
    ).toBeNull();
    anamneseApi.updateHabito.mockResolvedValue(PALERTA);
    fireEvent.click(within(modal).getByText("Salvar"));
    await waitFor(() =>
      expect(anamneseApi.updateHabito).toHaveBeenCalledTimes(1),
    );
    expect(anamneseApi.updateHabito.mock.calls[0][1]).toEqual({
      categoriaId: "2",
      tipoRespostaId: "8",
      descricao: "Alerta Q",
      prioridade: "ALERTA",
    });
  });
});

describe("rede 15 · QuestionManager · excluir", () => {
  async function pronto() {
    setup({ habitos: [P1, PALERTA] });
    const r = render(
      <StrictMode>
        <QuestionManager />
      </StrictMode>,
    );
    await screen.findByText("P1");
    return r;
  }
  it("pede confirmação, cancela e confirma (1 chamada)", async () => {
    await pronto();
    fireEvent.click(screen.getAllByTitle("Excluir")[0]);
    expect(screen.getByText("Remover esta pergunta?")).toBeTruthy();
    expect(screen.getAllByTitle("Excluir").length).toBe(1);
    fireEvent.click(screen.getByText("Cancelar"));
    expect(screen.queryByText("Remover esta pergunta?")).toBeNull();
    fireEvent.click(screen.getAllByTitle("Excluir")[0]);
    anamneseApi.deleteHabito.mockResolvedValue({});
    fireEvent.click(screen.getByText("Confirmar"));
    await waitFor(() => expect(screen.queryByText("P1")).toBeNull());
    expect(anamneseApi.deleteHabito).toHaveBeenCalledTimes(1);
    expect(anamneseApi.deleteHabito).toHaveBeenCalledWith(10);
    expect(screen.getByText("Alerta Q")).toBeTruthy();
  });
  it("409: abre o aviso 'Não foi possível excluir' com role dialog e texto do servidor; Entendi fecha", async () => {
    await pronto();
    fireEvent.click(screen.getAllByTitle("Excluir")[0]);
    anamneseApi.deleteHabito.mockRejectedValue({
      status: 409,
      detail: "Usada na ficha X",
    });
    fireEvent.click(screen.getByText("Confirmar"));
    const dlg = await screen.findByRole("dialog");
    expect(dlg.getAttribute("aria-modal")).toBe("true");
    expect(dlg.getAttribute("aria-labelledby")).toBe("delete-conflict-title");
    expect(within(dlg).getByText("Não foi possível excluir")).toBeTruthy();
    expect(within(dlg).getByText("Usada na ficha X")).toBeTruthy();
    expect(screen.queryByText("Remover esta pergunta?")).toBeNull();
    fireEvent.click(within(dlg).getByText("Entendi"));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByText("P1")).toBeTruthy();
  });
  it("409 sem detalhe usa o texto padrão", async () => {
    await pronto();
    fireEvent.click(screen.getAllByTitle("Excluir")[0]);
    anamneseApi.deleteHabito.mockRejectedValue({ status: 409 });
    fireEvent.click(screen.getByText("Confirmar"));
    const dlg = await screen.findByRole("dialog");
    expect(dlg.textContent).toContain(
      "Essa pergunta está em uso em uma ou mais fichas. Remova-a das fichas antes de excluir.",
    );
  });
  it("outro erro: mensagem no card (detalhe, message ou padrão); card continua", async () => {
    await pronto();
    fireEvent.click(screen.getAllByTitle("Excluir")[0]);
    anamneseApi.deleteHabito
      .mockRejectedValueOnce({ status: 500, detail: "Detalhe 500" })
      .mockRejectedValueOnce(new Error("msg erro"))
      .mockRejectedValueOnce({});
    fireEvent.click(screen.getByText("Confirmar"));
    await screen.findByText("Detalhe 500");
    fireEvent.click(screen.getByText("Confirmar"));
    await screen.findByText("msg erro");
    fireEvent.click(screen.getByText("Confirmar"));
    await screen.findByText("Erro ao excluir.");
    expect(screen.getByText("P1")).toBeTruthy();
    fireEvent.click(screen.getByText("Cancelar"));
    expect(screen.queryByText("Erro ao excluir.")).toBeNull();
  });
  it("clique em Excluir não abre o modal de edição", async () => {
    await pronto();
    fireEvent.click(screen.getAllByTitle("Excluir")[0]);
    expect(screen.queryByText("Editar Pergunta")).toBeNull();
  });
});
