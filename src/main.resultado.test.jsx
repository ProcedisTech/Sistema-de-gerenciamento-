import { beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("./components/AppRoot.jsx", () => ({ default: () => null }));
vi.mock("./rotas/roteador.jsx", () => ({
  criarRotas: (elemento) => [{ path: "/", element: elemento }],
}));
vi.mock("./rotas/legado.js", () => ({ consumirChavesAntigas: () => null }));
vi.mock("./pwa/travaAtualizacao.js", () => ({ estaTravado: () => false }));
vi.mock("./pwa/recarregarAoVoltar.js", () => ({ aoMostrarPagina: () => {} }));
vi.mock("./pwa/ehRotaPublica.js", () => ({ ehRotaPublica: () => false }));
vi.mock("./pwa/AvisoAtualizacao.jsx", () => ({ default: () => null }));
vi.mock("./contexts/ToastContext.jsx", () => ({
  ToastProvider: ({ children }) => children,
}));
vi.mock("./styles/index.css", () => ({}));

describe("subida com o elemento root", () => {
  beforeAll(async () => {
    sessionStorage.setItem("chunk_reload_attempted", "true");
    document.body.innerHTML = '<div id="root"></div>';
    await import("./main.jsx");
  });

  it("apaga a chave de recarga depois de subir", () => {
    expect(sessionStorage.getItem("chunk_reload_attempted")).toBeNull();
    expect(document.body.textContent).not.toContain("Falha ao carregar o app");
  });

  it("ignora o aviso do ResizeObserver", () => {
    window.dispatchEvent(
      new ErrorEvent("error", {
        message: "ResizeObserver loop limit exceeded",
      }),
    );
    expect(document.body.textContent).not.toContain("Falha ao carregar o app");
  });

  it("recarrega uma vez quando o modulo dinamico falha", () => {
    const recarregar = vi.fn();
    vi.stubGlobal("location", {
      ...window.location,
      reload: recarregar,
      pathname: "/",
    });
    window.dispatchEvent(
      new ErrorEvent("error", {
        message: "Failed to fetch dynamically imported module",
      }),
    );
    expect(sessionStorage.getItem("chunk_reload_attempted")).toBe("true");
    expect(recarregar).toHaveBeenCalledTimes(1);
    vi.unstubAllGlobals();
  });
});
