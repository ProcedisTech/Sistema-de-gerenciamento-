// Passeio completo pela Gestão de equipe com o servidor falso: barra de perfis, fichas, convite e auditoria.
// Para guardar o HTML de cada etapa, rode com VITE_EQUIPE_VISUAL_DIR apontando para uma pasta.
import fs from "node:fs";
import path from "node:path";
import React from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, screen } from "@testing-library/react";
import { waitFor, within } from "@testing-library/react";
import fixtures from "../../test/fixtures/equipePrototype.json";
import { GestaoUsuariosView } from "./GestaoUsuariosView";
import { setOrgId } from "../../services/api";
import { PERMISSOES } from "../../constants/permissoes";
import { papelDe } from "../../hooks/usePapel";
import { assentarMuito } from "../../test/consulta/appConsulta.jsx";
import {
  ORG_ID,
  ROLE_USER_ID,
  criarServidorEncerrarFalso,
} from "../../test/encerrar/servidorEncerrarFalso.js";
import { montarComRoteador } from "../../test/rotas/montarComRoteador.jsx";
// O que as telas leem do contexto e do toast fica nesta bancada; o teste troca os valores no beforeEach.
const bancada = vi.hoisted(() => ({ org: null, papel: null, toast: null }));
vi.mock("../../lib/supabaseClient.js", async () =>
  (
    await import("../../test/encerrar/servidorEncerrarFalso.js")
  ).supabaseFalso(),
);
vi.mock("../../contexts/OrgContext", async (importOriginal) => ({
  ...(await importOriginal()),
  useOrg: () => bancada.org,
}));
vi.mock("../../contexts/useToast.js", () => ({
  useToast: () => bancada.toast,
}));
vi.mock("../../hooks/usePapel", async (importOriginal) => ({
  ...(await importOriginal()),
  usePapel: () => bancada.papel,
}));

// A tela conta todas as funções do catálogo, menos AGENDA_APARECER.
const TOTAL = fixtures.catalog.filter(
  (p) => p.codigo !== "AGENDA_APARECER",
).length;
const PASTA_CAPTURA = import.meta.env.VITE_EQUIPE_VISUAL_DIR;
const capturar = (etapa) => {
  if (!PASTA_CAPTURA) return;
  fs.mkdirSync(PASTA_CAPTURA, { recursive: true });
  fs.writeFileSync(
    path.join(PASTA_CAPTURA, `${etapa}.html`),
    document.documentElement.outerHTML,
  );
};

const registrosAuditoria = [
  {
    id: "aud-1",
    roleUserId: fixtures.people[0].id,
    nomeUsuario: "Helena Barros",
    criadoEm: "2026-11-20T14:05:00Z",
    acao: "USUARIO_CRIAR",
    suspeito: false,
    entidade: "USUARIO",
    descricao: "Convite enviado para a recepção",
  },
  {
    id: "aud-2",
    roleUserId: fixtures.people[3].id,
    nomeUsuario: "Caio Mendonça",
    criadoEm: "2026-11-21T09:40:00Z",
    acao: "PACIENTE_EDITAR",
    suspeito: true,
    entidade: "PACIENTE",
    descricao: "Cadastro alterado fora do expediente",
  },
];

let servidor;
beforeEach(() => {
  const permissoes = Object.values(PERMISSOES);
  bancada.org = {
    orgId: ORG_ID,
    roleUserId: ROLE_USER_ID,
    papel: "DONO",
    permissoes,
    fusoHorario: "America/Sao_Paulo",
    contextStatus: "ready",
    setOrgId() {},
    setPapel() {},
    setPermissoes() {},
    recarregarContextoOrg() {},
  };
  bancada.papel = papelDe({
    papel: "DONO",
    permissoes,
    roleUserId: ROLE_USER_ID,
  });
  bancada.toast = {
    toast: vi.fn(),
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn(),
    info: vi.fn(),
    dismiss: vi.fn(),
  };
  servidor = criarServidorEncerrarFalso({
    permissoes,
    rotas: [
      ["GET", /^\/api\/v1\/equipe$/, () => fixtures.people],
      ["GET", /^\/api\/v1\/perfis-acesso$/, () => fixtures.profiles],
      ["GET", /^\/api\/v1\/permissoes$/, () => fixtures.catalog],
      ["GET", /^\/api\/v1\/dimensoes\/(roles|especialidades)$/, () => []],
      [
        "GET",
        /^\/api\/v1\/perfis-acesso\/[^/]+\/permissoes$/,
        ({ path: rota }) => fixtures.permissions[rota.split("/")[4]] ?? [],
      ],
      [
        "GET",
        /^\/api\/v1\/auditoria$/,
        () => ({
          content: registrosAuditoria,
          totalElements: registrosAuditoria.length,
        }),
      ],
    ],
  });
  vi.stubGlobal("fetch", servidor.fetchFalso);
  setOrgId(ORG_ID);
});
afterEach(() => {
  setOrgId(null);
  cleanup();
});

const clicarAguardando = async (alvo) => {
  fireEvent.click(alvo);
  await assentarMuito(2);
};

it("percorre barra de perfis, fichas, convite e auditoria sem gravar nada no servidor", async () => {
  montarComRoteador(<GestaoUsuariosView />, { caminho: "/equipe" });
  await screen.findByText("Helena Barros");
  await waitFor(() =>
    expect(screen.getByTestId("trilho-perfis").textContent).toMatch(
      new RegExp(`2 de ${TOTAL}`),
    ),
  );
  capturar("01-barra");
  expect(
    within(screen.getByTestId("trilho-perfis")).queryByRole("grid"),
  ).toBeNull();
  expect(
    within(screen.getByTestId("trilho-perfis")).queryByRole("gridcell"),
  ).toBeNull();
  // Ordem de hierarquia (Dono; depois mais funções, sem AGENDA_APARECER; empate pelo nome pt-BR):
  // Dono, Administrador e Sócio / Investidor (total do catálogo), Profissional Clínico 40,
  // Secretaria-3 13, Secretaria-2 7, Secretaria-1 2
  let rail = screen.getByTestId("trilho-perfis");
  expect(
    within(rail)
      .getAllByTestId("ponto-perfil")
      .map((d) => d.dataset.tipo),
  ).toEqual(["all", "dono", "tpl", "tpl", "tpl", "cli", "cli", "cli"]);
  expect(
    within(rail)
      .getAllByTestId("item-trilho-perfil")
      .map((i) => i.querySelector("b").textContent),
  ).toEqual(
    "Toda a equipe|Dono|Administrador|Sócio / Investidor|Profissional Clínico|Secretaria-3|Secretaria-2|Secretaria-1".split(
      "|",
    ),
  );
  capturar("02-rotulos");
  fireEvent.click(
    within(rail).getByRole("button", {
      name: new RegExp(`Dono.*${TOTAL} de ${TOTAL}`),
    }),
  );
  await assentarMuito(2);
  capturar("03-dono");
  expect(
    screen
      .getByTestId("medidor-funcoes-texto")
      .textContent.replace(/\s+/g, " "),
  ).toBe(`${TOTAL} de ${TOTAL} funções`);
  fireEvent.click(
    within(rail).getByRole("button", {
      name: new RegExp(`Administrador.*${TOTAL} de ${TOTAL}`),
    }),
  );
  await assentarMuito(2);
  capturar("04-modelo");
  rail = screen.getByTestId("trilho-perfis");
  await clicarAguardando(
    within(rail).getByRole("button", { name: /Toda a equipe/ }),
  );
  await clicarAguardando(
    within(rail).getByRole("button", { name: /Secretaria-3/ }),
  );
  await screen.findByRole("heading", { name: "Secretaria-3" });
  capturar("05-perfil-clinica");
  await clicarAguardando(screen.getByRole("button", { name: "Editar perfil" }));
  await screen.findByRole("heading", { name: "Editar perfil: Secretaria-3" });
  for (const area of "Agenda Pacientes Atendimento Prontuário Documentos".split(
    " ",
  )) {
    expect(
      await screen.findByRole("radiogroup", { name: `Nível em ${area}` }),
    ).toBeInTheDocument();
    capturar(`06-editor-${area}`);
  }
  await clicarAguardando(
    screen.getByRole("button", { name: /Gestão de Equipe/ }),
  );
  rail = screen.getByTestId("trilho-perfis");
  fireEvent.click(
    within(rail).getByRole("button", {
      name: new RegExp(`Secretaria-1.*2 de ${TOTAL}`),
    }),
  );
  await assentarMuito(2);
  capturar("07-perfil-personalizado");
  await clicarAguardando(
    await screen.findByRole("button", { name: /Abrir ficha de Nádia Peixoto/ }),
  );
  await screen.findByRole("tablist", { name: "Informações da pessoa" });
  for (const aba of "Agenda Atendimentos Pacientes Acesso Histórico".split(
    " ",
  )) {
    await clicarAguardando(screen.getByRole("tab", { name: aba, exact: true }));
    expect(screen.getByRole("tab", { name: aba, exact: true })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    capturar(`08-pessoa-${aba}`);
  }
  await clicarAguardando(
    screen.getByRole("button", { name: /Gestão de Equipe/ }),
  );
  await clicarAguardando(
    await screen.findByRole("button", { name: "Convidar pessoa" }),
  );
  fireEvent.change(await screen.findByLabelText("Nome Completo"), {
    target: { value: "Pessoa Rascunho" },
  });
  fireEvent.change(screen.getByLabelText("Perfil de acesso"), {
    target: { value: "prof" },
  });
  const modulos = await screen.findByRole("group", {
    name: "Módulos do perfil",
  });
  capturar("09-convite");
  await clicarAguardando(
    within(modulos).getByRole("button", { name: /^Agenda/ }),
  );
  expect(screen.getByLabelText("Nome Completo")).toHaveValue("Pessoa Rascunho");
  expect(screen.getByLabelText("Perfil de acesso")).toHaveValue("prof");
  await clicarAguardando(screen.getByRole("button", { name: "Cancelar" }));
  await waitFor(() =>
    expect(
      screen.queryByRole("dialog", { name: "Convidar pessoa" }),
    ).toBeNull(),
  );
  cleanup();
  montarComRoteador(<GestaoUsuariosView />, { caminho: "/equipe/auditoria" });
  const linhas = await screen.findAllByRole("button", {
    name: /Ver detalhes:/,
  });
  expect(linhas).toHaveLength(registrosAuditoria.length);
  capturar("10-auditoria");
  await clicarAguardando(linhas[0]);
  await screen.findByRole("dialog", { name: "Detalhes do registro" });
  capturar("11-detalhes");
  await clicarAguardando(
    screen.getByRole("button", { name: "Fechar detalhes" }),
  );
  await waitFor(() =>
    expect(
      screen.queryByRole("dialog", { name: "Detalhes do registro" }),
    ).toBeNull(),
  );
  const exportar = screen.getByRole("button", { name: "Exportar / PDF" });
  await waitFor(() => expect(exportar).toBeEnabled());
  await clicarAguardando(exportar);
  await screen.findByRole("dialog", { name: "Relatório de auditoria" });
  capturar("12-relatorio");
  expect(servidor.escritas).toEqual([]);
  expect(servidor.leituras.length).toBeGreaterThan(0);
  expect(bancada.toast.error).not.toHaveBeenCalled();
}, 60000);
