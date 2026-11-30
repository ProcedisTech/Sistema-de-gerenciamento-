import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  ViewportDialog,
  VIEWPORT_DIALOG_OPEN_EVENT,
} from "./ViewportDialog.jsx";

function mockMotion(reduced) {
  window.matchMedia = vi.fn().mockImplementation((query) => ({
    matches: reduced,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
}

function Dlg({ open = true, onDismiss, children, ...rest }) {
  return (
    <ViewportDialog open={open} onDismiss={onDismiss} titleId="t1" {...rest}>
      <h2 id="t1">Titulo</h2>
      <button type="button">Um</button>
      <button type="button">Dois</button>
      {children}
    </ViewportDialog>
  );
}

const fundo = () => screen.getByRole("dialog").previousElementSibling;

function tecla(key, extra = {}) {
  const ev = new KeyboardEvent("keydown", {
    key,
    bubbles: true,
    cancelable: true,
    ...extra,
  });
  window.dispatchEvent(ev);
  return ev;
}

describe("ViewportDialog", () => {
  beforeEach(() => {
    mockMotion(true);
  });
  afterEach(() => {
    vi.useRealTimers();
    document.body.style.overflow = "";
  });

  it("fechado nao renderiza nada", () => {
    render(<Dlg open={false} />);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("aberto: portal no body, aria e classe extra", () => {
    const { container } = render(<Dlg className="extra-x" />);
    const d = screen.getByRole("dialog");
    expect(container).toBeEmptyDOMElement();
    expect(document.body.contains(d)).toBe(true);
    expect(d).toHaveAttribute("aria-modal", "true");
    expect(d).toHaveAttribute("aria-labelledby", "t1");
    expect(d).toHaveAttribute("tabindex", "-1");
    expect(d.className).toContain("extra-x");
    expect(d.className).toContain("opacity-100");
  });

  it("usa labelledBy quando nao ha titleId", () => {
    render(
      <ViewportDialog open labelledBy="outro">
        <p>x</p>
      </ViewportDialog>,
    );
    expect(screen.getByRole("dialog")).toHaveAttribute(
      "aria-labelledby",
      "outro",
    );
  });

  it("fundo e aria-hidden e o clique chama onDismiss", async () => {
    const onDismiss = vi.fn();
    render(<Dlg onDismiss={onDismiss} />);
    expect(fundo()).toHaveAttribute("aria-hidden", "true");
    await userEvent.setup().click(fundo());
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it("Escape chama onDismiss, exceto em campo editavel", () => {
    const onDismiss = vi.fn();
    render(<Dlg onDismiss={onDismiss} />);
    const ev = tecla("Escape");
    expect(ev.defaultPrevented).toBe(true);
    expect(onDismiss).toHaveBeenCalledTimes(1);

    const campo = document.createElement("input");
    document.body.appendChild(campo);
    campo.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
    );
    expect(onDismiss).toHaveBeenCalledTimes(1);
    campo.remove();
  });

  it("Escape sem onDismiss nao quebra", () => {
    render(<Dlg />);
    expect(() => tecla("Escape")).not.toThrow();
  });

  it("emite o evento de abertura e trava o scroll do body", () => {
    const ouvinte = vi.fn();
    document.addEventListener(VIEWPORT_DIALOG_OPEN_EVENT, ouvinte);
    const { rerender } = render(<Dlg />);
    expect(ouvinte).toHaveBeenCalledTimes(1);
    expect(document.body.style.overflow).toBe("hidden");
    rerender(<Dlg open={false} />);
    expect(document.body.style.overflow).toBe("");
    document.removeEventListener(VIEWPORT_DIALOG_OPEN_EVENT, ouvinte);
  });

  it("foco inicial no painel, ou no elemento marcado", () => {
    vi.useFakeTimers();
    const { unmount } = render(<Dlg />);
    act(() => vi.runAllTimers());
    expect(screen.getByRole("dialog")).toHaveFocus();
    unmount();
    render(
      <ViewportDialog open titleId="t">
        <button type="button">a</button>
        <button type="button" data-dialog-initial-focus>
          b
        </button>
      </ViewportDialog>,
    );
    act(() => vi.runAllTimers());
    expect(screen.getByText("b")).toHaveFocus();
  });

  it("Tab circula entre primeiro e ultimo", () => {
    render(<Dlg />);
    const [um, dois] = screen.getAllByRole("button");
    dois.focus();
    expect(tecla("Tab").defaultPrevented).toBe(true);
    expect(um).toHaveFocus();
    expect(tecla("Tab", { shiftKey: true }).defaultPrevented).toBe(true);
    expect(dois).toHaveFocus();
  });

  it("Tab sem focaveis mantem o foco no painel", () => {
    render(
      <ViewportDialog open titleId="t">
        <p>so texto</p>
      </ViewportDialog>,
    );
    expect(tecla("Tab").defaultPrevented).toBe(true);
    expect(screen.getByRole("dialog")).toHaveFocus();
  });

  it("ao fechar devolve o foco ao elemento anterior", () => {
    const origem = document.createElement("button");
    document.body.appendChild(origem);
    origem.focus();
    const { rerender } = render(<Dlg />);
    screen.getByRole("dialog").focus();
    rerender(<Dlg open={false} />);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(origem).toHaveFocus();
    origem.remove();
  });

  it("com animacao: entra invisivel, fica visivel e sai apos 150ms", () => {
    mockMotion(false);
    vi.useFakeTimers();
    const { rerender } = render(<Dlg />);
    expect(screen.getByRole("dialog").className).toContain("opacity-0");
    expect(fundo().className).toContain("opacity-0");
    act(() => vi.advanceTimersByTime(50));
    expect(screen.getByRole("dialog").className).toContain("opacity-100");
    expect(fundo().className).toContain("opacity-100");
    rerender(<Dlg open={false} />);
    expect(screen.getByRole("dialog").className).toContain("opacity-0");
    act(() => vi.advanceTimersByTime(149));
    expect(screen.queryByRole("dialog")).not.toBeNull();
    act(() => vi.advanceTimersByTime(2));
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
