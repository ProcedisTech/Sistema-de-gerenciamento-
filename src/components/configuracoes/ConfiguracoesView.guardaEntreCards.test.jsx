import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
  createMemoryRouter,
  RouterProvider,
  useBlocker,
  useNavigate,
  useParams,
} from "react-router";
import { ConfiguracoesView } from "./ConfiguracoesView";

// Fichas com botão que marca "sujo", como o AnamneseFichasHome real faz ao editar.
vi.mock("../anamnese", () => ({
  AnamneseFichasHome: ({ onDirtyFichaChange }) => (
    <div>
      painel-fichas
      <button onClick={() => onDirtyFichaChange?.(true)} type="button">
        sujar-ficha
      </button>
    </div>
  ),
  AnamneseConfigPublicaPanel: () => <div>painel-anamnese-publica</div>,
}));
vi.mock("./HorarioClinicaPanel", () => ({
  HorarioClinicaPanel: () => <div>painel-horarios</div>,
}));
vi.mock("./FeriadosPanel", () => ({
  FeriadosPanel: () => <div>painel-feriados</div>,
}));
vi.mock("./TemplatesMensagemPanel", () => ({
  TemplatesMensagemPanel: () => <div>painel-templates</div>,
}));

/**
 * Réplica mínima da guarda do App (AppRefactored.jsx: irParaSecao navega com
 * state.guarda; useBlocker barra quando há ficha suja). Serve para provar que o
 * salto ENTRE CARDS pelo menu lateral passa pela mesma guarda do salto dentro do card.
 */
function TelaComGuarda({ aoBloqueio }) {
  const { secao } = useParams();
  const navigate = useNavigate();
  const [sujo, setSujo] = React.useState(false);
  const bloqueio = useBlocker(
    ({ nextLocation }) => sujo && nextLocation.state?.guarda === true,
  );
  React.useEffect(() => aoBloqueio(bloqueio));
  const irParaSecao = (id) =>
    navigate(`/configuracoes/${id ?? ""}`, { state: { guarda: true } });
  return (
    <ConfiguracoesView
      canSeeAgendaConfig
      canSeeAnamnese
      configSection={secao ?? null}
      irParaSecao={irParaSecao}
      onDirtyFichaChange={setSujo}
    />
  );
}

function montar() {
  const registro = { bloqueio: null };
  const router = createMemoryRouter(
    [{ path: "/configuracoes/:secao?", element: (
          <TelaComGuarda
            aoBloqueio={(b) => {
              registro.bloqueio = b;
            }}
          />
        ), }],
    { initialEntries: ["/configuracoes/fichas"] },
  );
  render(<RouterProvider router={router} />);
  return registro;
}

describe("guarda de alteração não salva entre cards", () => {
  it("Fichas sujas → item de outro card (Agenda) no menu lateral fica bloqueado; sem confirmar, o painel não troca", async () => {
    const registro = montar();
    expect(screen.getByText("painel-fichas")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "sujar-ficha" }));

    const lateral = screen.getByRole("complementary");
    await act(async () => {
      fireEvent.click(
        [...lateral.querySelectorAll("button")].find((b) =>
          b.textContent.includes("Horário de atendimento"),
        ),
      );
    });
    expect(registro.bloqueio.state).toBe("blocked");
    expect(screen.getByText("painel-fichas")).toBeInTheDocument();
    expect(screen.queryByText("painel-horarios")).toBeNull();

    await act(async () => registro.bloqueio.reset());
    expect(screen.getByText("painel-fichas")).toBeInTheDocument();
  });

  it("confirmar a saída leva ao item do outro card", async () => {
    const registro = montar();
    fireEvent.click(screen.getByRole("button", { name: "sujar-ficha" }));
    const lateral = screen.getByRole("complementary");
    await act(async () => {
      fireEvent.click(
        [...lateral.querySelectorAll("button")].find((b) =>
          b.textContent.includes("Feriados"),
        ),
      );
    });
    expect(registro.bloqueio.state).toBe("blocked");
    await act(async () => registro.bloqueio.proceed());
    expect(screen.getByText("painel-feriados")).toBeInTheDocument();
    expect(screen.getByText("Horários, feriados e mensagens")).toBeInTheDocument();
  });

  it("pelo seletor do celular o salto entre cards também passa pela guarda", async () => {
    const registro = montar();
    fireEvent.click(screen.getByRole("button", { name: "sujar-ficha" }));
    fireEvent.click(screen.getByRole("button", { expanded: false, name: /Fichas/ }));
    await act(async () => {
      fireEvent.click(screen.getByRole("option", { name: "Templates de mensagem" }));
    });
    expect(registro.bloqueio.state).toBe("blocked");
    expect(screen.queryByText("painel-templates")).toBeNull();
  });

  it("sem alteração, o salto entre cards troca o painel direto", async () => {
    montar();
    const lateral = screen.getByRole("complementary");
    await act(async () => {
      fireEvent.click(
        [...lateral.querySelectorAll("button")].find((b) =>
          b.textContent.includes("Horário de atendimento"),
        ),
      );
    });
    expect(screen.getByText("painel-horarios")).toBeInTheDocument();
  });
});
