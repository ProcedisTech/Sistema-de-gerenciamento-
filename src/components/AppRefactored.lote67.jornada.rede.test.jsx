// Rede do lote 67 (AppRefactored): jornada de atendimento (iniciar, etapas, voltar ao hub, encerrar),
// pedidos à api (caminho, método e corpo), chaves de armazenamento e toasts. Roda o aplicativo de verdade.
import { screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { limparAmbienteSnapshot } from "../test/snapshotConsulta.jsx";
import { IDS, agendaDto } from "../test/encerrar/cenariosEncerrar.js";
import {
  ATENDIMENTO_ID,
  TIMEOUT,
  assentarMuito,
  clicarBotao,
  consultaDto,
  emConsulta,
  escritasDe,
  iniciarPelaAgenda,
  iniciarPeloPaciente,
  montarApp,
} from "../test/consulta/appConsulta.jsx";
import { ultimoRoteador } from "../test/rotas/montarComRoteador.jsx";
import {
  ENCERRAR,
  botoesVisiveis,
  rotasDaConsulta,
} from "./AppRefactored.lote67.apoio.js";

vi.mock("../lib/supabaseClient.js", async () =>
  (await import("../test/encerrar/servidorEncerrarFalso.js")).supabaseFalso(),
);
vi.mock("../contexts/AvisosProvider.jsx", async () =>
  (await import("../test/consulta/canalAvisosTeste.jsx")).avisosProviderFalso(),
);

const caminho = () => ultimoRoteador().state.location.pathname;
const chaves = (st) => Object.keys(st).sort();
const MODULOS = /(^|sessões|assinatura)/;
const modulo = (nome) => new RegExp(`${MODULOS.source}${nome}`);
const patchesModulo = (srv) =>
  escritasDe(srv, "PATCH", /\/modulo$/).map((e) => e.body);
const cabecalhos = () =>
  Array.from(document.querySelectorAll("h1,h2,h3")).map((h) =>
    h.textContent.trim(),
  );

const HUB = [
  "Solicitar anamnese",
  "Encerrar consulta",
  "AnamneseFicha e histórico clínico",
  "AvaliaçãoFotos e desenho sobre as imagens",
  "Planejamento — Plano de Tratamento",
  "TermosConsentimentos e assinaturas",
  "ProcedimentoRegistro, fotos e finalização",
  "RetornoAvaliar retorno de procedimento anterior",
  // Perfil do paciente na lateral (recolhido): fechar do painel + trilho.
  "Recolher o perfil do paciente",
  "Abrir o perfil do paciente",
  "Planos & Evolução",
  "Atendimentos Sem Plano",
  "Prontuário",
  "Anamnese",
  "Documentos Assinados",
];

async function consultaAberta(opcoes = {}) {
  const estado = { dto: consultaDto() };
  const srv = await montarApp({
    agendas: [agendaDto({ id: IDS.AGENDA_1 })],
    rotas: [
      ...rotasDaConsulta(estado, () => ({ status: 204, corpo: null })),
      ...(opcoes.rotas ?? []),
    ],
  });
  await iniciarPeloPaciente();
  return { srv, estado };
}

describe("AppRefactored (rede) — jornada de atendimento", () => {
  afterEach(() => {
    limparAmbienteSnapshot();
    sessionStorage.clear();
    localStorage.clear();
  });

  it(
    "iniciar pelo paciente: abre no servidor, vai para /consulta e mostra o hub",
    async () => {
      const { srv } = await consultaAberta();
      expect(
        escritasDe(srv, "POST", /^\/api\/v1\/atendimentos$/).map((e) => e.body),
      ).toEqual([
        {
          pacienteId: IDS.PACIENTE,
          agendaIds: [IDS.AGENDA_1],
          agendaClicadaId: IDS.AGENDA_1,
          catalogoProcedimentoSaudeId: IDS.CATALOGO_1,
          planejamentoItemId: null,
          nomeLivre: null,
          tipoProcedimentoCodigo: null,
          procedimentoFeitoOrigemId: null,
          modulo: "hub",
        },
      ]);
      expect(
        srv.escritasConsulta.map(
          (e) => `${e.method} ${e.path.replace(ATENDIMENTO_ID, "{id}")}`,
        ),
      ).toEqual([
        "POST /api/v1/atendimentos",
        "PUT /api/v1/atendimentos/{id}/pendencia",
      ]);
      expect(caminho()).toBe("/consulta");
      expect(emConsulta()).toBe(true);
      expect(botoesVisiveis()).toEqual(HUB);
      expect(chaves(sessionStorage)).toEqual([
        "activeView",
        `procedi_consulta_fila_usr-1_${ATENDIMENTO_ID}`,
        "procedi_last_activity",
      ]);
      expect(chaves(localStorage)).toEqual([
        "procedi.sidebar.desktopCollapsed",
        "procedi_org_id",
        "procedi_org_slug",
        "procedi_papel",
        "procedi_role_user_id_v2",
      ]);
    },
    TIMEOUT,
  );

  it(
    "iniciar pela agenda: o corpo leva a agenda clicada e a tela vai para /consulta",
    async () => {
      const estado = { dto: consultaDto() };
      const srv = await montarApp({
        agendas: [agendaDto({ id: IDS.AGENDA_1 })],
        view: "agenda",
        rotas: rotasDaConsulta(estado, () => ({ status: 204, corpo: null })),
      });
      await iniciarPelaAgenda();
      const abrir = escritasDe(srv, "POST", /^\/api\/v1\/atendimentos$/);
      expect(abrir).toHaveLength(1);
      expect(abrir[0].body.agendaClicadaId).toBe(IDS.AGENDA_1);
      expect(abrir[0].body.modulo).toBe("hub");
      expect(caminho()).toBe("/consulta");
      expect(emConsulta()).toBe(true);
    },
    TIMEOUT,
  );

  it(
    "abrir recusado sem mensagem do servidor: toast curto, continua fora da consulta",
    async () => {
      const srv = await montarApp({
        agendas: [agendaDto({ id: IDS.AGENDA_1 })],
        rotas: [
          [
            "POST",
            /^\/api\/v1\/atendimentos$/,
            () => ({ status: 500, corpo: {} }),
          ],
        ],
      });
      await iniciarPeloPaciente();
      expect(
        await screen.findByText(
          "Erro do servidor. Tente novamente em alguns minutos.",
        ),
      ).toBeTruthy();
      expect(emConsulta()).toBe(false);
      expect(caminho()).toBe("/pacientes");
      expect(escritasDe(srv, "POST", /^\/api\/v1\/atendimentos$/)).toHaveLength(
        1,
      );
    },
    TIMEOUT,
  );

  const ETAPAS = [
    ["Anamnese", "anamnese", "Dados clínicos do paciente"],
    ["Avaliação", "avaliacao", "Avaliação"],
    ["Planejamento", "planejamento", "Plano de Tratamento"],
    ["Termos", "termos", "Termos de consentimento"],
    ["Procedimento", "procedimento", "Procedimento"],
  ];

  it(
    "etapas: cada uma grava o módulo no servidor, mostra o seu título e o 'Voltar ao hub' grava hub",
    async () => {
      const { srv } = await consultaAberta();
      const titulos = [];
      for (const [botao, codigo, titulo] of ETAPAS) {
        clicarBotao(modulo(botao));
        await assentarMuito();
        expect(caminho()).toBe("/consulta");
        expect(cabecalhos()).toContain(titulo);
        expect(botoesVisiveis()[0]).toBe("Voltar ao hub");
        expect(patchesModulo(srv).at(-1)).toEqual({ modulo: codigo });
        titulos.push(codigo);
        clicarBotao(/Voltar ao hub/);
        await assentarMuito();
        expect(patchesModulo(srv).at(-1)).toEqual({ modulo: "hub" });
        expect(botoesVisiveis()).toEqual(HUB);
      }
      expect(patchesModulo(srv)).toEqual(
        titulos.flatMap((codigo) => [{ modulo: codigo }, { modulo: "hub" }]),
      );
    },
    TIMEOUT,
  );

  it(
    "etapa Procedimento: lista as ações do registro e o botão de finalização",
    async () => {
      await consultaAberta();
      clicarBotao(modulo("Procedimento"));
      await assentarMuito();
      const nomes = botoesVisiveis();
      expect(nomes).toContain("Remover Toxina botulínica");
      expect(nomes).toContain("Ir para Finalização e Orientações");
      expect(nomes).toContain("Encerrar consulta");
    },
    TIMEOUT,
  );

  it(
    "etapa Retorno: abre a escolha da origem do retorno e Cancelar fecha sem gravar módulo",
    async () => {
      const { srv } = await consultaAberta();
      const antes = patchesModulo(srv);
      clicarBotao(modulo("Retorno"));
      await assentarMuito();
      expect(cabecalhos()).toEqual(["Maria Souza", "Iniciar retorno"]);
      expect(botoesVisiveis()).toContain("Iniciar Retorno");
      expect(botoesVisiveis()).toContain("Planos de Tratamento0");
      expect(botoesVisiveis()).toContain("Sem Plano (Avulsos)0");
      clicarBotao(/^Cancelar$/);
      await assentarMuito();
      expect(botoesVisiveis()).toEqual(HUB);
      expect(patchesModulo(srv)).toEqual(antes);
    },
    TIMEOUT,
  );

  it(
    "encerrar: o modal pergunta, Cancelar não grava nada e o hub continua",
    async () => {
      const { srv } = await consultaAberta();
      const antes = srv.escritas.length;
      clicarBotao(/Encerrar consulta/);
      await assentarMuito();
      expect(botoesVisiveis()).toContain("Finalizar Atendimento");
      const dialogo = screen.getByRole("dialog");
      expect(dialogo.textContent).toBe(
        "Encerrar ou Sair da consulta?O que deseja fazer com o atendimento de Maria Souza?Finalizar AtendimentoApenas Sair (Manter em andamento)Cancelar",
      );
      clicarBotao(/^Cancelar$/);
      await assentarMuito();
      expect(escritasDe(srv, "POST", ENCERRAR)).toEqual([]);
      expect(srv.escritas.length).toBe(antes);
      expect(emConsulta()).toBe(true);
    },
    TIMEOUT,
  );

  it(
    "encerrar de uma consulta vazia: um POST /encerrar, toast de sucesso e a tela sai de /consulta",
    async () => {
      const { srv } = await consultaAberta();
      clicarBotao(/Encerrar consulta/);
      await assentarMuito();
      clicarBotao(/^Finalizar Atendimento$/);
      await assentarMuito(6);
      expect(escritasDe(srv, "POST", ENCERRAR).map((e) => e.body)).toEqual([
        {
          modo: "COMPLETO",
          pularGateTermos: true,
          itemAtivoId: "c0000000-0000-4000-8000-000000000001",
        },
      ]);
      expect(
        await screen.findByText(
          "Nenhum procedimento foi registrado nesta consulta.",
        ),
      ).toBeTruthy();
      expect(emConsulta()).toBe(false);
      expect(caminho()).not.toBe("/consulta");
    },
    TIMEOUT,
  );

  it(
    "encerrar com item sem registro: o aviso lista a contagem e os nomes",
    async () => {
      const estado = { dto: consultaDto() };
      await montarApp({
        agendas: [agendaDto({ id: IDS.AGENDA_1 })],
        rotas: rotasDaConsulta(estado, () => ({
          atendimentoId: ATENDIMENTO_ID,
          status: "encerrado",
          encerradoEm: "2026-10-06T13:10:00Z",
          procedimentos: [],
          orientacoes: [],
          itensSemRegistro: [
            { procedimentoNome: "Toxina botulínica" },
            { procedimentoNome: "Peeling" },
          ],
        })),
      });
      await iniciarPeloPaciente();
      clicarBotao(/Encerrar consulta/);
      await assentarMuito();
      clicarBotao(/^Finalizar Atendimento$/);
      await assentarMuito(6);
      expect(
        await screen.findByText(
          "2 procedimento(s) não registrado(s): sem termo assinado (Toxina botulínica, Peeling).",
        ),
      ).toBeTruthy();
    },
    TIMEOUT,
  );

  it(
    "encerrar recusado pelo servidor (422): o toast traz a mensagem e a consulta continua",
    async () => {
      const mensagem =
        "Não foi possível finalizar o procedimento: a agenda já foi alterada.";
      const estado = { dto: consultaDto() };
      const srv = await montarApp({
        agendas: [agendaDto({ id: IDS.AGENDA_1 })],
        rotas: rotasDaConsulta(estado, () => ({
          status: 422,
          corpo: {
            error: "ENCERRAMENTO_FALHOU",
            etapa: "FINALIZAR",
            message: mensagem,
            status: 422,
          },
        })),
      });
      await iniciarPeloPaciente();
      clicarBotao(/Encerrar consulta/);
      await assentarMuito();
      clicarBotao(/^Finalizar Atendimento$/);
      await assentarMuito(6);
      expect(escritasDe(srv, "POST", ENCERRAR)).toHaveLength(1);
      expect(await screen.findByText(mensagem)).toBeTruthy();
      expect(emConsulta()).toBe(true);
      expect(caminho()).toBe("/consulta");
    },
    TIMEOUT,
  );

  it(
    "ir para /agenda pelo endereço sai da tela de consulta sem POST /encerrar",
    async () => {
      const { srv } = await consultaAberta();
      ultimoRoteador().navigate("/agenda");
      await assentarMuito();
      expect(escritasDe(srv, "POST", ENCERRAR)).toEqual([]);
      expect({ caminho: caminho(), emConsulta: emConsulta() }).toEqual({
        caminho: "/agenda",
        emConsulta: false,
      });
    },
    TIMEOUT,
  );
});
