import React from "react";
import { createHash } from "node:crypto";
import process from "node:process";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { AgendaGroupedNextUpCard } from "./AgendaGroupedNextUpCard.jsx";
import { usePapel } from "../../hooks/usePapel.js";

vi.mock("../../hooks/usePapel.js", () => ({ usePapel: vi.fn() }));

const PAPEL_TOTAL = {
  canStartAnamnese: true,
  canDeleteAgenda: true,
  roleUserId: "ru-1",
};

function linha(extra) {
  return {
    id: "a1",
    agendaId: "abcdef12-0000",
    status: "confirmado",
    horaInicio: "09:00",
    procedimentoNome: "Limpeza",
    profissionalNome: "Dr. Bruno",
    ...extra,
  };
}

function grupo(linhas, extra) {
  return {
    horaInicio: "09:00",
    horaFim: "10:00",
    duracaoTotalMin: 60,
    pacienteNome: "Ana Souza",
    appointments: linhas,
    ...extra,
  };
}

const MISTO = () => [
  linha({ id: "a1", status: "confirmado" }),
  linha({ id: "a2", status: "pendente", procedimentoNome: "" }),
];

const ANDAMENTO = {
  atendimentoStatusCodigo: "aberto",
  atendimentoId: "at-9",
  atendimentoAnfitriaoRoleUserId: "ru-1",
};

const AGORA = 530;

function desenhar(props, papel = PAPEL_TOTAL) {
  usePapel.mockReturnValue(papel);
  return render(
    <React.StrictMode>
      <AgendaGroupedNextUpCard nowMinutes={AGORA} {...props} />
    </React.StrictMode>,
  );
}

// Impressao digital do DOM: tags, atributos e texto; a ordem das classes nao conta.
function normalizar(no) {
  if (no.nodeType === 3) return no.textContent;
  const attrs = [...no.attributes]
    .map((a) =>
      a.name === "class"
        ? `class=${a.value.split(/\s+/).filter(Boolean).sort().join(" ")}`
        : `${a.name}=${a.value}`,
    )
    .sort()
    .join(";");
  return `<${no.tagName.toLowerCase()} ${attrs}>${[...no.childNodes].map(normalizar).join("")}</>`;
}
function digital(container) {
  return createHash("sha1")
    .update([...container.childNodes].map(normalizar).join(""))
    .digest("hex")
    .slice(0, 12);
}

function botoes(container) {
  return [...container.querySelectorAll("button")].map(
    (b) => b.getAttribute("aria-label") || b.textContent.trim(),
  );
}

const CB = [
  "onCheckIn",
  "onVoltarConsulta",
  "onWhatsApp",
  "onEnviarAnamnese",
  "onReagendar",
  "onCancelar",
  "onOpenSlotDetail",
];
const CALLBACKS = () => Object.fromEntries(CB.map((n) => [n, vi.fn()]));

const CENARIOS = {
  base: () => ({ group: grupo(MISTO()), ...CALLBACKS() }),
  semCancelarCallback: () => ({ group: grupo(MISTO()) }),
  compacto: () => ({ group: grupo(MISTO()), compact: true, ...CALLBACKS() }),
  comProfissional: () => ({
    group: grupo(MISTO()),
    showProfissional: true,
    ...CALLBACKS(),
  }),
  profissionalSemNome: () => ({
    group: grupo([linha({ profissionalNome: "" })]),
    showProfissional: true,
    ...CALLBACKS(),
  }),
  substituido: () => ({
    group: grupo([
      linha({
        profissionalOriginalNome: "Dra. Clara",
        motivoTrocaProfissional: "Falta",
      }),
    ]),
    showProfissional: true,
    ...CALLBACKS(),
  }),
  substituidoSemProfissional: () => ({
    group: grupo([
      linha({
        profissionalOriginalNome: "Dra. Clara",
        motivoTrocaProfissional: "Falta",
      }),
    ]),
    ...CALLBACKS(),
  }),
  nivel1: () => ({ group: grupo(MISTO()), isNivel1: true, ...CALLBACKS() }),
  nivel1EmAndamento: () => ({
    group: grupo([linha(ANDAMENTO)]),
    isNivel1: true,
    ...CALLBACKS(),
  }),
  emAndamentoMinha: () => ({
    group: grupo([linha(ANDAMENTO)]),
    ...CALLBACKS(),
  }),
  emAndamentoOutra: () => ({
    group: grupo([
      linha({ ...ANDAMENTO, atendimentoAnfitriaoRoleUserId: "ru-2" }),
    ]),
    ...CALLBACKS(),
  }),
  cancelado: () => ({
    group: grupo([linha({ status: "cancelado" })]),
    ...CALLBACKS(),
  }),
  noshow: () => ({
    group: grupo([linha({ status: "noshow" })]),
    ...CALLBACKS(),
  }),
  statusDesconhecido: () => ({
    group: grupo([linha({ status: "outro" })]),
    ...CALLBACKS(),
  }),
  semNome: () => ({
    group: grupo([linha()], { pacienteNome: "" }),
    ...CALLBACKS(),
  }),
  semHoraDoGrupo: () => ({
    group: grupo([linha({ horaInicio: "09:30:00" })], {
      horaInicio: undefined,
      horaFim: undefined,
    }),
    ...CALLBACKS(),
  }),
  semDuracao: () => ({
    group: grupo([linha()], { duracaoTotalMin: undefined }),
    ...CALLBACKS(),
  }),
};

const PAPEIS = {
  total: PAPEL_TOTAL,
  semPermissoes: {
    canStartAnamnese: false,
    canDeleteAgenda: false,
    roleUserId: "ru-1",
  },
  soCancelar: {
    canStartAnamnese: false,
    canDeleteAgenda: true,
    roleUserId: "ru-1",
  },
};

const ESPERADO = {
  "base/total": "110ed1c98092",
  "base/semPermissoes": "7f592fdd5b56",
  "base/soCancelar": "110ed1c98092",
  "semCancelarCallback/total": "7f592fdd5b56",
  "semCancelarCallback/semPermissoes": "7f592fdd5b56",
  "semCancelarCallback/soCancelar": "7f592fdd5b56",
  "compacto/total": "110ed1c98092",
  "compacto/semPermissoes": "7f592fdd5b56",
  "compacto/soCancelar": "110ed1c98092",
  "comProfissional/total": "82bc79a02d11",
  "comProfissional/semPermissoes": "5c3482e8133f",
  "comProfissional/soCancelar": "82bc79a02d11",
  "profissionalSemNome/total": "766c9cead647",
  "profissionalSemNome/semPermissoes": "3b4f760b88a0",
  "profissionalSemNome/soCancelar": "13b14ad6ac1f",
  "substituido/total": "22443b28bf59",
  "substituido/semPermissoes": "bf751e5cf1cb",
  "substituido/soCancelar": "c74cf474f0cf",
  "substituidoSemProfissional/total": "22443b28bf59",
  "substituidoSemProfissional/semPermissoes": "bf751e5cf1cb",
  "substituidoSemProfissional/soCancelar": "c74cf474f0cf",
  "nivel1/total": "e75ec473736a",
  "nivel1/semPermissoes": "e75ec473736a",
  "nivel1/soCancelar": "e75ec473736a",
  "nivel1EmAndamento/total": "fdd8fdbd1317",
  "nivel1EmAndamento/semPermissoes": "fdd8fdbd1317",
  "nivel1EmAndamento/soCancelar": "fdd8fdbd1317",
  "emAndamentoMinha/total": "2c2354a943fb",
  "emAndamentoMinha/semPermissoes": "2c2354a943fb",
  "emAndamentoMinha/soCancelar": "2c2354a943fb",
  "emAndamentoOutra/total": "12d1816d3134",
  "emAndamentoOutra/semPermissoes": "12d1816d3134",
  "emAndamentoOutra/soCancelar": "12d1816d3134",
  "cancelado/total": "c5edbb950f9a",
  "cancelado/semPermissoes": "c5edbb950f9a",
  "cancelado/soCancelar": "c5edbb950f9a",
  "noshow/total": "8bfe281b425d",
  "noshow/semPermissoes": "8bfe281b425d",
  "noshow/soCancelar": "8bfe281b425d",
  "statusDesconhecido/total": "8bfe281b425d",
  "statusDesconhecido/semPermissoes": "8bfe281b425d",
  "statusDesconhecido/soCancelar": "8bfe281b425d",
  "semNome/total": "cbbc0de9517a",
  "semNome/semPermissoes": "65301a0d6806",
  "semNome/soCancelar": "e4a64f70aa7d",
  "semHoraDoGrupo/total": "4632f40d6dc8",
  "semHoraDoGrupo/semPermissoes": "585ef32be82f",
  "semHoraDoGrupo/soCancelar": "dae9087b0e3a",
  "semDuracao/total": "e31c8a4e2771",
  "semDuracao/semPermissoes": "e2f2cf0251b4",
  "semDuracao/soCancelar": "93929b7e64f6",
  callbacks:
    '{"Confirmar":["onCheckIn(group)x1"],"Enviar Anamnese":["onEnviarAnamnese(group)x1"],"Enviar confirmação via WhatsApp":["onWhatsApp(group)x1"],"Reagendar":["onReagendar(group)x1"],"Cancelar agendamento":["onCancelar(group)x1"]}',
  callbacksVoltar:
    '{"Voltar à consulta":["onVoltarConsulta(\\"at-9\\")x1"],"Enviar Anamnese":["onEnviarAnamnese(group)x1"],"Enviar confirmação via WhatsApp":["onWhatsApp(group)x1"]}',
  botoes:
    '["Confirmar","Enviar Anamnese","Enviar confirmação via WhatsApp","Reagendar","Cancelar agendamento"]',
};

describe("rede - AgendaGroupedNextUpCard: DOM por cenario e papel", () => {
  Object.entries(CENARIOS).forEach(([nome, montar]) => {
    Object.entries(PAPEIS).forEach(([papelNome, papel]) => {
      it(`${nome} / ${papelNome}`, () => {
        const { container } = desenhar(montar(), papel);
        const d = digital(container);
        if (process.env.RECORD) console.log(`REC ${nome}/${papelNome} ${d}`);
        else expect(d).toBe(ESPERADO[`${nome}/${papelNome}`]);
      });
    });
  });
});

describe("rede - AgendaGroupedNextUpCard: callbacks", () => {
  function clicarTodos(props, papel = PAPEL_TOTAL) {
    const { container } = desenhar(props, papel);
    const nomes = botoes(container);
    const saida = {};
    [...container.querySelectorAll("button")].forEach((b, i) => {
      CB.forEach((n) => props[n].mockClear());
      fireEvent.click(b);
      saida[nomes[i]] = CB.filter((n) => props[n].mock.calls.length > 0).map(
        (n) => {
          const [arg] = props[n].mock.calls[0];
          const tipo = arg === props.group ? "group" : JSON.stringify(arg);
          return `${n}(${tipo})x${props[n].mock.calls.length}`;
        },
      );
    });
    return saida;
  }

  it("cada botao chama seu callback com o argumento certo", () => {
    const r = clicarTodos(CENARIOS.base());
    if (process.env.RECORD) console.log(`REC callbacks ${JSON.stringify(r)}`);
    else expect(JSON.stringify(r)).toBe(ESPERADO.callbacks);
  });

  it("voltar a consulta chama onVoltarConsulta com o id do atendimento", () => {
    const r = clicarTodos(CENARIOS.emAndamentoMinha());
    if (process.env.RECORD)
      console.log(`REC callbacksVoltar ${JSON.stringify(r)}`);
    else expect(JSON.stringify(r)).toBe(ESPERADO.callbacksVoltar);
  });

  it("clique no cartao abre o detalhe; clique em botao nao propaga", () => {
    const props = CENARIOS.base();
    const { container } = desenhar(props);
    fireEvent.click(container.querySelector("article"));
    expect(props.onOpenSlotDetail).toHaveBeenCalledTimes(1);
    expect(props.onOpenSlotDetail).toHaveBeenCalledWith(props.group);
    fireEvent.click(screen.getByText("Ana Souza"));
    expect(props.onOpenSlotDetail).toHaveBeenCalledTimes(2);
    props.onOpenSlotDetail.mockClear();
    fireEvent.click(container.querySelector("button"));
    expect(props.onOpenSlotDetail).not.toHaveBeenCalled();
  });

  it("sem callbacks nenhum clique estoura", () => {
    const { container } = desenhar({ group: grupo(MISTO()) });
    expect(() => {
      fireEvent.click(container.querySelector("article"));
      container.querySelectorAll("button").forEach((b) => fireEvent.click(b));
    }).not.toThrow();
  });
});

describe("rede - AgendaGroupedNextUpCard: texto, aria e botoes", () => {
  it("grupo misto: selo, itens numerados, contagem regressiva", () => {
    const { container } = desenhar(CENARIOS.base());
    expect(screen.getByText("Ana Souza")).toBeTruthy();
    expect(screen.getByText("1)")).toBeTruthy();
    expect(screen.getByText("2)")).toBeTruthy();
    expect(screen.getByText("Limpeza")).toBeTruthy();
    expect(screen.getByText("Sem procedimento")).toBeTruthy();
    expect(screen.getByText("Em")).toBeTruthy();
    expect(container.querySelectorAll("li")).toHaveLength(2);
    expect(container.textContent).toContain("Próximo · 09:00 →");
    expect(container.textContent).toContain("10:00");
    if (process.env.RECORD)
      console.log(`REC botoes ${JSON.stringify(botoes(container))}`);
    else expect(JSON.stringify(botoes(container))).toBe(ESPERADO.botoes);
  });

  it("paciente sem nome mostra Paciente", () => {
    desenhar(CENARIOS.semNome());
    expect(screen.getByText("Paciente")).toBeTruthy();
  });

  it("sem hora do grupo usa a hora da primeira linha e fim vazio", () => {
    const { container } = desenhar(CENARIOS.semHoraDoGrupo());
    expect(container.textContent).toContain("Próximo · 09:30 →");
  });

  it("sem permissao o botao de cancelar some; sem callback tambem", () => {
    const a = desenhar(CENARIOS.base());
    expect(botoes(a.container)).toContain("Cancelar agendamento");
    a.unmount();
    const b = desenhar(CENARIOS.base(), PAPEIS.semPermissoes);
    expect(botoes(b.container)).not.toContain("Cancelar agendamento");
    b.unmount();
    const c = desenhar(CENARIOS.semCancelarCallback());
    expect(botoes(c.container)).not.toContain("Cancelar agendamento");
  });

  it("compacto do painel do dia mostra os rotulos e o aria", () => {
    desenhar(CENARIOS.compacto());
    expect(screen.getByText("WhatsApp")).toBeTruthy();
    expect(screen.getByLabelText("Reagendar")).toBeTruthy();
  });

  it("nivel 1 sem andamento: nenhum botao; com andamento: so o selo", () => {
    const a = desenhar(CENARIOS.nivel1());
    expect(a.container.querySelectorAll("button")).toHaveLength(0);
    expect(screen.queryByText("Em andamento")).toBeNull();
    a.unmount();
    const b = desenhar(CENARIOS.nivel1EmAndamento());
    expect(b.container.querySelectorAll("button")).toHaveLength(0);
    expect(screen.getByText("Em andamento")).toBeTruthy();
  });

  it("andamento de outra pessoa: sem botao principal", () => {
    const { container } = desenhar(CENARIOS.emAndamentoOutra());
    expect(botoes(container)).not.toContain("Voltar à consulta");
    expect(screen.getByText("Em andamento")).toBeTruthy();
  });

  it("selo de substituicao aparece com ou sem showProfissional", () => {
    const a = desenhar(CENARIOS.substituido());
    const selo = screen.queryByText(/era Dra\. Clara/);
    expect(selo).toBeTruthy();
    expect(selo.getAttribute("title")).toHaveLength(67);
    a.unmount();
    const b = desenhar(CENARIOS.substituidoSemProfissional());
    expect(screen.queryByText(/era Dra\. Clara/)).toBeTruthy();
    b.unmount();
  });

  it("grupo sem linhas nao desenha nada", () => {
    const { container } = desenhar({ group: grupo([]) });
    expect(container.innerHTML).toBe("");
    const outro = desenhar({ group: undefined });
    expect(outro.container.innerHTML).toBe("");
  });
});
