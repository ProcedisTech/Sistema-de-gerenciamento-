import React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AgendaAppointmentCardRich } from "./AgendaAppointmentCardRich.jsx";
import { usePapel } from "../../hooks/usePapel.js";

vi.mock("../../hooks/usePapel.js", () => ({ usePapel: vi.fn() }));
vi.mock("../hooks/useFusoClinica.js", () => ({
  useFusoClinica: () => ({ fuso: "America/Sao_Paulo" }),
}));

function papel(dados) {
  usePapel.mockReturnValue({ roleUserId: "ru-1", ...dados });
}
function ag(extra) {
  return {
    id: "ag-1",
    status: "confirmado",
    tipo: "agendamento",
    horaInicio: "09:00:00",
    duracaoMin: 30,
    pacienteNome: "Ana",
    profissionalNome: "Dr. Bruno",
    procedimentoNome: "Limpeza",
    ...extra,
  };
}
function desenhar(appointment, props) {
  return render(
    <AgendaAppointmentCardRich appointment={appointment} {...props} />,
  );
}
afterEach(cleanup);

const PERMITIDO = { canStartAnamnese: true, canDeleteAgenda: true };

describe("AgendaAppointmentCardRich (rede, original)", () => {
  it("cartao confirmado: textos, faixa, selo e botoes", () => {
    papel(PERMITIDO);
    const { container } = desenhar(ag(), {
      onCancelar: () => {},
      onEnviarAnamnese: () => {},
    });
    const art = container.querySelector("article");
    expect(art.textContent).toBe(
      "09:0030 minANpacienteAnaLimpezaDr. BrunoConfirmado#AG1Iniciar atendimentoAnamneseWhatsAppReagendarCancelar",
    );
    expect(art.querySelector("article > div").className).toContain(
      "bg-status-ok",
    );
    const linha = screen.getByText("Dr. Bruno").parentElement;
    expect(linha.getAttribute("title")).toBe("Dr. Bruno");
    expect(linha.className).toBe(
      "mt-0.5 flex flex-wrap items-center gap-1.5 text-[11.5px] font-normal text-ink-500",
    );
    expect(screen.getByText("Dr. Bruno").className).toBe("truncate");
    expect(screen.getByText("Limpeza").getAttribute("title")).toBe("Limpeza");
    expect(
      [...container.querySelectorAll("button")].map((b) =>
        b.getAttribute("aria-label"),
      ),
    ).toEqual([
      null,
      "Enviar Anamnese",
      "Enviar confirmação via WhatsApp",
      "Reagendar",
      "Cancelar agendamento",
    ]);
  });

  it("sem profissional nao ha linha do profissional; sem procedimento mostra o padrao", () => {
    papel(PERMITIDO);
    const { container } = desenhar(
      ag({ profissionalNome: "", procedimentoNome: "", pacienteNome: "" }),
    );
    expect(container.querySelector("article").textContent).toContain(
      "pacientePacienteSem procedimento",
    );
    expect(
      container.querySelector('[title="Sem procedimento"]'),
    ).not.toBeNull();
    expect(container.querySelector(".mt-0\\.5.flex-wrap")).toBeNull();
  });

  it("troca de profissional: selo com titulo, motivo e nome original", () => {
    papel(PERMITIDO);
    desenhar(
      ag({
        profissionalOriginalNome: "Dra. Clara",
        motivoTrocaProfissional: "Ferias",
      }),
    );
    expect(
      screen.getByText("Substituído · era Dra. Clara").getAttribute("title"),
    ).toBe(
      "Substituído (agendado originalmente com Dra. Clara) · Motivo: Ferias",
    );
    cleanup();
    desenhar(ag({ profissionalOriginalNome: "Dr. Bruno" }));
    expect(screen.queryByText(/Substituído/)).toBeNull();
    cleanup();
    desenhar(ag({ profissionalOriginalNome: "Dra. Clara" }));
    expect(
      screen.getByText("Substituído · era Dra. Clara").getAttribute("title"),
    ).toBe("Substituído (agendado originalmente com Dra. Clara)");
  });

  it("status: rotulo e cor da faixa de cada um", () => {
    papel(PERMITIDO);
    const esperado = {
      agendado: ["agendado", "bg-ink-300"],
      realizado: ["Concluída", "bg-blue-500"],
      cancelado: ["Cancelado", "bg-status-danger"],
    };
    for (const [st, [rotulo, faixa]] of Object.entries(esperado)) {
      const { container } = desenhar(ag({ status: st }));
      expect(screen.getByText(rotulo)).toBeTruthy();
      expect(container.querySelector("article > div").className).toContain(
        faixa,
      );
      cleanup();
    }
  });

  it("realizado: sem duracao, com resumo de execucao", () => {
    papel(PERMITIDO);
    const { container } = desenhar(
      ag({ status: "realizado", horaInicioReal: "2026-01-01T12:00:00Z" }),
      { compact: true },
    );
    const texto = container.querySelector("article").textContent;
    expect(texto).not.toContain("30 min");
    expect(texto).toMatch(/01\/01 · 09:00–\d\d:\d\d \(\d+ min\)/);
    expect(texto).toContain("Concluída");
  });

  it("cliques: botao dispara o callback e nao abre o detalhe; o resto do cartao abre", () => {
    papel(PERMITIDO);
    const aoAbrir = vi.fn();
    const aoReagendar = vi.fn();
    const aoCancelar = vi.fn();
    const a = ag();
    const { container } = desenhar(a, {
      onOpenSlotDetail: aoAbrir,
      onReagendar: aoReagendar,
      onCancelar: aoCancelar,
    });
    fireEvent.click(screen.getByLabelText("Reagendar"));
    fireEvent.click(screen.getByLabelText("Cancelar agendamento"));
    expect(aoReagendar).toHaveBeenCalledWith(a);
    expect(aoCancelar).toHaveBeenCalledWith(a);
    expect(aoAbrir).not.toHaveBeenCalled();
    fireEvent.click(container.querySelector("article"));
    expect(aoAbrir).toHaveBeenCalledWith(a);
  });

  it("cancelar so aparece com permissao e callback", () => {
    papel({ canStartAnamnese: true, canDeleteAgenda: false });
    desenhar(ag(), { onCancelar: () => {} });
    expect(screen.queryByLabelText("Cancelar agendamento")).toBeNull();
    cleanup();
    papel(PERMITIDO);
    desenhar(ag());
    expect(screen.queryByLabelText("Cancelar agendamento")).toBeNull();
  });

  it("nivel 1: sem botoes", () => {
    papel(PERMITIDO);
    desenhar(ag(), { isNivel1: true });
    expect(screen.queryAllByRole("button")).toHaveLength(0);
    expect(screen.queryByText("Em andamento")).toBeNull();
  });

  it("adiantar: so com callback e fora do nivel 1", () => {
    papel(PERMITIDO);
    const oferta = {
      agendaId: "ag-1",
      targetHoraInicio: "08:30:00",
      targetHoraFim: "09:00:00",
    };
    const aoAdiantar = vi.fn();
    const a = ag();
    desenhar(a, { advanceOffer: oferta });
    expect(screen.queryByText(/Adiantar para/)).toBeNull();
    cleanup();
    desenhar(a, {
      advanceOffer: oferta,
      onAdvanceClick: aoAdiantar,
      isNivel1: true,
    });
    expect(screen.queryByText(/Adiantar para/)).toBeNull();
  });

  it("bloqueio: texto, estilo, remover e clique no cartao", () => {
    papel(PERMITIDO);
    const aoAbrir = vi.fn();
    const aoRemover = vi.fn();
    const b = ag({ tipo: "bloqueio", horaFim: "10:00:00", duracaoMin: 60 });
    const { container } = desenhar(b, {
      showProfissional: true,
      onOpenSlotDetail: aoAbrir,
      onRemoverBloqueio: aoRemover,
    });
    const art = container.querySelector("article");
    expect(art.textContent).toBe(
      "09:0060 minLimpeza09:00–10:00 · Dr. BrunoBloqueio",
    );
    expect(art.getAttribute("style")).toContain("repeating-linear-gradient");
    expect(art.querySelector("div[aria-hidden]").className).toContain(
      "bg-ink-400",
    );
    fireEvent.click(screen.getByLabelText("Remover bloqueio"));
    expect(aoRemover).toHaveBeenCalledWith(b);
    expect(aoAbrir).not.toHaveBeenCalled();
    fireEvent.click(art);
    expect(aoAbrir).toHaveBeenCalledWith(b);
  });

  it("bloqueio: nivel 1 sem remover; removendo desabilita; cancelado vira cartao comum", () => {
    papel(PERMITIDO);
    desenhar(ag({ tipo: "bloqueio" }), { isNivel1: true });
    expect(screen.queryByLabelText("Remover bloqueio")).toBeNull();
    cleanup();
    desenhar(ag({ tipo: "bloqueio" }), { submittingRemoverBloqueioId: "ag-1" });
    expect(screen.getByLabelText("Remover bloqueio").disabled).toBe(true);
    cleanup();
    desenhar(ag({ tipo: "bloqueio" }), {
      submittingRemoverBloqueioId: "outro",
    });
    expect(screen.getByLabelText("Remover bloqueio").disabled).toBe(false);
    cleanup();
    desenhar(ag({ tipo: "bloqueio", status: "cancelado" }));
    expect(document.body.textContent).toBe(
      "09:0030 minANpacienteAnaLimpezaDr. BrunoBloqueio#AG1AnamneseWhatsAppReagendar",
    );
  });

  it("destaque acrescenta a borda do tema", () => {
    papel(PERMITIDO);
    const { container } = desenhar(ag(), { highlighted: true });
    expect(container.querySelector("article").className).toContain(
      "border-vivid-teal-500",
    );
  });
});
