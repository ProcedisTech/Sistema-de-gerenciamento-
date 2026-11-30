import { StrictMode } from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { HorarioSemanaEditor } from "./HorarioSemanaEditor.jsx";

const faixa = (horaInicio, horaFim) => ({ horaInicio, horaFim });

// Semana com tudo desligado, exceto os dias informados por índice.
function montarDias(ligados) {
  return [0, 1, 2, 3, 4, 5, 6].map((indice) => ({
    ativo: indice in ligados,
    turnos: [ligados[indice] ?? faixa("08:00", "18:00")],
  }));
}

const GRADE_SO_SEGUNDA = [
  { diaSemana: 1, ativo: true, ...faixa("08:00", "18:00") },
];

function abrir(ligados) {
  const props = { gradeClinica: GRADE_SO_SEGUNDA, onChange: vi.fn() };
  return render(
    <StrictMode>
      <HorarioSemanaEditor diasConfig={montarDias(ligados)} {...props} />
    </StrictMode>,
  );
}

const marca = (id) => screen.getByTestId(id);

describe("HorarioSemanaEditor comparado à grade da clínica", () => {
  it("informa o expediente do dia aberto e sinaliza exceção no dia sem expediente", () => {
    abrir({ 1: faixa("09:00", "17:00"), 6: faixa("10:00", "12:00") });

    expect(marca("clinica-status-1")).toHaveTextContent(
      "Expediente: 08:00 - 18:00",
    );
    expect(marca("clinica-status-6")).toHaveTextContent("Clínica fechada");
    expect(marca("alerta-dia-fechado-6")).toHaveTextContent(
      "Horário de exceção (clínica fechada)",
    );
    expect(screen.queryByTestId("alerta-dia-fechado-1")).toBeNull();
    expect(screen.queryByTestId("alerta-turno-fora-1-0")).toBeNull();
    expect(screen.queryByTestId("alerta-turno-fora-6-0")).toBeNull();
  });

  it("avisa no próprio turno quando ele passa do fim do expediente", () => {
    abrir({ 1: faixa("08:00", "20:00") });

    expect(marca("alerta-turno-fora-1-0")).toHaveTextContent(
      "Fora do expediente da clínica (08:00 - 18:00)",
    );
  });
});
