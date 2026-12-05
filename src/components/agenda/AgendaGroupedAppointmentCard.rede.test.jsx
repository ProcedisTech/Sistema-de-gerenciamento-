import React from "react";
import { createHash } from "node:crypto";
import process from "node:process";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { AgendaGroupedAppointmentCard } from "./AgendaGroupedAppointmentCard.jsx";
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
  linha({
    id: "a2",
    agendaId: "fedcba98-0000",
    status: "pendente",
    procedimentoNome: "",
  }),
];

const ANDAMENTO = {
  atendimentoStatusCodigo: "aberto",
  atendimentoId: "at-9",
  atendimentoAnfitriaoRoleUserId: "ru-1",
};

function desenhar(props, papel = PAPEL_TOTAL) {
  usePapel.mockReturnValue(papel);
  return render(
    <React.StrictMode>
      <AgendaGroupedAppointmentCard {...props} />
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

const CALLBACKS = () => ({
  onOpenSlotDetail: vi.fn(),
  onConfirmar: vi.fn(),
  onIniciarAtendimento: vi.fn(),
  onVoltarConsulta: vi.fn(),
  onWhatsApp: vi.fn(),
  onReagendar: vi.fn(),
  onCancelar: vi.fn(),
  onAdvanceClick: vi.fn(),
});

const OFERTA = { targetHoraInicio: "08:30:00" };

const CENARIOS = {
  base: () => ({ group: grupo(MISTO()), ...CALLBACKS() }),
  semCancelarCallback: () => ({ group: grupo(MISTO()) }),
  destacado: () => ({ group: grupo(MISTO()), highlighted: true }),
  compacto: () => ({
    group: grupo(MISTO()),
    compact: true,
    showProfissional: true,
    ...CALLBACKS(),
  }),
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
  nivel1: () => ({ group: grupo(MISTO()), isNivel1: true, ...CALLBACKS() }),
  nivel1Profissional: () => ({
    group: grupo(MISTO()),
    isNivel1: true,
    showProfissional: true,
    ...CALLBACKS(),
  }),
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
  adiantar: () => ({
    group: grupo([linha({ horaInicio: "10:00" })]),
    advanceOffer: OFERTA,
    ...CALLBACKS(),
  }),
  adiantarSemCallback: () => ({
    group: grupo([linha({ horaInicio: "10:00" })]),
    advanceOffer: OFERTA,
  }),
  adiantarNivel1: () => ({
    group: grupo([linha({ horaInicio: "10:00" })]),
    advanceOffer: OFERTA,
    isNivel1: true,
    ...CALLBACKS(),
  }),
  adiantarInvalido: () => ({
    group: grupo([linha({ horaInicio: "08:00" })]),
    advanceOffer: OFERTA,
    ...CALLBACKS(),
  }),
  cancelado: () => ({
    group: grupo([linha({ status: "cancelado" })]),
    ...CALLBACKS(),
  }),
  statusDesconhecido: () => ({
    group: grupo([linha({ status: "outro" })]),
    ...CALLBACKS(),
  }),
  semNomeDoPaciente: () => ({
    group: grupo([linha()], { pacienteNome: "" }),
    ...CALLBACKS(),
  }),
  semAgendaId: () => ({
    group: grupo([linha({ agendaId: undefined, id: "zz-1234-abcd" })]),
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
};

const ESPERADO = {
  "base/total": "5d9b1520fe7a",
  "base/semPermissoes": "3b30e87a5fe7",
  "semCancelarCallback/total": "3b30e87a5fe7",
  "semCancelarCallback/semPermissoes": "3b30e87a5fe7",
  "destacado/total": "85c39ac1aaea",
  "destacado/semPermissoes": "85c39ac1aaea",
  "compacto/total": "7adbfb4fd452",
  "compacto/semPermissoes": "d497f1f2f4a9",
  "comProfissional/total": "7adbfb4fd452",
  "comProfissional/semPermissoes": "d497f1f2f4a9",
  "profissionalSemNome/total": "19a14402f8a6",
  "profissionalSemNome/semPermissoes": "0cfa80bfd9e2",
  "substituido/total": "475bdb1ff837",
  "substituido/semPermissoes": "fb51b0705855",
  "nivel1/total": "377f3fdcf87f",
  "nivel1/semPermissoes": "377f3fdcf87f",
  "nivel1Profissional/total": "11fc2da58b56",
  "nivel1Profissional/semPermissoes": "11fc2da58b56",
  "nivel1EmAndamento/total": "6c8775ba2ce2",
  "nivel1EmAndamento/semPermissoes": "6c8775ba2ce2",
  "emAndamentoMinha/total": "6f260b3eb2c7",
  "emAndamentoMinha/semPermissoes": "6f260b3eb2c7",
  "emAndamentoOutra/total": "5ddb1968a05b",
  "emAndamentoOutra/semPermissoes": "5ddb1968a05b",
  "adiantar/total": "6be931aa1a40",
  "adiantar/semPermissoes": "78a3dbb5b3f9",
  "adiantarSemCallback/total": "687548f431ff",
  "adiantarSemCallback/semPermissoes": "0cfa80bfd9e2",
  "adiantarNivel1/total": "62a95401d018",
  "adiantarNivel1/semPermissoes": "62a95401d018",
  "adiantarInvalido/total": "19a14402f8a6",
  "adiantarInvalido/semPermissoes": "0cfa80bfd9e2",
  "cancelado/total": "26085afc17fc",
  "cancelado/semPermissoes": "26085afc17fc",
  "statusDesconhecido/total": "448d6ee26e87",
  "statusDesconhecido/semPermissoes": "448d6ee26e87",
  "semNomeDoPaciente/total": "25c293d934a8",
  "semNomeDoPaciente/semPermissoes": "f9291b1aab91",
  "semAgendaId/total": "2391fe8288fb",
  "semAgendaId/semPermissoes": "d1d88eb2a895",
};

describe("rede - AgendaGroupedAppointmentCard: DOM por cenario e papel", () => {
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

describe("rede - AgendaGroupedAppointmentCard: texto, aria e botoes", () => {
  it("grupo misto: itens numerados, selo de status e ids curtos", () => {
    const { container } = desenhar(CENARIOS.base());
    expect(screen.getByText("Ana Souza")).toBeTruthy();
    expect(screen.getByText("1)")).toBeTruthy();
    expect(screen.getByText("2)")).toBeTruthy();
    expect(screen.getByText("Limpeza")).toBeTruthy();
    expect(screen.getByText("Sem procedimento")).toBeTruthy();
    expect(screen.getByText("1 pend · 1 conf")).toBeTruthy();
    expect(screen.getByText("#ABCD #FEDC")).toBeTruthy();
    expect(container.querySelectorAll("li")).toHaveLength(2);
    expect(botoes(container)).toEqual([
      "Confirmar",
      "Enviar Anamnese",
      "Enviar confirmação via WhatsApp",
      "Reagendar",
      "Cancelar agendamento",
    ]);
  });

  it("sem permissao de cancelar o botao some; sem iniciar o principal tambem", () => {
    const { container } = desenhar(
      { group: grupo([linha()]), ...CALLBACKS() },
      PAPEIS.semPermissoes,
    );
    expect(botoes(container)).toEqual([
      "Enviar Anamnese",
      "Enviar confirmação via WhatsApp",
      "Reagendar",
    ]);
  });

  it("sem callback de cancelar nao ha botao de cancelar", () => {
    const { container } = desenhar(CENARIOS.semCancelarCallback());
    expect(botoes(container)).not.toContain("Cancelar agendamento");
  });

  it("compacto do painel do dia mostra os rotulos e o aria", () => {
    const { container } = desenhar(CENARIOS.compacto());
    expect(screen.getByText("WhatsApp")).toBeTruthy();
    expect(screen.getByText("Reagendar")).toBeTruthy();
    expect(screen.getByLabelText("Reagendar")).toBeTruthy();
    expect(container.querySelectorAll("button").length).toBe(5);
  });

  it("paciente sem nome mostra 'Paciente'", () => {
    desenhar(CENARIOS.semNomeDoPaciente());
    expect(screen.getByText("Paciente")).toBeTruthy();
  });

  it("showProfissional mostra o nome; sem a prop nao mostra", () => {
    desenhar(CENARIOS.comProfissional());
    expect(screen.getByText("Dr. Bruno")).toBeTruthy();
  });

  it("sem showProfissional o nome do profissional nao aparece", () => {
    desenhar(CENARIOS.base());
    expect(screen.queryByText("Dr. Bruno")).toBeNull();
  });

  it("selo de substituicao com titulo e motivo", () => {
    desenhar(CENARIOS.substituido());
    const selo = screen.getByText(/era Dra\. Clara/);
    expect(selo.getAttribute("title")).toContain("Dra. Clara");
    expect(selo.getAttribute("title")).toContain("Falta");
  });

  it("nivel 1 sem andamento: nenhum botao", () => {
    const { container } = desenhar(CENARIOS.nivel1());
    expect(container.querySelectorAll("button")).toHaveLength(0);
    expect(screen.queryByText("Em andamento")).toBeNull();
  });

  it("nivel 1 com consulta em andamento mostra so o selo", () => {
    const { container } = desenhar(CENARIOS.nivel1EmAndamento());
    expect(screen.getByText("Em andamento")).toBeTruthy();
    expect(container.querySelectorAll("button")).toHaveLength(0);
  });

  it("em andamento: minha consulta tem 'Voltar'; de outra pessoa nao tem principal", () => {
    const minha = desenhar(CENARIOS.emAndamentoMinha());
    expect(screen.getByText("Em andamento")).toBeTruthy();
    expect(botoes(minha.container)).toContain("Voltar à consulta");
    expect(botoes(minha.container)).not.toContain("Reagendar");
    minha.unmount();
    const outra = desenhar(CENARIOS.emAndamentoOutra());
    expect(screen.getByText("Em andamento")).toBeTruthy();
    expect(botoes(outra.container)).not.toContain("Voltar à consulta");
  });

  it("oferta de adiantar: texto, e some em nivel 1, sem callback ou oferta invalida", () => {
    const ok = desenhar(CENARIOS.adiantar());
    expect(screen.getByText("Adiantar para 08:30")).toBeTruthy();
    ok.unmount();
    [
      CENARIOS.adiantarNivel1,
      CENARIOS.adiantarSemCallback,
      CENARIOS.adiantarInvalido,
    ].forEach((montar) => {
      const v = desenhar(montar());
      expect(screen.queryByText(/Adiantar para/)).toBeNull();
      v.unmount();
    });
  });

  it("ponto de status por linha", () => {
    const { container } = desenhar({
      group: grupo([
        linha({ id: "c", status: "confirmado" }),
        linha({ id: "p", status: "pendente" }),
        linha({ id: "x", status: "cancelado" }),
        linha({ id: "o", status: "outro" }),
      ]),
    });
    const pontos = [...container.querySelectorAll("li > span:first-child")].map(
      (s) => s.className,
    );
    expect(pontos[0]).toContain("bg-status-ok");
    expect(pontos[1]).toContain("bg-status-warn");
    expect(pontos[2]).toContain("bg-status-danger");
    expect(pontos[3]).toContain("bg-ink-300");
  });

  it("destacado troca a borda; faixa lateral e aria-hidden", () => {
    const { container } = desenhar(CENARIOS.destacado());
    const art = container.querySelector("article");
    expect(art.className).toContain("border-vivid-teal-500");
    expect(
      container.querySelector("article > div").getAttribute("aria-hidden"),
    ).toBe("true");
  });

  it("sem agendas ou sem grupo: nada e desenhado", () => {
    expect(desenhar({ group: grupo([]) }).container.innerHTML).toBe("");
    expect(desenhar({ group: undefined }).container.innerHTML).toBe("");
  });
});

describe("rede - AgendaGroupedAppointmentCard: callbacks", () => {
  it("clicar no cartao abre o detalhe com o grupo; clicar num botao nao abre", () => {
    const p = CENARIOS.base();
    const { container } = desenhar(p);
    fireEvent.click(container.querySelector("article"));
    expect(p.onOpenSlotDetail).toHaveBeenCalledTimes(1);
    expect(p.onOpenSlotDetail).toHaveBeenCalledWith(p.group);
    fireEvent.click(screen.getByLabelText("Reagendar"));
    expect(p.onOpenSlotDetail).toHaveBeenCalledTimes(1);
  });

  it("clicar no cartao sem callback nao quebra", () => {
    const { container } = desenhar({ group: grupo(MISTO()) });
    fireEvent.click(container.querySelector("article"));
  });

  it("confirmar, whatsapp, reagendar e cancelar recebem o grupo", () => {
    const p = CENARIOS.base();
    desenhar(p);
    fireEvent.click(screen.getByText("Confirmar"));
    expect(p.onConfirmar).toHaveBeenCalledWith(p.group);
    fireEvent.click(screen.getByLabelText("Enviar confirmação via WhatsApp"));
    expect(p.onWhatsApp).toHaveBeenCalledWith(p.group);
    fireEvent.click(screen.getByLabelText("Reagendar"));
    expect(p.onReagendar).toHaveBeenCalledWith(p.group);
    fireEvent.click(screen.getByLabelText("Cancelar agendamento"));
    expect(p.onCancelar).toHaveBeenCalledWith(p.group);
  });

  it("iniciar atendimento recebe o grupo", () => {
    const p = { group: grupo([linha()]), ...CALLBACKS() };
    desenhar(p);
    fireEvent.click(screen.getByText("Iniciar atendimento"));
    expect(p.onIniciarAtendimento).toHaveBeenCalledWith(p.group);
    expect(p.onConfirmar).not.toHaveBeenCalled();
  });

  it("enviar anamnese chama onEnviarAnamnese uma vez com o grupo", () => {
    const aoEnviar = vi.fn();
    const p = { group: grupo([linha()]), onEnviarAnamnese: aoEnviar };
    desenhar(p);
    fireEvent.click(screen.getByLabelText("Enviar Anamnese"));
    expect(aoEnviar).toHaveBeenCalledTimes(1);
    expect(aoEnviar.mock.calls[0][0]).toBe(p.group);
  });

  it("anamnese: um argumento so; sem funcao o clique nao gera erro", () => {
    const aoEnviar = vi.fn();
    const p = { group: grupo([linha()]), onEnviarAnamnese: aoEnviar };
    const { unmount } = desenhar(p);
    fireEvent.click(screen.getByLabelText("Enviar Anamnese"));
    expect(aoEnviar.mock.calls[0]).toHaveLength(1);
    unmount();
    const erros = [];
    const anotar = (e) => {
      erros.push(e.message);      e.preventDefault();
    };
    window.addEventListener("error", anotar);
    [undefined, null].forEach((valor) => {
      const aoAbrir = vi.fn();
      const tela = desenhar({
        group: grupo([linha()]),
        onEnviarAnamnese: valor,
        onOpenSlotDetail: aoAbrir,
      });
      fireEvent.click(screen.getByLabelText("Enviar Anamnese"));
      expect(aoAbrir).not.toHaveBeenCalled();
      tela.unmount();
    });
    window.removeEventListener("error", anotar);
    expect(erros).toEqual([]);
  });

  it("voltar a consulta recebe o id do atendimento", () => {
    const p = CENARIOS.emAndamentoMinha();
    desenhar(p);
    fireEvent.click(screen.getByText("Voltar à consulta"));
    expect(p.onVoltarConsulta).toHaveBeenCalledWith("at-9");
  });

  it("adiantar recebe a primeira linha e a oferta", () => {
    const p = CENARIOS.adiantar();
    desenhar(p);
    fireEvent.click(screen.getByText("Adiantar para 08:30"));
    expect(p.onAdvanceClick).toHaveBeenCalledWith(
      p.group.appointments[0],
      OFERTA,
    );
  });

  it("sem callbacks os botoes nao quebram", () => {
    desenhar({ group: grupo(MISTO()) });
    fireEvent.click(screen.getByText("Confirmar"));
    fireEvent.click(screen.getByLabelText("Reagendar"));
    fireEvent.click(screen.getByLabelText("Enviar confirmação via WhatsApp"));
  });
});
