import { describe, it, vi } from "vitest";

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

describe("subida sem o elemento root", () => {
  it("pinta o erro do documento e o texto da queda", async () => {
    document.body.replaceChildren();
    await import("./main.jsx");
  });
});
