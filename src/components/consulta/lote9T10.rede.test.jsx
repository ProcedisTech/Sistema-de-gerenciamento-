import { createHash } from "node:crypto";
import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ConsultaHub } from "./ConsultaHub.jsx";
import DisponibilidadeProfissionalModal from "../configuracoes/DisponibilidadeProfissionalModal.jsx";

const dados = vi.hoisted(() => ({ buscar: vi.fn() }));
vi.mock("../../hooks/useTermosPendentes", () => ({
  useTermosPendentes: () => ({
    count: 2,
    resolucao: { faltantes: [] },
    loading: false,
  }),
}));
vi.mock("../../hooks/useAnamneseStatusPaciente", () => ({
  useAnamneseStatusPaciente: () => null,
}));
vi.mock("../planos/usePlanosPaciente.js", () => ({
  usePlanosPaciente: () => ({ planos: [{ statusCodigo: "ativo", itens: [] }] }),
}));
vi.mock("../../utils/planejamentoProfileMetrics.js", async (original) => ({
  ...(await original()),
  calcSessoesPlano: () => ({ feitas: 1, total: 3 }),
}));
vi.mock("../../hooks/usePapel.js", () => ({
  usePapel: () => ({ tem: () => true, isDono: true }),
}));
vi.mock("../../hooks/useChaveDeAviso.js", () => ({ useChaveDeAviso: () => 0 }));
vi.mock("../../services/api.js", () => ({
  disponibilidadeApi: {
    buscar: (...a) => dados.buscar(...a),
    atualizar: vi.fn(),
  },
  getApiErrorToastMessage: (_e, reserva) => reserva,
}));
vi.mock("../../contexts/useToast.js", () => {
  const avisos = { success: () => {}, error: () => {} };
  return { useToast: () => avisos };
});

// Retrato de um trecho: marcacao (classes em ordem alfabetica) mais os nomes das props do React de cada no.
function retrato(raiz) {
  const nos = [raiz, ...raiz.querySelectorAll("*")].map((no) => {
    const atributos = [...no.attributes].map((a) =>
      a.name === "class"
        ? `class=${a.value.split(/\s+/).filter(Boolean).sort().join(" ")}`
        : `${a.name}=${a.value}`,
    );
    const chave = Object.keys(no).find((k) => k.startsWith("__reactProps"));
    const props = chave
      ? Object.keys(no[chave])
          .filter((k) => k !== "children")
          .sort()
      : [];
    const texto = [...no.childNodes]
      .filter((f) => f.nodeType === 3)
      .map((f) => f.textContent);
    return [no.tagName, atributos.sort(), props, texto.join("")];
  });
  return `${nos.length}:${createHash("sha1").update(JSON.stringify(nos)).digest("hex")}`;
}

describe("rede 9T-10 · selo dos cartoes do hub", () => {
  const abrir = (aoEscolher) =>
    render(
      <ConsultaHub
        paciente={{ id: "p1", nome: "Ana" }}
        onSelectModule={aoEscolher}
      />,
    );

  it("selo sem rotulo diz Pendência; com rotulo usa o rotulo", () => {
    abrir(vi.fn());
    const sem = screen.getByLabelText("2 termos pendentes de assinatura");
    const com = screen.getByLabelText("Plano em andamento: 1 de 3 sessões");
    expect(sem.textContent).toBe("Pendência");
    expect(com.textContent).toBe("1 de 3");
    // A classe da moldura do selo fica fora do retrato: a posicao se confere na tela.
    const cartao = (el) => {
      el.parentElement.removeAttribute("class");
      return el.closest("button");
    };
    expect([retrato(cartao(sem)), retrato(cartao(com))]).toEqual([
      "15:3d86f8598bf1f25cc7558f39afa93f56445f42ee",
      "11:80d73cad9c25840a777f85024417235b31e57c20",
    ]);
    expect(retrato(screen.getByText("Anamnese").closest("button"))).toBe(
      "11:7e382a2051c180af7580188054c3c933f47b0510",
    );
  });

  it("clique e teclado no selo", () => {
    const aoEscolher = vi.fn();
    abrir(aoEscolher);
    const selo = screen.getByLabelText("2 termos pendentes de assinatura");
    fireEvent.keyDown(selo, { key: "Enter" });
    fireEvent.keyDown(selo, { key: " " });
    expect(aoEscolher.mock.calls).toEqual([]);
    fireEvent.click(selo);
    expect(aoEscolher.mock.calls).toEqual([["termos"]]);
  });
});

describe("rede 9T-10 · marcacao do modal de disponibilidade", () => {
  beforeEach(() => {
    dados.buscar.mockReset();
  });
  const turnoTarde = [
    { diaSemana: 1, horaInicio: "19:00", horaFim: "20:00", ativo: true },
  ];
  const grade = [
    { diaSemana: 1, horaInicio: "08:00", horaFim: "12:00", ativo: true },
  ];

  it.each([
    [
      "segue a clinica",
      { seguirHorarioClinica: true, turnos: [], gradeClinica: grade },
      "86:3d85c4d261dfa95d2d24986dd7cd5461c4ec6ec1",
    ],
    [
      "horario proprio com desvio",
      { seguirHorarioClinica: false, turnos: turnoTarde, gradeClinica: grade },
      "105:58d7c8e21b2ed4f4b2473f9d942be05ad83a6bb4",
    ],
    [
      "horario proprio sem desvio",
      { seguirHorarioClinica: false, turnos: [], gradeClinica: [] },
      "77:8966b999e35f7b680fe7b51bd03be431cf57b7fe",
    ],
  ])("%s", async (_nome, resposta, esperado) => {
    dados.buscar.mockResolvedValue(resposta);
    render(
      <DisponibilidadeProfissionalModal
        roleUserId="u1"
        nome="Ana"
        onClose={() => {}}
      />,
    );
    await screen.findByRole("button", { name: "Salvar" });
    expect(retrato(screen.getByTestId("disponibilidade-backdrop"))).toBe(
      esperado,
    );
  });

  it("erro de carga", async () => {
    dados.buscar.mockRejectedValue(new Error("x"));
    render(
      <DisponibilidadeProfissionalModal roleUserId="u1" onClose={() => {}} />,
    );
    await screen.findByRole("alert");
    expect(retrato(screen.getByTestId("disponibilidade-backdrop"))).toBe(
      "22:8b54cac4c84502e09390fbc9c3b94e3295e6453e",
    );
  });
});
