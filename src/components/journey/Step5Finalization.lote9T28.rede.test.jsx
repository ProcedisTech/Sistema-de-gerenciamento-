// Rede caixa-preta: fotos do resumo quando não há fotos do procedimento (vêm do lote).
import React from "react";
import { fireEvent, render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Step5Finalization } from "./Step5Finalization.jsx";

vi.mock("../../contexts/useToast.js", () => ({
  useToast: () => ({ error() {} }),
}));
vi.mock("../../services/api.js", () => ({ perfilApi: {} }));
vi.mock("../hooks/useAgoraDaClinica.js", () => ({
  useAgoraDaClinica: () => ({ fuso: "UTC" }),
}));

const montar = (props) =>
  render(<Step5Finalization setStep5Errors={() => {}} {...props} />);
const fontes = (container) =>
  [...container.querySelectorAll("img")].map((i) => i.getAttribute("src"));
const item = (...urls) => ({
  procedimentoNome: "A",
  fotosSnapshot: urls.map((url) => ({ url })),
});

describe("Step5Finalization — fotos do lote", () => {
  it("junta as fotos guardadas nos itens, na ordem, com Anotar por posição", () => {
    const anotar = vi.fn();
    const tela = montar({
      procedimentosLote: [
        item("u1", "u2"),
        { procedimentoNome: "B" },
        item("u3"),
      ],
      onAnnotateProcedurePhoto: anotar,
    });
    expect(fontes(tela.container)).toEqual(["u1", "u2", "u3"]);
    fireEvent.click(tela.getAllByRole("button", { name: "Anotar" })[2]);
    expect(anotar.mock.calls).toEqual([[2]]);
  });

  it("as fotos do procedimento têm prioridade sobre as dos itens", () => {
    const tela = montar({
      procedimentosLote: [item("u1")],
      fotosProcedimento: [{ url: "p1" }],
    });
    expect(fontes(tela.container)).toEqual(["p1"]);
  });

  it.each([
    ["lista vazia", [item()]],
    ["valor que não é lista", [{ procedimentoNome: "A", fotosSnapshot: "u1" }]],
    ["lote vazio", []],
    ["lote nulo", null],
  ])("sem fotos (%s) não há imagem nem o bloco", (_nome, procedimentosLote) => {
    const tela = montar({ procedimentosLote, nomeProcedimento: "X" });
    expect(fontes(tela.container)).toEqual([]);
    expect(tela.queryByText("Registro Fotográfico")).toBeNull();
  });
});
