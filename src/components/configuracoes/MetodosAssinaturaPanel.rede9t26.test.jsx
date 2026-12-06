import React from "react";
import process from "node:process";
import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { MetodosAssinaturaPanel } from "./MetodosAssinaturaPanel";
import { retrato } from "./retrato9t26.testutil";

// Rede caixa-preta: árvore inteira em cada estado e recarga ao trocar de clínica.
const d = vi.hoisted(() => ({
  getMinhas: vi.fn(),
  atualizar: vi.fn(),
  toast: { success: vi.fn(), error: vi.fn() },
}));
vi.mock("../../services/api.js", () => ({
  organizacaoApi: {
    getMinhas: (...a) => d.getMinhas(...a),
    atualizar: (...a) => d.atualizar(...a),
  },
  getApiErrorToastMessage: (e, p) => e?.message || p,
}));
vi.mock("../../contexts/useToast.js", () => ({ useToast: () => d.toast }));
vi.mock("../../contexts/OrgContext.jsx", () => ({
  useOrg: () => ({ orgId: d.orgId }),
}));
vi.mock("../../hooks/usePapel.js", () => ({
  usePapel: () => ({ canSeeConfigClinica: d.pode }),
}));

// Regravado em 06/12 (barra fixa de salvar: nova árvore e um clique antes de salvar).
const ESPERADO =
  "b00a6b1068a020c69947e576b02697810a4e3c7dfddc110664e07f0e67752ec3";
const SALVAR = { name: "Salvar configurações" };

// O estilo do subtítulo é livre (só aparência); todo o resto da árvore fica travado.
function semClasseDoSubtitulo(no) {
  if (!Array.isArray(no)) return no;
  const filhos = no.map(semClasseDoSubtitulo);
  const ehSubtitulo =
    filhos[0] === "P" && String(filhos[3]?.[0]).startsWith("Escolha quais");
  if (ehSubtitulo) filhos[1] = filhos[1].filter(([n]) => n !== "class");
  return filhos;
}

beforeEach(() => {
  d.orgId = "org-1";
  d.pode = true;
});
afterEach(cleanup);

describe("MetodosAssinaturaPanel (9T-26)", () => {
  it("marcação nos estados e recarga por clínica", async () => {
    const visto = {};
    let soltar;
    d.getMinhas.mockRejectedValueOnce(new Error("caiu")).mockResolvedValue([
      { id: "org-1", permiteAssinaturaLink: false },
      { id: "org-2", permiteAssinaturaTablet: false },
    ]);
    d.atualizar.mockReturnValue(new Promise((r) => (soltar = r)));
    const r = render(<MetodosAssinaturaPanel />);
    visto.carregando = retrato(r.container);
    await screen.findByText("caiu");
    visto.erro = retrato(r.container);
    fireEvent.click(screen.getByRole("button"));
    await screen.findByRole("button", SALVAR);
    visto.carregado = retrato(r.container);

    d.orgId = "org-2";
    r.rerender(<MetodosAssinaturaPanel />);
    await screen.findByRole("button", SALVAR);
    visto.outraClinica = [retrato(r.container), d.getMinhas.mock.calls.length];

    // barra fixa (06/12): Salvar só acende com alteração
    fireEvent.click(screen.getAllByRole("checkbox")[2]);
    fireEvent.click(screen.getByRole("button", SALVAR));
    visto.salvando = retrato(r.container);
    soltar({});
    await waitFor(() => expect(d.toast.success).toHaveBeenCalled());
    await screen.findByRole("button", SALVAR);
    visto.gravou = [d.atualizar.mock.calls, d.getMinhas.mock.calls.length];

    screen.getAllByRole("checkbox").forEach((c) => {
      if (c.checked) fireEvent.click(c);
    });
    visto.nenhum = retrato(r.container);

    d.pode = false;
    r.rerender(<MetodosAssinaturaPanel />);
    visto.semPermissao = retrato(r.container);
    d.orgId = "";
    r.rerender(<MetodosAssinaturaPanel />);
    await screen.findByText("Organização não definida.");
    visto.semClinica = [retrato(r.container), d.getMinhas.mock.calls.length];

    if (process.env.GRAVAR_9T26)
      writeFileSync(process.env.GRAVAR_9T26, JSON.stringify(visto, null, 1));
    const texto = JSON.stringify(
      Object.fromEntries(
        Object.entries(visto).map(([k, v]) => [k, semClasseDoSubtitulo(v)]),
      ),
    );
    expect(createHash("sha256").update(texto).digest("hex")).toBe(ESPERADO);
  });
});
