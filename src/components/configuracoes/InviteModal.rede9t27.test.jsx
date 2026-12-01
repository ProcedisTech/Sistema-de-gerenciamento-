// Rede de caixa-preta: estrutura da janela do convite, foco, rolagem e teclado.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const dobles = vi.hoisted(() => ({
  toast: { success: vi.fn(), error: vi.fn() },
  criar: vi.fn(),
}));

vi.mock("../../contexts/useToast.js", () => ({ useToast: () => dobles.toast }));
vi.mock("../hooks/useAgoraDaClinica.js", () => {
  const relogio = { hojeIso: "2026-10-04" };
  return { useAgoraDaClinica: () => relogio };
});
vi.mock("../../hooks/useEstadosCivis.js", () => {
  const retorno = { estadosCivis: [], loading: false };
  return { useEstadosCivis: () => retorno };
});
vi.mock("./criarAcessoConvite", () => ({ criarAcessoConvite: dobles.criar }));

import { InviteModal } from "./InviteModal";

let onClose;
const montar = () =>
  render(
    <InviteModal
      roles={[]}
      perfisAcesso={[]}
      permissoes={[]}
      especialidadesList={[{ id: "e1", nome: "Odontologia" }]}
      fetchHeaders={async () => ({})}
      onClose={onClose}
      onSuccess={vi.fn()}
    />,
  );

beforeEach(() => {
  onClose = vi.fn();
  document.body.style.overflow = "auto";
});
afterEach(() => {
  vi.clearAllMocks();
  cleanup();
  document.body.style.overflow = "";
});

describe("InviteModal (estrutura)", () => {
  it("sai por portal no body, em um formulário modal que recebe o foco", () => {
    const { container, baseElement } = montar();
    expect(container.childElementCount).toBe(0);
    const janela = screen.getByRole("dialog");
    expect(janela.tagName).toBe("FORM");
    expect(janela).toHaveAttribute("aria-modal", "true");
    expect(janela).toHaveAttribute("tabindex", "-1");
    expect(janela.parentElement.parentElement.parentElement).toBe(baseElement);
    expect(document.activeElement).toBe(janela);
  });

  it("trava a rolagem; ao desmontar devolve rolagem, foco e solta o teclado", () => {
    const origem = document.body.appendChild(document.createElement("button"));
    origem.focus();
    const { unmount } = montar();
    expect(document.body.style.overflow).toBe("hidden");
    unmount();
    expect(document.body.style.overflow).toBe("auto");
    expect(document.activeElement).toBe(origem);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(onClose).not.toHaveBeenCalled();
    origem.remove();
  });

  it("Escape fecha uma vez e não segue para o tratamento do Tab", () => {
    montar();
    const ev = new KeyboardEvent("keydown", {
      key: "Escape",
      bubbles: true,
      cancelable: true,
    });
    document.dispatchEvent(ev);
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(ev.defaultPrevented).toBe(false);
  });

  it("controles: tipos, ids e rótulos; mostrar a senha não envia", () => {
    montar();
    const olho = screen.getByRole("button", { name: "Mostrar senha" });
    expect(olho).toHaveAttribute("type", "button");
    fireEvent.click(olho);
    expect(
      screen.getByRole("button", { name: "Ocultar senha" }),
    ).toBeInTheDocument();
    expect(dobles.toast.error).not.toHaveBeenCalled();
    expect(
      screen.getByRole("checkbox", { name: "Odontologia" }),
    ).not.toBeChecked();
    expect(document.getElementById("invite-cep")).toHaveAttribute(
      "aria-label",
      "CEP",
    );
    const perfil = document.getElementById("invite-perfil");
    expect(perfil.tagName).toBe("SELECT");
    expect(perfil).toBe(screen.getByLabelText("Perfil de acesso"));
    expect(perfil.attributes.getNamedItem("aria-label")?.value).toBe(
      "Perfil de acesso",
    );
  });
});
