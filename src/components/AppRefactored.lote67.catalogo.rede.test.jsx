// Rede do lote 67 (AppRefactored), D11: a pergunta "Catálogo" (cadastrar fora do catálogo) e o pulo
// dos nomes "procedimento" e "retorno" continuam como são hoje. Roda o aplicativo de verdade.
import { screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { limparAmbienteSnapshot } from "../test/snapshotConsulta.jsx";
import { IDS, agendaDto } from "../test/encerrar/cenariosEncerrar.js";
import {
  TIMEOUT,
  assentarMuito,
  clicarBotao,
  consultaDto,
  emConsulta,
  escritasDe,
  iniciarPeloPaciente,
  montarApp,
} from "../test/consulta/appConsulta.jsx";
import {
  ENCERRAR,
  TOAST_SUCESSO,
  itemDto,
  procedimentoDto,
  resultado,
  rotasDaConsulta,
} from "./AppRefactored.lote67.apoio.js";

vi.mock("../lib/supabaseClient.js", async () =>
  (await import("../test/encerrar/servidorEncerrarFalso.js")).supabaseFalso(),
);
vi.mock("../contexts/AvisosProvider.jsx", async () =>
  (await import("../test/consulta/canalAvisosTeste.jsx")).avisosProviderFalso(),
);

const ITEM_TOXINA = itemDto({
  id: "i-1",
  ordem: 0,
  catalogoProcedimentoSaudeId: IDS.CATALOGO_1,
  procedimentoNome: "Toxina botulínica",
});
const PROC_TOXINA = procedimentoDto({
  procedimentoFeitoId: "p-1",
  atendimentoItemId: "i-1",
  catalogoProcedimentoSaudeId: IDS.CATALOGO_1,
  nome: "Toxina botulínica",
});
const CATALOGOS = [
  "GET",
  /^\/api\/v1\/catalogos$/,
  () => [{ id: IDS.CATALOGO_1, nomeProcedimento: "Toxina botulínica" }],
];

const perguntaCatalogo = (nome) =>
  `O procedimento "${nome}" não está no catálogo. Deseja cadastrá-lo?`;
const perguntasNaTela = () =>
  screen.queryAllByText(/^(Salvar como padrão\?|Catálogo)$/);
const cadastros = (srv) =>
  srv.escritas.filter(
    (e) => e.method === "POST" && /\/catalogos$/.test(e.path),
  );

async function consultaComNomes(
  nomes,
  { catalogos = CATALOGOS, extras = [] } = {},
) {
  const itens = [
    ITEM_TOXINA,
    ...nomes.map((nomeLivre, i) =>
      itemDto({ id: `i-${i + 2}`, ordem: i + 1, nomeLivre }),
    ),
  ];
  const estado = { dto: consultaDto({ itens }) };
  const srv = await montarApp({
    agendas: [agendaDto({ id: IDS.AGENDA_1 })],
    rotas: [
      ...rotasDaConsulta(estado, () =>
        resultado({ procedimentos: [PROC_TOXINA] }),
      ),
      catalogos,
      ...extras,
    ],
  });
  await iniciarPeloPaciente();
  clicarBotao(/Encerrar consulta/);
  await assentarMuito();
  clicarBotao(/^Finalizar Atendimento$/);
  await assentarMuito(6);
  return srv;
}

describe("AppRefactored (rede) — pergunta de cadastrar fora do catálogo (D11)", () => {
  afterEach(() => {
    limparAmbienteSnapshot();
    sessionStorage.clear();
    localStorage.clear();
  });

  it(
    "nome fora do catálogo: pergunta uma vez; Sim cadastra só o nome; depois o toast de sucesso",
    async () => {
      const srv = await consultaComNomes(["Peeling caseiro"]);
      expect(escritasDe(srv, "POST", ENCERRAR)).toHaveLength(1);
      expect(screen.getAllByText("Catálogo")).toHaveLength(1);
      expect(
        screen.getByText(perguntaCatalogo("Peeling caseiro")),
      ).toBeTruthy();
      expect(cadastros(srv)).toEqual([]);
      clicarBotao(/^Sim$/);
      await assentarMuito(6);
      expect(cadastros(srv).map((c) => c.body)).toEqual([
        { nomeProcedimento: "Peeling caseiro" },
      ]);
      expect(perguntasNaTela()).toEqual([]);
      expect(await screen.findAllByText(TOAST_SUCESSO)).toHaveLength(1);
      expect(emConsulta()).toBe(false);
    },
    TIMEOUT,
  );

  it(
    "Não: nada é cadastrado e a consulta termina do mesmo jeito",
    async () => {
      const srv = await consultaComNomes(["Peeling caseiro"]);
      clicarBotao(/^Não$/);
      await assentarMuito(6);
      expect(cadastros(srv)).toEqual([]);
      expect(perguntasNaTela()).toEqual([]);
      expect(await screen.findAllByText(TOAST_SUCESSO)).toHaveLength(1);
      expect(emConsulta()).toBe(false);
    },
    TIMEOUT,
  );

  it(
    "pulo: os nomes Procedimento e Retorno (qualquer caixa) nunca viram pergunta",
    async () => {
      const srv = await consultaComNomes([
        "Procedimento",
        "retorno",
        "RETORNO",
      ]);
      expect(escritasDe(srv, "POST", ENCERRAR)).toHaveLength(1);
      expect(perguntasNaTela()).toEqual([]);
      expect(cadastros(srv)).toEqual([]);
      expect(await screen.findAllByText(TOAST_SUCESSO)).toHaveLength(1);
      expect(emConsulta()).toBe(false);
    },
    TIMEOUT,
  );

  it(
    "pulo misto: Retorno e Procedimento saem da fila, só o nome de verdade pergunta",
    async () => {
      const srv = await consultaComNomes([
        "Retorno",
        "Peeling caseiro",
        "Procedimento",
      ]);
      expect(screen.getAllByText("Catálogo")).toHaveLength(1);
      expect(
        screen.getByText(perguntaCatalogo("Peeling caseiro")),
      ).toBeTruthy();
      expect(screen.queryByText(perguntaCatalogo("Retorno"))).toBeNull();
      expect(screen.queryByText(perguntaCatalogo("Procedimento"))).toBeNull();
      clicarBotao(/^Sim$/);
      await assentarMuito(6);
      expect(cadastros(srv).map((c) => c.body)).toEqual([
        { nomeProcedimento: "Peeling caseiro" },
      ]);
      expect(perguntasNaTela()).toEqual([]);
    },
    TIMEOUT,
  );

  it(
    "dois nomes fora do catálogo: uma pergunta de cada, na ordem dos itens",
    async () => {
      const srv = await consultaComNomes([
        "Peeling caseiro",
        "Limpeza de pele",
      ]);
      expect(
        screen.getByText(perguntaCatalogo("Peeling caseiro")),
      ).toBeTruthy();
      clicarBotao(/^Sim$/);
      await assentarMuito(6);
      expect(
        screen.getByText(perguntaCatalogo("Limpeza de pele")),
      ).toBeTruthy();
      clicarBotao(/^Não$/);
      await assentarMuito(6);
      expect(cadastros(srv).map((c) => c.body)).toEqual([
        { nomeProcedimento: "Peeling caseiro" },
      ]);
      expect(perguntasNaTela()).toEqual([]);
    },
    TIMEOUT,
  );

  it(
    "nome que já está na lista de /catalogos não pergunta",
    async () => {
      const srv = await consultaComNomes(["Limpeza de pele"], {
        catalogos: [
          "GET",
          /^\/api\/v1\/catalogos$/,
          () => [{ id: IDS.CATALOGO_1, nomeProcedimento: "Limpeza de pele" }],
        ],
      });
      expect(perguntasNaTela()).toEqual([]);
      expect(cadastros(srv)).toEqual([]);
      expect(await screen.findAllByText(TOAST_SUCESSO)).toHaveLength(1);
    },
    TIMEOUT,
  );

  it(
    "a comparação com /catalogos ignora maiúsculas e espaços nas pontas",
    async () => {
      const srv = await consultaComNomes(["Limpeza de pele"], {
        catalogos: [
          "GET",
          /^\/api\/v1\/catalogos$/,
          () => [
            { id: IDS.CATALOGO_1, nomeProcedimento: "  LIMPEZA de Pele  " },
          ],
        ],
      });
      expect(perguntasNaTela()).toEqual([]);
      expect(cadastros(srv)).toEqual([]);
    },
    TIMEOUT,
  );

  it(
    "cadastro recusado pelo servidor: a tentativa é registrada e a pergunta some",
    async () => {
      const srv = await consultaComNomes(["Peeling caseiro"], {
        extras: [
          [
            "POST",
            /^\/api\/v1\/catalogos$/,
            () => ({ status: 500, corpo: { message: "Falha ao cadastrar." } }),
          ],
        ],
      });
      clicarBotao(/^Sim$/);
      await assentarMuito(6);
      expect(cadastros(srv).map((c) => c.body)).toEqual([
        { nomeProcedimento: "Peeling caseiro" },
      ]);
      expect(perguntasNaTela()).toEqual([]);
      // Hoje a falha do cadastro não aparece em toast: a consulta termina com o sucesso de sempre.
      expect(document.body.textContent.includes("Falha ao cadastrar.")).toBe(
        false,
      );
      expect(await screen.findAllByText(TOAST_SUCESSO)).toHaveLength(1);
    },
    TIMEOUT,
  );

  it(
    "sem procedimento devolvido pelo servidor: nenhuma pergunta e o aviso de nenhum registrado",
    async () => {
      const estado = {
        dto: consultaDto({
          itens: [
            itemDto({ id: "i-2", ordem: 0, nomeLivre: "Peeling caseiro" }),
          ],
        }),
      };
      const srv = await montarApp({
        agendas: [agendaDto({ id: IDS.AGENDA_1 })],
        rotas: [...rotasDaConsulta(estado, () => resultado()), CATALOGOS],
      });
      await iniciarPeloPaciente();
      clicarBotao(/Encerrar consulta/);
      await assentarMuito();
      clicarBotao(/^Finalizar Atendimento$/);
      await assentarMuito(6);
      expect(escritasDe(srv, "POST", ENCERRAR)).toHaveLength(1);
      expect(perguntasNaTela()).toEqual([]);
      expect(
        await screen.findByText(
          "Nenhum procedimento foi registrado nesta consulta.",
        ),
      ).toBeTruthy();
    },
    TIMEOUT,
  );
});
