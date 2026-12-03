import React from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PerfilClinicoBloco } from "./perfil-clinico/PerfilClinicoBloco.jsx";
import { DocumentosAssinadosTab } from "./patients/documentos/DocumentosAssinadosTab.jsx";

vi.mock("../services/api", () => ({ getFreshToken: async () => "t" }));
vi.mock("../contexts/OrgContext.jsx", () => ({
  useOrg: () => ({ orgId: "o" }),
}));
vi.mock("../contexts/useAviso.js", () => ({ useAviso: () => {} }));
const gerar = vi.hoisted(() => vi.fn(async () => {}));
vi.mock("../utils/pdfGenerator", () => ({ generateTermoPdf: gerar }));
vi.mock("./termos/TermoIntegridadeSelo.jsx", () => ({
  TermoIntegridadeSelo: () => null,
}));

const AVISO = "O conteúdo deste documento não está disponível para download.";

async function montar(extra) {
  vi.stubGlobal("fetch", async () => ({
    ok: true,
    json: async () => [
      { id: 1, titulo: "T", statusCodigo: "ASSINADO", ...extra },
    ],
  }));
  render(<DocumentosAssinadosTab pacienteId="p" />);
  await screen.findByText("T");
}

describe("rede 9T-16 - download do documento assinado", () => {
  beforeEach(() => gerar.mockClear());

  it.each([
    ["ausente", {}],
    ["nulo", { conteudoSnapshot: null }],
    ["vazio", { conteudoSnapshot: "" }],
    ["zero", { conteudoSnapshot: 0 }],
  ])("conteudo %s: avisa e nao gera PDF", async (_nome, extra) => {
    await montar(extra);
    expect(screen.getByText(AVISO)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Baixar PDF" })).toBeDisabled();
    expect(gerar).not.toHaveBeenCalled();
  });

  it.each([
    ["so espacos", { conteudoSnapshot: "   " }],
    ["recusado", { conteudoSnapshot: "x", statusCodigo: "RECUSADO" }],
  ])("conteudo %s: gera PDF sem aviso", async (_nome, extra) => {
    await montar(extra);
    await userEvent.click(screen.getByRole("button", { name: "Baixar PDF" }));
    expect(gerar).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(AVISO)).toBeNull();
  });
});

describe("rede 9T-16 - cabecalho das secoes do perfil clinico", () => {
  it("cada secao abre com uma div de icone e h4", () => {
    const { container } = render(
      <PerfilClinicoBloco
        state={{
          alergias: [],
          alergiasPrincipioAtivo: [],
          medicamentosEmUso: [],
          antecedentes: [],
        }}
        load={() => {}}
      />,
    );
    const secoes = [...container.querySelectorAll("section")];
    expect(secoes).toHaveLength(4);
    for (const secao of secoes) {
      const topo = secao.firstElementChild;
      expect(topo.tagName).toBe("DIV");
      expect(topo.getAttributeNames()).toEqual(["class"]);
      expect(topo.className).toBe("mb-3 flex items-center gap-1.5");
      expect([...topo.children].map((c) => c.tagName)).toEqual(["svg", "H4"]);
    }
  });
});
