import { createHash } from "node:crypto";
import React from "react";
import {
  act,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));

vi.mock("../../services/api", () => ({
  acessoPublicoApi: { buscar: vi.fn(), atualizar: vi.fn() },
  anamneseApi: {
    listarFichas: vi.fn(),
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
  getApiErrorDetail: () => null,
}));
vi.mock("../../contexts/useToast", () => ({ useToast: () => toast }));
vi.mock("../../hooks/usePapel.js", async (orig) => ({
  ...(await orig()),
  usePapel: () => ({ hasPerm: () => true }),
}));

import {
  acessoPublicoApi,
  anamneseApi,
  dimensoesApi,
} from "../../services/api";
import { AgendaRailCardActions } from "../agenda/AgendaRailCardActions.jsx";
import { AnamneseConfigPublicaPanel } from "./AnamneseConfigPublicaPanel.jsx";
import { QuestionManager } from "./QuestionManager.jsx";

const digital = (t) => createHash("sha1").update(t).digest("hex").slice(0, 16);

let erros;
beforeEach(() => {
  vi.clearAllMocks();
  erros = vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
});
const semAvisoDeChave = () =>
  expect(
    erros.mock.calls.filter((c) => String(c[0]).includes('"key"')).length,
  ).toBe(0);

describe("rede 9T-04 · trilho", () => {
  it("DOM de cada combinação igual (impressão digital)", () => {
    const todos = ["anamnese", "whatsapp", "reagendar", "cancelar"];
    const combos = [];
    for (const primary of ["confirmar", "iniciar", "voltar", null])
      for (const secondary of [todos, ["anamnese"], ["whatsapp"], []])
        for (const compact of [false, true])
          combos.push({ actions: { primary, secondary }, compact });
    const html = combos.map((p) => {
      const r = render(
        <AgendaRailCardActions {...p} onCancelar={() => {}} />,
      );
      const s = r.container.innerHTML;
      r.unmount();
      return s;
    });
    expect(digital(html.join("\n"))).toBe("2ab9ec97e599dcd1");
    semAvisoDeChave();
  });

  it("anamnese: clique repassa o agendamento; primário não envia formulário", () => {
    const enviar = vi.fn();
    const submit = vi.fn((e) => e.preventDefault());
    const appt = { id: 1 };
    render(
      <form onSubmit={submit}>
        <AgendaRailCardActions
          appointment={appt}
          actions={{ primary: "confirmar", secondary: ["anamnese"] }}
          onEnviarAnamnese={enviar}
        />
      </form>,
    );
    screen.getAllByRole("button").forEach((b) => fireEvent.click(b));
    expect(enviar.mock.calls).toEqual([[appt]]);
    expect(submit).not.toHaveBeenCalled();
  });
});

describe("rede 9T-04 · painel público", () => {
  async function montar() {
    acessoPublicoApi.buscar.mockResolvedValue({ slug: "a" });
    anamneseApi.listarFichas.mockResolvedValue([]);
    const r = render(<AnamneseConfigPublicaPanel />);
    await screen.findByText("Endereço público");
    return r;
  }
  for (const [nome, ok] of [
    ["sucesso", true],
    ["erro", false],
  ]) {
    it(`salvando: bloqueia reenvio e libera depois de ${nome}`, async () => {
      let fim;
      acessoPublicoApi.atualizar.mockReturnValue(
        new Promise((res, rej) => {
          fim = ok ? res : rej;
        }),
      );
      const { container } = await montar();
      // barra fixa (06/12): Salvar só acende com alteração
      fireEvent.click(screen.getByRole("button", { name: "1 ano" }));
      const form = container.querySelector("form");
      // a barra vai por portal para o body
      const botao = screen.getByRole("button", { name: "Salvar alterações" });
      const evento = new Event("submit", { bubbles: true, cancelable: true });
      act(() => {
        form.dispatchEvent(evento);
      });
      expect(evento.defaultPrevented).toBe(true);
      expect(botao.disabled).toBe(true);
      fireEvent.submit(form);
      expect(acessoPublicoApi.atualizar).toHaveBeenCalledTimes(1);
      await act(async () => fim(new Error("x")));
      // gravou: nada pendente, Salvar apaga; falhou: alteração segue, Salvar volta
      expect(botao.disabled).toBe(ok);
      expect(toast.success).toHaveBeenCalledTimes(ok ? 1 : 0);
      expect(toast.error).toHaveBeenCalledTimes(ok ? 0 : 1);
    });
  }
  it("DOM carregado igual, com e sem slug (impressão digital)", async () => {
    const a = await montar();
    const comSlug = a.container.innerHTML;
    a.unmount();
    acessoPublicoApi.buscar.mockResolvedValue({});
    const b = render(<AnamneseConfigPublicaPanel />);
    await screen.findByText("Endereço público");
    expect(
      digital((comSlug + b.container.innerHTML).replace(/_r_\w+_|:r\w+:/g, "")),
    ).toBe("a6d8da8aa82d5192"); // 06/12: barra fixa de salvar
    semAvisoDeChave();
  });
});

describe("rede 9T-04 · alternativas", () => {
  const P = {
    id: 10,
    descricao: "P1",
    categoriaId: 1,
    categoriaNome: "Cat",
    tipoResposta: "escolha_unica",
    prioridade: "NORMAL",
    alternativas: [
      { id: 1, alternativa: "a", ordem: 1 },
      { id: 2, alternativa: "b", ordem: 2 },
      { id: 3, alternativa: "c", ordem: 3 },
    ],
  };
  async function montar() {
    anamneseApi.listCategorias.mockResolvedValue([{ id: 1, nome: "Cat" }]);
    dimensoesApi.tiposResposta.mockResolvedValue([
      { tipo_resposta_id: 7, tipo: "escolha_unica" },
    ]);
    anamneseApi.listAllHabitos.mockResolvedValue([P]);
    anamneseApi.listFichas.mockResolvedValue([]);
    const r = render(<QuestionManager />);
    await screen.findByText("P1");
    return r;
  }
  const textos = (raiz) => [...raiz.querySelectorAll("span.flex-1")];
  const remover = (span) => {
    const bs = span.parentElement.querySelectorAll("button");
    fireEvent.click(bs[bs.length - 1]);
  };
  const enter = (campo, v) => {
    fireEvent.change(campo, { target: { value: v } });
    fireEvent.keyDown(campo, { key: "Enter" });
  };

  it("criar: DOM das linhas, identidade dos nós ao remover e repetida não entra", async () => {
    const { container } = await montar();
    fireEvent.click(screen.getByText("Nova Pergunta"));
    const sels = container.querySelectorAll("form select");
    fireEvent.change(sels[0], { target: { value: "1" } });
    fireEvent.change(sels[1], { target: { value: "7" } });
    const campo = screen.getByPlaceholderText(
      "Digitar alternativa e pressionar Enter...",
    );
    for (const v of ["a", "b", "c", "A "]) enter(campo, v);
    const form = container.querySelector("form");
    expect(textos(form).map((s) => s.textContent)).toEqual(["a", "b", "c"]);
    const lista = textos(form)[0].parentElement.parentElement;
    expect(digital(lista.innerHTML)).toBe("aa07ed46a3e8626d");
    const antes = textos(form).map((s) => s.parentElement);
    remover(textos(form)[0]);
    const depois = textos(form).map((s) => s.parentElement);
    expect(depois.map((n) => antes.indexOf(n))).toEqual([0, 1]);
    semAvisoDeChave();
  });

  it("editar: DOM das linhas, identidade dos nós ao remover e repetida não entra", async () => {
    await montar();
    fireEvent.click(screen.getByTitle("Editar"));
    const modal = screen.getByText("Editar Pergunta").closest("div.fixed");
    enter(within(modal).getByPlaceholderText("Nova alternativa..."), " B");
    expect(textos(modal).map((s) => s.textContent)).toEqual(["a", "b", "c"]);
    const antes = textos(modal).map((s) => s.parentElement);
    const html = antes[0].parentElement.innerHTML;
    expect(digital(html.replace(/Dnd\w+-\d+/g, ""))).toBe("ffdba317c2461ed2");
    remover(textos(modal)[0]);
    const depois = textos(modal).map((s) => s.parentElement);
    expect(depois.map((n) => antes.indexOf(n))).toEqual([1, 2]);
    semAvisoDeChave();
  });
});
