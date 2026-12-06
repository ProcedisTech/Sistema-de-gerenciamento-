// Rede temporaria do lote 9T-08: impressao digital do DOM e das chamadas forcadas de Salvar.
import { createHash } from "node:crypto";
import React from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { HorarioClinicaPanel } from "./HorarioClinicaPanel.jsx";
import { HorarioSemanaEditor } from "./HorarioSemanaEditor.jsx";

const m = vi.hoisted(() => ({
  buscar: vi.fn(),
  atualizar: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
  papel: { isDono: true },
}));

vi.mock("../../services/api.js", () => ({
  organizacoesHorariosApi: { buscar: m.buscar, atualizar: m.atualizar },
  getApiErrorToastMessage: (erro, reserva) => erro?.message || reserva,
}));
vi.mock("../../hooks/usePapel.js", () => ({ usePapel: () => m.papel }));
vi.mock("../../contexts/useToast.js", () => {
  const toast = { success: m.success, error: m.error };
  return { useToast: () => toast };
});
vi.mock("../../contexts/OrgContext.jsx", () => ({ useOrg: () => ({ orgId: "org-1" }) }));

const digital = (texto) => createHash("sha256").update(texto).digest("hex").slice(0, 16);
const T = (horaInicio, horaFim) => ({ horaInicio, horaFim });
const semana = (sobre = {}) =>
  Array.from({ length: 7 }, (_, i) => sobre[i] ?? { ativo: false, turnos: [] });
const cheia = semana({
  0: { ativo: true, turnos: [T("08:00", "12:00")] },
  1: { ativo: true, turnos: [T("07:00", "12:00"), T("13:00", "19:00")] },
  3: { ativo: true, turnos: [T("08:00", "12:00"), T("11:00", "14:00")] },
});
const grade = [{ diaSemana: 1, horaInicio: "08:00", horaFim: "18:00", ativo: true }];
const html = (props) => {
  const { container, unmount } = render(<HorarioSemanaEditor onChange={() => {}} {...props} />);
  const saida = digital(container.innerHTML);
  unmount();
  return saida;
};
const forcar = (botao) =>
  botao[Object.keys(botao).find((n) => n.startsWith("__reactProps"))].onClick();

afterEach(() => cleanup());

describe("lote 9T-08", () => {
  it("DOM do editor em cada estado", () => {
    expect({
      vazio: html({ diasConfig: semana() }),
      semGrade: html({ diasConfig: cheia }),
      comGrade: html({ diasConfig: cheia, gradeClinica: grade }),
      travado: html({ diasConfig: cheia, gradeClinica: grade, disabled: true }),
      limite: html({ diasConfig: cheia, maxTurnos: 1 }),
    }).toEqual({
      vazio: "2bd9ef25aa624318",
      semGrade: "c5767d376db5f867",
      comGrade: "d088a73918a6599a",
      travado: "1ca448e3f3c1d2cd",
      limite: "9ab9ed38b8294a1e",
    });
  });

  it("DOM do painel e chamadas forcadas de Salvar", { timeout: 30000 }, async () => {
    const saida = {};
    const retrato = (nome) => {
      saida[nome] = [
        m.atualizar.mock.calls.length,
        m.success.mock.calls.length,
        m.error.mock.calls.length,
        digital(String(m.error.mock.calls.at(-1)?.[0] ?? "")),
      ].join(" ");
    };
    for (const isDono of [true, false]) {
      m.papel.isDono = isDono;
      m.buscar.mockResolvedValue(grade);
      m.atualizar.mockReset().mockReturnValue(new Promise(() => {}));
      m.success.mockReset();
      m.error.mockReset();
      const { container } = render(<HorarioClinicaPanel />);
      const botao = await screen.findByRole("button", { name: "Salvar" });
      saida[`dom ${isDono}`] = digital(container.innerHTML);
      await act(async () => {
        forcar(botao);
      });
      retrato(`limpo ${isDono}`);
      cleanup();
      if (!isDono) continue;
      m.atualizar.mockClear();
      m.success.mockReset();
      render(<HorarioClinicaPanel />);
      fireEvent.click(await screen.findByRole("switch", { name: "Domingo inativo" }));
      const b = screen.getByRole("button", { name: "Salvar" });
      await act(async () => {
        forcar(b);
      });
      await act(async () => {
        forcar(screen.getByRole("button", { name: /Salva/ }));
      });
      retrato("duas vezes");
      cleanup();
    }
    expect(saida).toEqual({
      "dom true": "295dda80c7335195", // 06/12: barra fixa de salvar
      "limpo true": "1 0 0 e3b0c44298fc1c14",
      "duas vezes": "2 0 0 e3b0c44298fc1c14",
      "dom false": "1c2f3c3ac84b9e1f",
      "limpo false": "0 0 1 368a744cb0adecb9",
    });
  });
});
