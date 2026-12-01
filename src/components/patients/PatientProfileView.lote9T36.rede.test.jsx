/**
 * Rede caixa-preta do perfil do paciente (9T-36): cadastro, notas, permissões, cargas e inativação.
 * O esperado é só impressão digital (.esperado.json), gravado com CAPTURA_9T36=1 no código de referência.
 */
import React from "react";
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { createMemoryRouter, RouterProvider, useNavigate } from "react-router";
import { flushSync } from "react-dom";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import process from "node:process";

const CAPTURA = process.env.CAPTURA_9T36 === "1";
const ARQ =
  "src/components/patients/PatientProfileView.lote9T36.rede.esperado.json";
const esperado =
  !CAPTURA && existsSync(ARQ) ? JSON.parse(readFileSync(ARQ, "utf-8")) : {};
const gravado = {};

const m = vi.hoisted(() => ({ papel: {}, form: null, log: [], api: {} }));

vi.mock("../../hooks/usePapel", () => ({ usePapel: () => m.papel }));
vi.mock("../../hooks/usePapel.js", () => ({ usePapel: () => m.papel }));
vi.mock("../../contexts/useToast.js", () => {
  const toast = Object.fromEntries(
    ["success", "error", "info", "warning"].map((k) => [
      k,
      (...a) => m.log.push(["toast", k, ...a]),
    ]),
  );
  return { useToast: () => toast };
});
vi.mock("../../contexts/OrgContext", () => ({
  useOrg: () => ({ orgId: "org-1" }),
}));
vi.mock("../../contexts/useAviso.js", () => ({ useAviso: () => {} }));
vi.mock("../hooks/useAgoraDaClinica.js", () => ({
  useAgoraDaClinica: () => ({
    fuso: "America/Sao_Paulo",
    hojeIso: "2026-11-07",
    agoraMs: 0,
  }),
}));
vi.mock("../../hooks/usePatientProfilePhotoSrc.js", () => ({
  usePatientProfilePhotoSrc: () => ({ src: null, loading: false }),
}));
vi.mock("./ProfileHero.jsx", () => ({
  ProfileHero: (p) => (
    <div>
      <button type="button" data-t="editar" onClick={p.onEdit} />
      <button type="button" data-t="inativar" onClick={p.onInativar} />
    </div>
  ),
}));
vi.mock("./PatientForm.jsx", () => ({
  PatientForm: (p) => {
    m.form = p;
    return <div data-t="form" />;
  },
}));
vi.mock("../planos/PlanosTab.jsx", () => ({
  PlanosTab: () => <div data-t="planos" />,
}));
vi.mock("./AtendimentosAvulsosTab.jsx", () => ({
  AtendimentosAvulsosTab: () => <div data-t="avulsos" />,
}));
vi.mock("./documentos/DocumentosAssinadosTab.jsx", () => ({
  DocumentosAssinadosTab: () => <div data-t="documentos" />,
}));

vi.mock("../../services/api", () => m.api);
vi.mock("../../services/api.js", () => m.api);
await vi.hoisted(async () => {
  const grupos = [
    "anamneseApi",
    "pacientesApi",
    "pacienteAlertasManuaisApi",
    "pacientesGaleriaApi",
    "notasApi",
    "procedimentosApi",
    "termoAssinaturaApi",
    "organizacaoApi",
    "perfilClinicoApi",
    "planejamentosApi",
    "agendaApi",
    "agendamentosApi",
    "catalogoApi",
    "relatosApi",
  ];
  for (const g of grupos) {
    const metodos = {};
    m.api[g] = new Proxy(metodos, {
      get: (t, k) => {
        if (typeof k !== "string" || k === "then") return undefined;
        t[k] ??= (...a) => {
          m.log.push([g, k, ...a]);
          const r = m.respostas?.[`${g}.${k}`];
          return r ? r(...a) : Promise.resolve([]);
        };
        return t[k];
      },
    });
  }
  m.api.getApiErrorDetail = (e) => e?.message;
  m.api.getFreshToken = () => Promise.resolve("t");
  m.api.listarRelatosPorPaciente = () => Promise.resolve([]);
});

import { PatientProfileView } from "./PatientProfileView.jsx";
import { useRotaAtual } from "../../rotas/useRotaAtual.js";
import { clearResumoClinicoCache } from "../../hooks/useAlertasClinicos.js";

const TUDO = Object.fromEntries(
  [
    "canEditPacientes",
    "canInativarPacientes",
    "canStartAnamnese",
    "canSeeRespostasAnamnese",
    "canSeeProntuario",
    "canCreateNotaPaciente",
    "canSeeGaleria",
    "canSeeDocumentos",
    "canSeeOrcamentos",
  ].map((k) => [k, true]),
);
const SERVIDOR = {
  id: "p1",
  nome: "Ana Souza",
  cpf: "12345678901",
  email: "a@x.com",
  dataNascimento: "1990-05-02",
  telefone: "+5511999998888",
  status: "ativo",
  notas: [],
};
const LOCAL = {
  ...SERVIDOR,
  id: undefined,
  notas: [{ texto: "antiga", data: "01/01/2026", autor: "Eu" }],
};

const limpo = (v) =>
  JSON.parse(
    JSON.stringify(v ?? null, (_k, x) => (typeof x === "function" ? "fn" : x)),
  );
function confere(chave, extra) {
  const bruto = JSON.stringify([
    document.body.innerHTML,
    limpo(m.log),
    limpo(extra),
  ]).replace(/loc_\d+/g, "loc");
  const h = createHash("sha1").update(bruto).digest("hex").slice(0, 12);
  if (CAPTURA) gravado[chave] = h;
  else expect(h).toBe(esperado[chave]);
}
afterAll(() => {
  if (CAPTURA) writeFileSync(ARQ, `${JSON.stringify(gravado, null, 2)}\n`);
});

const espera = async (n = 4) => {
  for (let i = 0; i < n; i += 1) {
    await act(() => new Promise((r) => setTimeout(r, 5)));
  }
};
const q = (sel) => document.querySelector(sel);
const clica = async (el) => {
  fireEvent.click(el);
  await espera();
};
const botao = (rotulo) =>
  [...document.querySelectorAll("button")].find(
    (b) =>
      b.textContent.trim() === rotulo ||
      b.getAttribute("aria-label") === rotulo,
  );

let props;
function Perfil() {
  const rota = useRotaAtual();
  const navigate = useNavigate();
  return (
    <PatientProfileView
      patientDetailTab={rota.patientDetailTab ?? "planos"}
      rota={rota}
      irPara={navigate}
      voltarParaLista={() => m.log.push(["voltar"])}
      setSelectedPatientCpf={(v) => m.log.push(["cpf", v])}
      refreshPatients={() => m.log.push(["refresh"])}
      onUpdatePatient={(...a) => m.log.push(["update", ...a])}
      mergePatientById={(id, fn) =>
        m.log.push(["merge", id, limpo(fn({ ...props.selectedPatient }))])
      }
      getPatientInitials={() => "AS"}
      roleUserId="11111111-1111-1111-1111-111111111111"
      {...props}
    />
  );
}
function abrir({ paciente = SERVIDOR, aba = "", extra = {} } = {}) {
  props = { selectedPatient: paciente, ...extra };
  const router = createMemoryRouter(
    [{ path: "/pacientes/:pacienteId/*", element: <Perfil /> }],
    {
      initialEntries: [`/pacientes/p1${aba ? `/${aba}` : ""}`],
    },
  );
  const arvore = () => <RouterProvider router={router} flushSync={flushSync} />;
  const tela = render(arvore());
  return {
    router,
    async trocar(novas) {
      props = { ...props, ...novas };
      await act(() =>
        router.navigate(router.state.location.pathname, {
          replace: true,
          state: Math.random(),
        }),
      );
      await espera();
    },
    tela,
  };
}

const PROCS = [
  {
    id: "a",
    procedimentoNome: "Um",
    criadoEm: "2026-10-01T12:00:00Z",
    tipoProcedimentoCodigo: "consulta",
  },
  {
    id: "b",
    procedimentoNome: "Dois",
    criadoEm: "2026-09-01T12:00:00Z",
    retornos: [{ id: "c" }],
  },
  {
    id: "d",
    procedimentoNome: "Três",
    criadoEm: "2026-08-01T12:00:00Z",
    isRetoque: true,
  },
];
const ok = (v) => () => Promise.resolve(v);
const nunca = () => new Promise(() => {});

describe("9T-36", () => {
  beforeEach(() => {
    cleanup();
    document.body.innerHTML = "";
    sessionStorage.clear();
    clearResumoClinicoCache();
    m.log = [];
    m.form = null;
    m.papel = { ...TUDO };
    m.respostas = {
      "pacientesApi.get": ok(SERVIDOR),
      "notasApi.list": ok([
        {
          id: "n1",
          conteudo: "nota",
          autorNome: "Bia",
          criadoEm: "2026-10-01T12:00:00Z",
        },
      ]),
      "pacienteAlertasManuaisApi.list": ok([
        { id: "m1", titulo: "T", descricao: "D" },
      ]),
      "procedimentosApi.byPaciente": ok(PROCS),
      "perfilClinicoApi.resumo": ok({}),
    };
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-11-07T15:00:00Z"));
  });

  it.each(["", ...Object.keys(TUDO)])("lateral sem %s", async (chave) => {
    if (chave) m.papel[chave] = false;
    abrir({ aba: "avulsos" });
    await espera();
    confere(`lateral ${chave}`);
  });

  it.each(["planos", "avulsos", "documentos", "prontuario"])(
    "aba %s",
    async (aba) => {
      abrir({ aba: aba === "planos" ? "" : aba });
      await espera();
      confere(`aba ${aba}`);
    },
  );

  it("carregando", async () => {
    m.respostas["procedimentosApi.byPaciente"] = nunca;
    abrir({ aba: "prontuario" });
    await espera();
    confere("carregando");
  });

  it("carga com falhas parciais", async () => {
    const falha = () => Promise.reject(new Error("x"));
    m.respostas["pacientesApi.get"] = falha;
    m.respostas["notasApi.list"] = falha;
    m.respostas["procedimentosApi.byPaciente"] = falha;
    m.respostas["termoAssinaturaApi.listarPorPaciente"] = falha;
    abrir({ aba: "prontuario" });
    await espera();
    confere("falhas");
  });

  it("abas do prontuario e pagina", async () => {
    const muitos = Array.from({ length: 20 }, (_, i) => ({
      ...PROCS[0],
      id: `x${i}`,
    }));
    m.respostas["procedimentosApi.byPaciente"] = ok(muitos);
    abrir({ aba: "prontuario" });
    await espera();
    confere("prontuario pagina");
  });

  it("galeria so nas abas certas, bump refaz o resumo", async () => {
    const t = abrir({ aba: "documentos", extra: { patientListBump: 0 } });
    await espera();
    confere("bump 0");
    await t.trocar({ patientListBump: 1 });
    confere("bump 1");
    await act(() => t.router.navigate("/pacientes/p1/avulsos"));
    await espera();
    confere("galeria avulsos");
  });

  it("modal de alertas fecha ao trocar de paciente", async () => {
    m.respostas["perfilClinicoApi.resumo"] = ok({
      temVigente: true,
      declaracoesCriticas: ["z"],
    });
    const t = abrir();
    await espera();
    const ver = [...document.querySelectorAll("button")].filter((b) =>
      /ver todos/i.test(b.textContent),
    );
    expect(ver.length).toBeGreaterThan(0);
    await clica(ver[0]);
    confere("alertas aberto");
    await t.trocar({ selectedPatient: { ...SERVIDOR, id: "p2" } });
    confere("alertas trocado");
  });

  it("cadastro: abrir, editar, digitar nascimento e salvar", async () => {
    abrir();
    await espera();
    await clica(q('[data-t="editar"]'));
    confere("cadastro aberto", m.form);
    await clica(botao("Editar"));
    for (const v of ["0305", "31022000", "03051980"]) {
      await act(async () => m.form.onDataNascimentoDisplayChange(v));
      confere(`nascimento ${v}`, m.form);
    }
    await act(async () => m.form.onNomeChange("Outra"));
    await act(async () =>
      m.form.onSubmit({ preventDefault: () => m.log.push(["prevent"]) }),
    );
    await espera();
    confere("salvo servidor");
  });

  it.each([0, 1, 2])("cadastro fecha pelo caminho %s", async (i) => {
    abrir();
    await espera();
    await clica(q('[data-t="editar"]'));
    const dialogo = q('[role="dialog"]');
    expect(dialogo).not.toBeNull();
    const camada = dialogo.parentElement;
    const botoes = [...camada.querySelectorAll("button")];
    if (i === 2) await act(async () => m.form.onCancel());
    else await clica(i === 0 ? camada.firstElementChild : botoes.at(-1));
    confere(`fecha ${i}`);
  });

  it("cadastro local salva sem servidor", async () => {
    abrir({ paciente: { ...LOCAL, rg: "123456789" } });
    await espera();
    await clica(q('[data-t="editar"]'));
    await act(async () => m.form.onSubmit({ preventDefault() {} }));
    await espera();
    confere("salvo local", q('[data-t="form"]') === null);
  });

  it.each([
    ["com id", SERVIDOR],
    ["local", LOCAL],
  ])("nota rapida %s", async (nome, paciente) => {
    abrir({ paciente });
    await espera();
    const area = q("textarea");
    fireEvent.change(area, { target: { value: "   " } });
    confere(`nota vazia ${nome}`, area.value);
    fireEvent.change(area, { target: { value: "  oi  " } });
    await clica(
      botao("Adicionar nota rápida") ??
        area.parentElement.querySelector("button"),
    );
    confere(`nota salva ${nome}`, q("textarea").value);
  });

  it.each(["ok", "senha"])("inativar %s", async (caso) => {
    if (caso === "senha") {
      m.respostas["pacientesApi.inativar"] = () =>
        Promise.reject(Object.assign(new Error("senha"), { status: 401 }));
    }
    abrir();
    await espera();
    await clica(q('[data-t="inativar"]'));
    const senha = q('input[type="password"]');
    fireEvent.change(senha, { target: { value: " s " } });
    const confirmar = [...document.querySelectorAll("button")].filter((b) =>
      /inativa|confirm/i.test(b.textContent),
    );
    expect(confirmar.length).toBeGreaterThan(0);
    await clica(confirmar.at(-1));
    confere(`inativar ${caso}`);
  });

  it.each(["getItem", "setItem"])(
    "aniversario com armazenamento falhando em %s",
    async (metodo) => {
      const espiao = vi
        .spyOn(Storage.prototype, metodo)
        .mockImplementation(() => {
          throw new Error("bloqueado");
        });
      abrir({
        paciente: { ...SERVIDOR, id: undefined, dataNascimento: "1990-11-07" },
      });
      await espera();
      confere(`aniversario ${metodo}`);
      const fechar = [...document.querySelectorAll("button")].filter((b) =>
        /fechar|ok|entendi/i.test(b.textContent),
      );
      if (fechar.length) await clica(fechar.at(-1));
      confere(`aniversario fechado ${metodo}`, fechar.length);
      espiao.mockRestore();
    },
  );
});
