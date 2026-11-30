import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Rede (caixa-preta) do main.jsx: roda o original e grava o que ele faz.
 * Cada caso sobe o módulo de novo (resetModules) e tira os ouvintes da janela no fim.
 * App, roteador, avisos e provedor viram dublês que guardam o que receberam.
 */
const h = vi.hoisted(() => ({
  css: 0,
  renders: [],
  roots: [],
  criarRoot: null,
  criarRotas: null,
  consumir: null,
  routers: [],
  rotasArgs: [],
  travado: () => false,
  pageshow: [],
  rotaPublica: null,
  rotaPublicaArgs: [],
  consumirArgs: [],
}));

vi.mock("./styles/index.css", () => {
  h.css += 1;
  return {};
});
vi.mock("./components/AppRoot.jsx", () => ({
  default: function AppRoot() {
    return null;
  },
}));
vi.mock("./contexts/ToastContext.jsx", () => ({
  ToastProvider: function ToastProvider({ children }) {
    return children;
  },
}));
vi.mock("./pwa/AvisoAtualizacao.jsx", () => ({
  default: function AvisoAtualizacao() {
    return null;
  },
}));
vi.mock("./pwa/travaAtualizacao.js", () => ({
  estaTravado: () => h.travado(),
}));
vi.mock("./pwa/recarregarAoVoltar.js", () => ({
  aoMostrarPagina: (...a) => {
    h.pageshow.push(a);
  },
}));
vi.mock("./pwa/ehRotaPublica.js", () => ({
  ehRotaPublica: (...a) => {
    h.rotaPublicaArgs.push(a);
    return h.rotaPublica(...a);
  },
}));
vi.mock("./rotas/legado.js", () => ({
  consumirChavesAntigas: (...a) => {
    h.consumirArgs.push(a);
    return h.consumir(...a);
  },
}));
vi.mock("./rotas/roteador.jsx", () => ({
  criarRotas: (...a) => {
    h.rotasArgs.push(a);
    return h.criarRotas(...a);
  },
}));
vi.mock("react-router", () => ({
  createBrowserRouter: (...a) => {
    const r = { marca: "roteador", args: a };
    h.routers.push(r);
    return r;
  },
  RouterProvider: function RouterProvider() {
    return null;
  },
}));
vi.mock("react-dom/client", () => ({
  default: { createRoot: (...a) => h.criarRoot(...a) },
  createRoot: (...a) => h.criarRoot(...a),
}));

const TEXTO_FALLBACK =
  "Encontramos um erro de inicializacao. Recarregue a pagina e, se persistir, reinicie o servidor de desenvolvimento.";
let ouvintes = [];
let recarregar;
let espiao;

function prepararDom(comRaiz = true) {
  document.body.innerHTML = comRaiz ? '<div id="root"></div>' : "";
}
async function subir() {
  vi.resetModules();
  await import("./main.jsx");
}
function disparaErro({ message, error } = {}) {
  window.dispatchEvent(new ErrorEvent("error", { message, error }));
}
function disparaRejeicao(reason) {
  window.dispatchEvent(
    Object.assign(new Event("unhandledrejection"), { reason }),
  );
}
const corpo = () => document.body.textContent;

beforeEach(() => {
  h.css = 0;
  h.renders.length = 0;
  h.roots.length = 0;
  h.routers.length = 0;
  h.rotasArgs.length = 0;
  h.pageshow.length = 0;
  h.rotaPublicaArgs.length = 0;
  h.consumirArgs.length = 0;
  h.travado = () => false;
  h.rotaPublica = () => false;
  h.consumir = () => null;
  h.criarRotas = (el) => [{ path: "/", element: el }];
  h.criarRoot = (el) => {
    h.roots.push(el);
    return { render: (arvore) => h.renders.push(arvore) };
  };
  sessionStorage.clear();
  ouvintes = [];
  const original = window.addEventListener.bind(window);
  espiao = vi
    .spyOn(window, "addEventListener")
    .mockImplementation((tipo, fn, op) => {
      ouvintes.push([tipo, fn, op]);
      return original(tipo, fn, op);
    });
  recarregar = vi.fn();
  vi.stubGlobal("location", {
    ...window.location,
    pathname: "/inicio",
    reload: recarregar,
  });
  prepararDom(true);
});
afterEach(() => {
  espiao.mockRestore();
  for (const [t, f, o] of ouvintes) window.removeEventListener(t, f, o);
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("main · subida com o elemento root", () => {
  it("importa o CSS, cria a raiz no #root e renderiza StrictMode > ToastProvider > RouterProvider + AvisoAtualizacao", async () => {
    await subir();
    expect(h.css).toBe(1);
    expect(h.roots).toEqual([document.getElementById("root")]);
    expect(h.renders).toHaveLength(1);
    const arvore = h.renders[0];
    expect(arvore.type).toBe(React.StrictMode);
    const toast = arvore.props.children;
    expect(toast.type.name).toBe("ToastProvider");
    expect(toast.props.children).toHaveLength(2);
    const [provedor, aviso] = toast.props.children;
    expect(provedor.type.name).toBe("RouterProvider");
    expect(aviso.type.name).toBe("AvisoAtualizacao");
    expect(provedor.props.router).toBe(h.routers[0]);
    expect(aviso.props.router).toBe(h.routers[0]);
    expect(Object.keys(provedor.props).sort()).toEqual(["flushSync", "router"]);
    expect(typeof provedor.props.flushSync).toBe("function");
    expect(Object.keys(aviso.props)).toEqual(["router"]);
    expect(Object.keys(toast.props)).toEqual(["children"]);
    expect(corpo()).not.toContain("Falha ao carregar o app");
  });

  it("o roteador nasce de criarRotas(<AppRoot />), com um argumento só", async () => {
    await subir();
    expect(h.rotasArgs).toHaveLength(1);
    expect(h.rotasArgs[0]).toHaveLength(1);
    expect(h.rotasArgs[0][0].type.name).toBe("AppRoot");
    expect(h.routers[0].args).toHaveLength(1);
    expect(h.routers[0].args[0]).toEqual([
      { path: "/", element: h.rotasArgs[0][0] },
    ]);
  });

  it("consumirChavesAntigas recebe o caminho; sem destino não mexe no histórico", async () => {
    const troca = vi.spyOn(window.history, "replaceState");
    await subir();
    expect(h.consumirArgs).toEqual([["/inicio"]]);
    expect(troca).not.toHaveBeenCalled();
  });

  it('com destino: replaceState(null, "", destino) antes de criar o roteador', async () => {
    h.consumir = () => "/novo/caminho";
    const troca = vi
      .spyOn(window.history, "replaceState")
      .mockImplementation(() => {});
    await subir();
    expect(troca).toHaveBeenCalledTimes(1);
    expect(troca).toHaveBeenCalledWith(null, "", "/novo/caminho");
    expect(h.routers).toHaveLength(1);
  });

  it("apaga a chave chunk_reload_attempted depois de subir", async () => {
    sessionStorage.setItem("chunk_reload_attempted", "true");
    await subir();
    expect(sessionStorage.getItem("chunk_reload_attempted")).toBeNull();
  });

  it("registra os ouvintes error, unhandledrejection e pageshow", async () => {
    await subir();
    expect(ouvintes.map((o) => o[0]).sort()).toEqual([
      "error",
      "pageshow",
      "unhandledrejection",
    ]);
  });
});

describe("main · pageshow", () => {
  it("chama aoMostrarPagina(evento, { estaTravado, recarregar, publica })", async () => {
    await subir();
    const ev = new Event("pageshow");
    window.dispatchEvent(ev);
    expect(h.pageshow).toHaveLength(1);
    const [evento, opcoes] = h.pageshow[0];
    expect(evento).toBe(ev);
    expect(Object.keys(opcoes).sort()).toEqual([
      "estaTravado",
      "publica",
      "recarregar",
    ]);
    expect(opcoes.estaTravado).toBe(h.pageshow[0][1].estaTravado);
    expect(opcoes.estaTravado()).toBe(false);
    expect(opcoes.publica).toBe(false);
    expect(h.rotaPublicaArgs.at(-1)).toEqual(["/inicio"]);
    opcoes.recarregar();
    expect(recarregar).toHaveBeenCalledTimes(1);
  });

  it("publica vem de ehRotaPublica no momento do evento", async () => {
    await subir();
    h.rotaPublica = () => true;
    window.dispatchEvent(new Event("pageshow"));
    expect(h.pageshow[0][1].publica).toBe(true);
  });
});

describe("main · evento error", () => {
  const IGNORADAS = [
    "ResizeObserver loop completed with undelivered notifications.",
    "ResizeObserver loop limit exceeded",
    "AbortError: The operation was aborted",
    "The object can not be found here.",
    "NotFoundError: nó não existe",
  ];

  it.each(IGNORADAS)(
    'ignora "%s": sem fallback e sem recarga',
    async (message) => {
      sessionStorage.setItem("x", "1");
      await subir();
      disparaErro({ message });
      expect(corpo()).not.toContain("Falha ao carregar o app");
      expect(recarregar).not.toHaveBeenCalled();
      expect(sessionStorage.getItem("chunk_reload_attempted")).toBeNull();
    },
  );

  it("erro comum: pinta o fallback com título, frase e a mensagem", async () => {
    await subir();
    disparaErro({
      message: "Algo quebrou",
      error: new Error("Detalhe do erro"),
    });
    expect(corpo()).toContain("Falha ao carregar o app");
    expect(corpo()).toContain(TEXTO_FALLBACK);
    expect(corpo()).toContain("Detalhe do erro");
    expect(recarregar).not.toHaveBeenCalled();
  });

  it("sem objeto de erro usa a mensagem do evento", async () => {
    await subir();
    disparaErro({ message: "Mensagem solta" });
    expect(corpo()).toContain("Falha ao carregar o app");
    expect(corpo()).toContain("Mensagem solta");
  });

  it("a mensagem ignorada vale mesmo com error de outro texto? (vem do evento)", async () => {
    await subir();
    disparaErro({
      message: "ResizeObserver loop limit exceeded",
      error: new Error("outro"),
    });
    expect(corpo()).not.toContain("Falha ao carregar o app");
  });

  it.each([
    "Failed to fetch dynamically imported module: /x.js",
    "Importing a module script failed.",
  ])(
    'falha de chunk "%s": recarrega uma vez e guarda a chave; sem fallback',
    async (message) => {
      await subir();
      disparaErro({ message });
      expect(sessionStorage.getItem("chunk_reload_attempted")).toBe("true");
      expect(recarregar).toHaveBeenCalledTimes(1);
      expect(corpo()).not.toContain("Falha ao carregar o app");
    },
  );

  it("segunda falha de chunk com a chave já posta: não recarrega e pinta o fallback", async () => {
    await subir();
    disparaErro({
      message: "Failed to fetch dynamically imported module: /x.js",
    });
    disparaErro({
      message: "Failed to fetch dynamically imported module: /x.js",
    });
    expect(recarregar).toHaveBeenCalledTimes(1);
    expect(corpo()).toContain("Falha ao carregar o app");
    expect(corpo()).toContain("Failed to fetch dynamically imported module");
  });

  it("mensagem do error do evento também conta para chunk", async () => {
    await subir();
    disparaErro({
      message: "",
      error: new Error("Importing a module script failed."),
    });
    expect(recarregar).toHaveBeenCalledTimes(1);
  });
});

describe("main · evento unhandledrejection", () => {
  it.each([
    ["AbortError na mensagem", new Error("AbortError: cancelado")],
    [
      "ResizeObserver na mensagem",
      new Error("ResizeObserver loop limit exceeded"),
    ],
    ["frase do iOS", new Error("The object can not be found here.")],
    ["NotFoundError na mensagem", new Error("NotFoundError: x")],
    [
      "name AbortError",
      Object.assign(new Error("nada"), { name: "AbortError" }),
    ],
    [
      "name NotFoundError",
      Object.assign(new Error("nada"), { name: "NotFoundError" }),
    ],
    ["texto puro AbortError", "AbortError"],
  ])("ignora %s", async (_rotulo, reason) => {
    await subir();
    disparaRejeicao(reason);
    expect(corpo()).not.toContain("Falha ao carregar o app");
    expect(recarregar).not.toHaveBeenCalled();
  });

  it("rejeição comum: fallback com a mensagem do motivo", async () => {
    await subir();
    disparaRejeicao(new Error("Falha de rede qualquer"));
    expect(corpo()).toContain("Falha ao carregar o app");
    expect(corpo()).toContain(TEXTO_FALLBACK);
    expect(corpo()).toContain("Falha de rede qualquer");
  });

  it("motivo em texto puro e motivo ausente não quebram", async () => {
    await subir();
    expect(() => disparaRejeicao("texto de rejeição")).not.toThrow();
    expect(corpo()).toContain("texto de rejeição");
    expect(() => disparaRejeicao(undefined)).not.toThrow();
    expect(corpo()).toContain("Falha ao carregar o app");
  });

  it.each([
    "Failed to fetch dynamically imported module: /y.js",
    "Importing a module script failed.",
  ])(
    'falha de chunk "%s": recarrega uma vez; da segunda vez pinta o fallback',
    async (message) => {
      await subir();
      disparaRejeicao(new TypeError(message));
      expect(sessionStorage.getItem("chunk_reload_attempted")).toBe("true");
      expect(recarregar).toHaveBeenCalledTimes(1);
      expect(corpo()).not.toContain("Falha ao carregar o app");
      disparaRejeicao(new TypeError(message));
      expect(recarregar).toHaveBeenCalledTimes(1);
      expect(corpo()).toContain("Falha ao carregar o app");
    },
  );

  it("a chave de recarga é compartilhada entre error e unhandledrejection", async () => {
    await subir();
    disparaErro({ message: "Importing a module script failed." });
    disparaRejeicao(
      new TypeError("Failed to fetch dynamically imported module: /z.js"),
    );
    expect(recarregar).toHaveBeenCalledTimes(1);
    expect(corpo()).toContain("Falha ao carregar o app");
  });
});

describe("main · fallback de subida", () => {
  it("criarRotas falha: pinta o fallback no #root com a mensagem; a chave já tinha sido apagada", async () => {
    sessionStorage.setItem("chunk_reload_attempted", "true");
    h.criarRotas = () => {
      throw new Error("Rotas quebradas");
    };
    await subir();
    const raiz = document.getElementById("root");
    expect(raiz.textContent).toContain("Falha ao carregar o app");
    expect(raiz.textContent).toContain(TEXTO_FALLBACK);
    expect(raiz.textContent).toContain("Rotas quebradas");
    expect(h.renders).toHaveLength(0);
    expect(sessionStorage.getItem("chunk_reload_attempted")).toBeNull();
  });

  it("render falha: fallback e ouvintes continuam registrados", async () => {
    h.criarRoot = () => ({
      render: () => {
        throw new Error("Render quebrou");
      },
    });
    await subir();
    expect(corpo()).toContain("Render quebrou");
    expect(ouvintes.map((o) => o[0]).sort()).toEqual([
      "error",
      "pageshow",
      "unhandledrejection",
    ]);
  });

  it("falha de chunk na própria subida: observa se recarrega ou pinta", async () => {
    h.criarRotas = () => {
      throw new Error("Failed to fetch dynamically imported module: /w.js");
    };
    await subir();
    expect({
      recarregou: recarregar.mock.calls.length,
      chave: sessionStorage.getItem("chunk_reload_attempted"),
      pintou: corpo().includes("Falha ao carregar o app"),
    }).toMatchInlineSnapshot(`
      {
        "chave": null,
        "pintou": true,
        "recarregou": 0,
      }
    `);
  });

  it("erro de subida com texto HTML: observa se escapa", async () => {
    h.criarRotas = () => {
      throw new Error('<b id="negrito">x</b>');
    };
    await subir();
    expect(document.querySelector("#negrito") === null).toMatchInlineSnapshot(
      `false`,
    );
  });

  it("o fallback no #root troca o conteúdo anterior", async () => {
    document.getElementById("root").innerHTML = '<p id="antigo">velho</p>';
    h.criarRotas = () => {
      throw new Error("boom");
    };
    await subir();
    expect(document.querySelector("#antigo") === null).toMatchInlineSnapshot(
      `true`,
    );
  });
});

describe("main · sem elemento root", () => {
  it('não pinta nada (nem no body); registra no console "Falha ao inicializar o app: Error: Elemento #root nao encontrado em index.html"; nada é criado', async () => {
    prepararDom(false);
    const erro = vi.spyOn(console, "error").mockImplementation(() => {});
    await subir();
    expect(corpo()).toBe("");
    expect(erro.mock.calls.map((c) => c.map(String).join(" "))).toContain(
      "Falha ao inicializar o app: Error: Elemento #root nao encontrado em index.html",
    );
    expect(h.roots).toHaveLength(0);
    expect(h.renders).toHaveLength(0);
    expect(h.routers).toHaveLength(0);
    expect(ouvintes.map((o) => o[0]).sort()).toEqual([
      "error",
      "pageshow",
      "unhandledrejection",
    ]);
  });

  it("sem root, um erro depois também não pinta nada", async () => {
    prepararDom(false);
    vi.spyOn(console, "error").mockImplementation(() => {});
    await subir();
    disparaErro({ message: "qualquer coisa" });
    expect(corpo()).toBe("");
  });

  it("sem root: a chave de recarga fica (a subida não chegou ao ponto de apagar)", async () => {
    prepararDom(false);
    sessionStorage.setItem("chunk_reload_attempted", "true");
    await subir();
    expect(
      sessionStorage.getItem("chunk_reload_attempted"),
    ).toMatchInlineSnapshot(`"true"`);
  });
});
