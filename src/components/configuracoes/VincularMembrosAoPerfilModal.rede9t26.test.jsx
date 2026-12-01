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
import { VincularMembrosAoPerfilModal } from "./VincularMembrosAoPerfilModal";
import { retrato } from "./retrato9t26.testutil";

// Rede caixa-preta: árvore inteira (marcação) e corpo exato do PUT.
const d = vi.hoisted(() => ({ update: vi.fn(), ok: vi.fn() }));
vi.mock("../../services/api", () => ({
  equipeApi: { update: (...a) => d.update(...a) },
  getApiErrorToastMessage: (e, p) => e?.message || p,
}));
vi.mock("../../contexts/useToast.js", () => ({
  useToast: () => ({ success: d.ok, error: vi.fn() }),
}));

const ESPERADO =
  "ce3198693bea6449ce5c555c24bc1f54a9da3896eae891beff684c1b392979df";
const usuarios = [
  { id: "a", nomeCompleto: "Ana", perfilAcessoId: "p1", ativo: true },
  {
    id: "b",
    nomeCompleto: "Bruno",
    email: "b@x.invalid",
    perfilAcessoId: "p2",
    ativo: true,
    apareceNaAgenda: true,
    agendaMultiVer: true,
    extra: 1,
  },
];

beforeEach(() => {
  window.matchMedia = vi.fn(() => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  }));
});
afterEach(cleanup);

describe("VincularMembrosAoPerfilModal (9T-26)", () => {
  it("marcação nos estados e corpo da gravação", async () => {
    const visto = {};
    let soltar;
    d.update
      .mockRejectedValueOnce(new Error("nao"))
      .mockReturnValueOnce(new Promise((r) => (soltar = r)));
    const onClose = vi.fn();
    const onSuccess = vi.fn();
    const r = render(
      <VincularMembrosAoPerfilModal
        isOpen
        selectedProfile={{ id: "p1", nome: "Perfil" }}
        usuarios={usuarios}
        perfisAcesso={[{ id: "p2", nome: "Outro" }]}
        onClose={onClose}
        onSuccess={onSuccess}
      />,
    );
    visto.noContainer = r.container.childElementCount;
    visto.aberto = retrato(document.body);
    fireEvent.click(screen.getByLabelText("Selecionar Bruno"));
    const confirmar = () =>
      screen.getByRole("button", { name: "Adicionar 1 colaborador" });
    visto.marcado = retrato(document.body);
    fireEvent.click(confirmar());
    await screen.findByText("Bruno: nao");
    visto.erro = retrato(document.body);
    fireEvent.click(confirmar());
    await screen.findByRole("button", { name: "Salvando..." });
    visto.salvando = retrato(document.body);
    soltar({});
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    visto.chamadas = d.update.mock.calls.map(([id, corpo]) => [
      id,
      Object.keys(corpo)
        .sort()
        .map((k) => `${k}=${String(corpo[k])}`),
    ]);
    visto.sucesso = [onSuccess.mock.calls, d.ok.mock.calls.length];
    fireEvent.change(screen.getByRole("textbox"), {
      target: { value: "zz" },
    });
    visto.vazio = retrato(document.body);

    if (process.env.GRAVAR_9T26)
      writeFileSync(process.env.GRAVAR_9T26, JSON.stringify(visto, null, 1));
    expect(
      createHash("sha256").update(JSON.stringify(visto)).digest("hex"),
    ).toBe(ESPERADO);
  });
});
