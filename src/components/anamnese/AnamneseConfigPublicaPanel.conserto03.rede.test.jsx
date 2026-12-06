/* global process */
// Rede caixa-preta: grava o DOM e os efeitos de cada estado num JSON de apoio (textos e classes por sha1).
// GRAVAR_REDE=1 regrava o JSON; sem isso, compara.
import React from "react";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { afterAll } from "vitest";
import * as modulo from "./AnamneseConfigPublicaPanel.jsx";

const { log, qr, toast, perms, api } = vi.hoisted(() => {
  const log = [];
  return {
    log,
    qr: [],
    toast: {
      success: (...a) => log.push(["toast.success", ...a]),
      error: (...a) => log.push(["toast.error", ...a]),
    },
    perms: { lista: [], pedidas: new Set() },
    api: {},
  };
});

vi.mock("../../services/api", () => ({
  acessoPublicoApi: {
    buscar: (...a) => api.buscar(...a),
    atualizar: (...a) => api.atualizar(...a),
  },
  anamneseApi: { listarFichas: (...a) => api.listarFichas(...a) },
}));
vi.mock("../../contexts/useToast", () => ({ useToast: () => toast }));
vi.mock("../../hooks/usePapel.js", () => ({
  usePapel: () => ({
    hasPerm: (c) => {
      perms.pedidas.add(c);
      return perms.lista.includes(c);
    },
  }),
}));
vi.mock("qrcode.react", async (orig) => {
  const real = await orig();
  const Real = real.QRCodeCanvas;
  return {
    QRCodeCanvas: (p) => {
      qr.push(p);
      return <Real {...p} />;
    },
  };
});

const { AnamneseConfigPublicaPanel: Painel } = modulo;
const ARQ = resolve(
  "src/components/anamnese/AnamneseConfigPublicaPanel.conserto03.rede.json",
);
const GRAVAR = process.env.GRAVAR_REDE === "1";
const esperado =
  !GRAVAR && existsSync(ARQ) ? JSON.parse(readFileSync(ARQ, "utf8")) : {};
const obtido = {};

const h = (s) =>
  createHash("sha1").update(String(s)).digest("hex").slice(0, 12);
const hv = (v) =>
  v === undefined
    ? "undefined"
    : typeof v === "function"
      ? "fn"
      : h(JSON.stringify(v));

function no(el) {
  const a = {};
  for (const { name, value } of [...el.attributes].sort((x, y) =>
    x.name.localeCompare(y.name),
  ))
    a[name] = h(value);
  const p = {};
  for (const k of ["value", "checked", "disabled", "selected", "type"])
    if (k in el) p[k] = typeof el[k] === "string" ? h(el[k]) : el[k];
  const c = [];
  let texto = "";
  const descarrega = () => {
    if (texto) c.push(h(texto));
    texto = "";
  };
  for (const f of el.childNodes) {
    if (f.nodeType === 3) texto += f.nodeValue;
    else if (f.nodeType === 1) {
      descarrega();
      c.push(no(f));
    }
  }
  descarrega();
  return { t: el.tagName.toLowerCase(), a, p, c };
}

let tela;
const q = (s) => tela.container.querySelector(s);
const qa = (s) => [...tela.container.querySelectorAll(s)];
let passos;
function foto(nome) {
  passos.push({
    nome,
    dom: no(tela.container),
    log: log.splice(0).map((e) => [e[0], ...e.slice(1).map(hv)]),
    timers: vi.getTimerCount(),
  });
}
const tique = (ms = 0) => act(() => vi.advanceTimersByTimeAsync(ms));
async function clica(el) {
  await act(async () => {
    fireEvent.click(el);
  });
}
async function envia() {
  let r;
  await act(async () => {
    r = fireEvent.submit(q("form"));
  });
  log.push(["submit.naoImpedido", r]);
}
const botao = (n) => qa("button")[n];
// ordem fixa dos botoes com slug: 0 portal, 1 copiar, 2-6 validade, 7 baixar, 8 imprimir, 9-10 interruptores, 11 salvar
// barra fixa (06/12): vai por portal para o body, fora do form
const salvarB = () =>
  document.querySelector('[data-testid="config-barra-salvar"] button:last-child');
const pendente = () => {
  let ok, falha;
  const p = new Promise((a, b) => {
    ok = a;
    falha = b;
  });
  return { p, ok, falha };
};

const CFG = {
  slug: "clinica-x",
  validadeAnamneseDias: 90,
  anamnesePadraoId: "f-2",
  notificarNovaFicha: true,
  notificarVencimento: false,
};
const FICHAS = [
  { id: "f-1", nome: "Ficha geral" },
  { id: "f-2", nome: "Ficha estética" },
  { id: "f-3", nome: "Ficha capilar" },
];
const EDITAR = "ANAMNESE_MODELO_EDITAR";
const VER = "ANAMNESE_MODELO_VER";

async function montar({ cfg = CFG, fichas = FICHAS, p = [EDITAR] } = {}) {
  perms.lista = p;
  if (cfg !== "manter") api.buscar = vi.fn(async () => cfg);
  if (fichas !== "manter") api.listarFichas = vi.fn(async () => fichas);
  tela = render(<Painel />);
  await tique();
}

beforeEach(() => {
  vi.useFakeTimers();
  log.length = 0;
  qr.length = 0;
  passos = [];
  perms.pedidas.clear();
  api.atualizar = async (...a) => {
    log.push(["atualizar", ...a]);
    return {};
  };
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: {
      writeText: async (...a) => {
        log.push(["writeText", ...a]);
      },
    },
  });
  vi.spyOn(window, "open").mockImplementation((...a) => {
    log.push(["open", ...a]);
    return null;
  });
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
  vi.spyOn(HTMLCanvasElement.prototype, "toDataURL").mockImplementation(
    (...a) => {
      log.push(["toDataURL", ...a]);
      return "data:image/png;base64,AAA&\"'<>";
    },
  );
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(
    function () {
      log.push(["a.click", this.getAttribute("href"), this.download]);
    },
  );
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});
afterAll(() => {
  if (GRAVAR) writeFileSync(ARQ, JSON.stringify(obtido) + "\n");
});

function caso(nome, fn) {
  it(nome, async () => {
    await fn();
    const r = JSON.parse(
      JSON.stringify({
        passos,
        qr: qr.map((p) =>
          Object.fromEntries(Object.entries(p).map(([k, v]) => [k, hv(v)])),
        ),
        perms: [...perms.pedidas].sort(),
      }),
    );
    obtido[nome] = r;
    if (!GRAVAR) {
      expect(esperado[nome]).toBeDefined();
      expect(r.passos.map((x) => x.nome)).toEqual(
        esperado[nome].passos.map((x) => x.nome),
      );
      r.passos.forEach((x, i) =>
        expect(x, x.nome).toEqual(esperado[nome].passos[i]),
      );
      expect(r).toEqual(esperado[nome]);
    }
  });
}

describe("rede conserto 03", () => {
  it("exporta os mesmos nomes", () => {
    expect(Object.keys(modulo).sort()).toEqual(["AnamneseConfigPublicaPanel"]);
  });

  for (const [rot, p] of [
    ["editar", [EDITAR]],
    ["nenhuma", []],
    ["so ver", [VER]],
    ["ver e editar", [VER, EDITAR]],
  ]) {
    caso(`carregando e carregado, permissao ${rot}`, async () => {
      const c = pendente();
      api.buscar = vi.fn(() => c.p);
      await montar({ cfg: "manter", p });
      foto("carregando");
      await clica(botao(0));
      await envia();
      foto("cliques na carga");
      await act(async () => c.ok(CFG));
      await tique();
      log.push([
        "chamadas",
        api.buscar.mock.calls,
        api.listarFichas.mock.calls,
      ]);
      foto("carregado");
      tela.rerender(<Painel />);
      await tique();
      log.push(["chamadas", api.buscar.mock.calls.length]);
      foto("rerender");
    });

    caso(`interacoes, permissao ${rot}`, async () => {
      await montar({ p });
      for (let i = 2; i <= 6; i++) {
        await clica(botao(i));
        foto(`validade ${i}`);
      }
      for (const v of ["", "f-3", "f-1"]) {
        await act(async () => {
          fireEvent.change(q("select"), { target: { value: v } });
        });
        foto(`select ${v}`);
      }
      for (const i of [0, 1, 0, 1]) {
        await clica(qa("[role=switch]")[i]);
        foto(`interruptor ${i}`);
      }
      await envia();
      foto("enviado");
      await clica(salvarB());
      foto("clique salvar");
    });
  }

  for (const [rot, o] of [
    ["sem slug", { cfg: { ...CFG, slug: "", validadeAnamneseDias: 0 } }],
    ["cfg vazia", { cfg: {}, fichas: [] }],
    ["cfg nula e fichas nulas", { cfg: null, fichas: null }],
    [
      "cfg com nulos",
      {
        cfg: {
          slug: null,
          validadeAnamneseDias: null,
          anamnesePadraoId: null,
          notificarNovaFicha: null,
          notificarVencimento: null,
        },
      },
    ],
    [
      "falsos e extras",
      {
        cfg: {
          slug: "a",
          validadeAnamneseDias: "365",
          notificarNovaFicha: false,
          notificarVencimento: false,
          extra: "nao vai",
        },
      },
    ],
    ["validade fora da lista", { cfg: { slug: "a", validadeAnamneseDias: 7 } }],
  ]) {
    caso(rot, async () => {
      await montar(o);
      foto("carregado");
      await clica(botao(0));
      await clica(botao(1));
      foto("portal e copiar");
      await envia();
      foto("salvo");
    });
  }

  for (const quem of ["buscar", "listarFichas"]) {
    caso(`erro de carga em ${quem}`, async () => {
      perms.lista = [EDITAR];
      api.buscar = async () => CFG;
      api.listarFichas = async () => FICHAS;
      api[quem] = async () => {
        throw new Error("x");
      };
      tela = render(<Painel />);
      await tique();
      foto("erro");
      await clica(botao(0));
      await envia();
      foto("salvar depois do erro");
    });
  }

  for (const fim of ["ok", "falha", "falha sincrona"]) {
    caso(`salvando ${fim}`, async () => {
      await montar();
      log.length = 0;
      const s = pendente();
      s.p.catch(() => {});
      api.atualizar = (...a) => {
        log.push(["atualizar", ...a]);
        if (fim === "falha sincrona") throw new Error("x");
        return s.p;
      };
      await clica(salvarB());
      foto("salvando");
      await envia();
      foto("segundo envio");
      await act(async () =>
        fim === "ok" ? s.ok({}) : s.falha(new Error("x")),
      );
      await tique();
      foto("fim");
      await envia();
      foto("de novo");
    });
  }

  caso("copiar com temporizador", async () => {
    await montar();
    await clica(botao(1));
    foto("copiado");
    await tique(1500);
    await clica(botao(1));
    foto("segunda copia");
    await tique(1999);
    foto("antes de 2s");
    await tique(1);
    foto("depois de 2s");
    await clica(botao(1));
    tela.unmount();
    foto("desmontado com timer");
  });

  caso("copiar recusado", async () => {
    await montar();
    navigator.clipboard.writeText = () => Promise.reject(new Error("negado"));
    const erros = [];
    const guarda = (e) => erros.push(e.message);
    process.on("unhandledRejection", guarda);
    await clica(botao(1));
    vi.useRealTimers();
    await new Promise((r) => setTimeout(r, 20));
    vi.useFakeTimers();
    process.off("unhandledRejection", guarda);
    log.push(["rejeicoes", erros]);
    foto("recusado");
  });

  caso("portal, baixar e imprimir", async () => {
    await montar({ cfg: { ...CFG, slug: "a<b>&\"c'" } });
    await clica(botao(0));
    foto("portal");
    await clica(botao(7));
    foto("baixar");
    await clica(botao(8));
    foto("popup bloqueado");
    window.open.mockImplementation((...a) => {
      log.push(["open", ...a]);
      return {
        document: {
          write: (...x) => log.push(["write", ...x]),
          close: () => log.push(["close"]),
        },
      };
    });
    await clica(botao(8));
    foto("imprimir");
  });

  caso("imprimir sem imagem", async () => {
    await montar();
    HTMLCanvasElement.prototype.toDataURL.mockReturnValue(undefined);
    window.open.mockReturnValue({
      document: {
        write: (...x) => log.push(["write", ...x]),
        close: () => log.push(["close"]),
      },
    });
    await clica(botao(8));
    foto("imprimir");
  });

  for (const fim of ["ok", "falha"]) {
    caso(`desmontado antes da carga ${fim}`, async () => {
      const c = pendente();
      api.buscar = () => c.p;
      const erro = vi.spyOn(console, "error");
      await montar({ cfg: "manter" });
      tela.unmount();
      await act(async () =>
        fim === "ok" ? c.ok(CFG) : c.falha(new Error("x")),
      );
      await tique();
      log.push(["console.error", erro.mock.calls.length]);
      foto("fim");
    });
  }
});
