import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
  AgendaRailCardActions,
  ConsultaEmAndamentoChip,
  ProfissionalSubstituidoBadge,
} from "./AgendaRailCardActions.jsx";

const appt = { id: "a1" };
const TODOS = ["anamnese", "whatsapp", "reagendar", "cancelar"];

describe("rede - AgendaRailCardActions", () => {
  it("botões secundários na ordem fixa, com title, aria-label e type=button", () => {
    render(
      <AgendaRailCardActions
        appointment={appt}
        actions={{ primary: "confirmar", secondary: [...TODOS].reverse() }}
        onCancelar={() => {}}
      />,
    );
    const bs = screen.getAllByRole("button");
    expect(bs.map((b) => b.textContent)).toEqual([
      "Confirmar",
      "Anamnese",
      "WhatsApp",
      "Reagendar",
      "Cancelar",
    ]);
    bs.forEach((b) => expect(b).toHaveAttribute("type", "button"));
    expect(bs[1]).toHaveAttribute("title", "Anamnese");
    expect(bs[1]).toHaveAttribute("aria-label", "Enviar Anamnese");
    expect(bs[2]).toHaveAttribute(
      "aria-label",
      "Enviar confirmação via WhatsApp",
    );
    expect(bs[3]).toHaveAttribute("aria-label", "Reagendar");
    expect(bs[4]).toHaveAttribute("title", "Cancelar agendamento");
    expect(bs[4]).toHaveAttribute("aria-label", "Cancelar agendamento");
  });

  it("modo compacto: secundários sem texto, só ícone; primário mantém texto", () => {
    render(
      <AgendaRailCardActions
        appointment={appt}
        actions={{ primary: "voltar", secondary: TODOS }}
        compact
        onCancelar={() => {}}
      />,
    );
    const bs = screen.getAllByRole("button");
    expect(bs.map((b) => b.textContent)).toEqual([
      "Voltar à consulta",
      "",
      "",
      "",
      "",
    ]);
    expect(
      screen.getByRole("button", { name: "Enviar Anamnese" }),
    ).toBeInTheDocument();
  });

  it("sem compact: Anamnese e WhatsApp com palavra visível e ícones diferentes", () => {
    render(
      <AgendaRailCardActions
        appointment={appt}
        actions={{ primary: null, secondary: ["anamnese", "whatsapp"] }}
      />,
    );
    expect(screen.getByText("Anamnese")).toBeVisible();
    expect(screen.getByText("WhatsApp")).toBeVisible();
    const [ana, zap] = screen.getAllByRole("button");
    expect(ana.querySelector("svg")).toHaveClass("lucide-clipboard-list");
    expect(zap.querySelector("svg")).not.toHaveClass("lucide-clipboard-list");
  });

  it("cancelar só aparece com onCancelar", () => {
    const { rerender } = render(
      <AgendaRailCardActions
        appointment={appt}
        actions={{ primary: null, secondary: ["cancelar"] }}
      />,
    );
    expect(
      screen.queryByRole("button", { name: "Cancelar agendamento" }),
    ).toBeNull();
    const onCancelar = vi.fn();
    rerender(
      <AgendaRailCardActions
        appointment={appt}
        actions={{ primary: null, secondary: ["cancelar"] }}
        onCancelar={onCancelar}
      />,
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Cancelar agendamento" }),
    );
    expect(onCancelar).toHaveBeenCalledWith(appt);
  });

  it("callbacks secundários recebem o appointment", () => {
    const f = {
      onEnviarAnamnese: vi.fn(),
      onWhatsApp: vi.fn(),
      onReagendar: vi.fn(),
    };
    render(
      <AgendaRailCardActions
        appointment={appt}
        actions={{ primary: null, secondary: TODOS }}
        {...f}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Enviar Anamnese" }));
    fireEvent.click(screen.getByRole("button", { name: /WhatsApp/ }));
    fireEvent.click(screen.getByRole("button", { name: "Reagendar" }));
    expect(f.onEnviarAnamnese).toHaveBeenCalledWith(appt);
    expect(f.onWhatsApp).toHaveBeenCalledWith(appt);
    expect(f.onReagendar).toHaveBeenCalledWith(appt);
  });

  it("clique sem callbacks não lança", () => {
    render(
      <AgendaRailCardActions
        appointment={appt}
        actions={{ primary: "confirmar", secondary: TODOS }}
      />,
    );
    screen.getAllByRole("button").forEach((b) => fireEvent.click(b));
  });

  it("primário: confirmar chama onConfirmar; iniciar chama onIniciarAtendimento", () => {
    const onConfirmar = vi.fn();
    const onIniciarAtendimento = vi.fn();
    const { rerender } = render(
      <AgendaRailCardActions
        appointment={appt}
        actions={{ primary: "confirmar", secondary: [] }}
        onConfirmar={onConfirmar}
        onIniciarAtendimento={onIniciarAtendimento}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Confirmar" }));
    expect(onConfirmar).toHaveBeenCalledWith(appt);
    expect(onIniciarAtendimento).not.toHaveBeenCalled();
    rerender(
      <AgendaRailCardActions
        appointment={appt}
        actions={{ primary: "iniciar", secondary: [] }}
        onConfirmar={onConfirmar}
        onIniciarAtendimento={onIniciarAtendimento}
      />,
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Iniciar atendimento" }),
    );
    expect(onIniciarAtendimento).toHaveBeenCalledWith(appt);
    expect(onConfirmar).toHaveBeenCalledTimes(1);
  });

  it("onPrimaryClick tem precedência sobre onConfirmar", () => {
    const onPrimaryClick = vi.fn();
    const onConfirmar = vi.fn();
    render(
      <AgendaRailCardActions
        appointment={appt}
        actions={{ primary: "confirmar", secondary: [] }}
        onPrimaryClick={onPrimaryClick}
        onConfirmar={onConfirmar}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Confirmar" }));
    expect(onPrimaryClick).toHaveBeenCalledWith(appt);
    expect(onConfirmar).not.toHaveBeenCalled();
  });

  it("voltar sem onVoltarConsulta cai em onPrimaryClick, depois em onIniciarAtendimento", () => {
    const onPrimaryClick = vi.fn();
    const onIniciar = vi.fn();
    const actions = { primary: "voltar", secondary: [], atendimentoId: "x" };
    const { rerender } = render(
      <AgendaRailCardActions
        appointment={appt}
        actions={actions}
        onPrimaryClick={onPrimaryClick}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Voltar à consulta" }));
    expect(onPrimaryClick).toHaveBeenCalledWith(appt);
    rerender(
      <AgendaRailCardActions
        appointment={appt}
        actions={actions}
        onIniciarAtendimento={onIniciar}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Voltar à consulta" }));
    expect(onIniciar).toHaveBeenCalledWith(appt);
  });

  it("sem primário e sem secundários só o contêiner; chip só com emAndamento", () => {
    const { container, rerender } = render(
      <AgendaRailCardActions
        appointment={appt}
        actions={{ primary: null, secondary: [] }}
      />,
    );
    expect(container.firstChild.children).toHaveLength(0);
    rerender(
      <AgendaRailCardActions
        appointment={appt}
        actions={{ primary: null, secondary: [], emAndamento: true }}
      />,
    );
    expect(screen.getByText("Em andamento")).toBeInTheDocument();
    expect(container.firstChild.children).toHaveLength(1);
  });

  it("className e secondaryRowClassName são aplicados", () => {
    const { container } = render(
      <AgendaRailCardActions
        appointment={appt}
        actions={{ primary: null, secondary: ["whatsapp"] }}
        className="raiz-x"
        secondaryRowClassName="linha-x"
      />,
    );
    expect(container.firstChild).toHaveClass("raiz-x");
    expect(container.querySelector(".linha-x")).toBeTruthy();
  });

  it("primaryHeightClass e primaryIconClass chegam ao botão primário", () => {
    render(
      <AgendaRailCardActions
        appointment={appt}
        actions={{ primary: "confirmar", secondary: [] }}
        primaryHeightClass="h-11"
        primaryIconClass="h-9 w-9"
      />,
    );
    const b = screen.getByRole("button", { name: "Confirmar" });
    expect(b.className).toContain("h-11");
    expect(b.querySelector("svg").getAttribute("class")).toContain("h-9 w-9");
  });

  it("chip e selo de substituído", () => {
    render(<ConsultaEmAndamentoChip className="zz" />);
    expect(screen.getByText("Em andamento")).toHaveClass("zz");
    const { container } = render(
      <ProfissionalSubstituidoBadge
        profissionalOriginalNome=" Ana "
        motivoTrocaProfissional=" gripe "
      />,
    );
    expect(container.textContent).toBe("Substituído · era Ana");
    expect(container.firstChild).toHaveAttribute(
      "title",
      "Substituído (agendado originalmente com Ana) · Motivo: gripe",
    );
    const v = render(
      <ProfissionalSubstituidoBadge profissionalOriginalNome="  " />,
    );
    expect(v.container.firstChild).toBeNull();
  });
});
