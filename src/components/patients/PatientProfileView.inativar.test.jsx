import React from "react";
import { render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider, useNavigate } from "react-router";
import { flushSync } from "react-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import "@testing-library/jest-dom";

// usePapel é o real: a capacidade vem de PACIENTE_INATIVAR em permissoes.
const org = vi.hoisted(() => ({ atual: {} }));
vi.mock("../../contexts/OrgContext", () => ({ useOrg: () => org.atual }));
vi.mock("../../hooks/useAlertasClinicos", () => ({
  useAlertasClinicos: () => ({
    alertasPerfil: [],
    alertasAnamnese: [],
    resumo: null,
    isLoading: false,
  }),
}));
vi.mock("../../hooks/useAlertasClinicos.js", () => ({
  useAlertasClinicos: () => ({
    alertasPerfil: [],
    alertasAnamnese: [],
    resumo: null,
    isLoading: false,
  }),
}));
vi.mock("../../contexts/useToast.js", () => ({
  useToast: () => ({
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
    warning: vi.fn(),
  }),
}));
vi.mock("../hooks/useAgoraDaClinica.js", () => ({
  useAgoraDaClinica: () => ({
    fuso: "America/Sao_Paulo",
    hojeIso: "2026-11-07",
    agoraMs: 0,
  }),
}));
vi.mock("../../hooks/usePatientProfilePhotoSrc.js", () => ({
  usePatientProfilePhotoSrc: () => ({ src: null, loading: false }),
}));
vi.mock("../../services/api", async (importOriginal) => {
  const real = await importOriginal();
  return {
    ...real,
    notasApi: { ...real.notasApi, list: vi.fn().mockResolvedValue([]) },
  };
});

import { PatientProfileView } from "./PatientProfileView.jsx";
import { useRotaAtual } from "../../rotas/useRotaAtual.js";
import { caminhos } from "../../rotas/caminhos.js";

let paciente;

function Perfil() {
  const rota = useRotaAtual();
  const navigate = useNavigate();
  return (
    <PatientProfileView
      selectedPatient={paciente}
      patientDetailTab={rota.patientDetailTab ?? "planos"}
      rota={rota}
      irPara={navigate}
      voltarParaLista={() => navigate(caminhos.pacientes())}
      getPatientInitials={() => "AS"}
      roleUserId="11111111-1111-1111-1111-111111111111"
    />
  );
}

function abrirPerfil({ permissoes, papel = "CUSTOM_ROLE", status }) {
  org.atual = { orgId: "org-1", papel, permissoes };
  paciente = {
    id: "p1",
    nome: "Ana Souza",
    cpf: "",
    ...(status ? { status } : {}),
  };
  const roteador = createMemoryRouter(
    [{ path: "/pacientes/:pacienteId/*", element: <Perfil /> }],
    {
      initialEntries: ["/pacientes/p1"],
    },
  );
  render(<RouterProvider router={roteador} flushSync={flushSync} />);
}

describe("botão Inativar do perfil do paciente", () => {
  beforeEach(() => {
    org.atual = {};
  });

  it("aparece com perfil ativo e a função PACIENTE_INATIVAR", async () => {
    abrirPerfil({ permissoes: ["PACIENTE_VER", "PACIENTE_INATIVAR"] });
    expect(
      (await screen.findAllByRole("button", { name: "Inativar paciente" }))
        .length,
    ).toBeGreaterThan(0);
  });

  it("não aparece sem PACIENTE_INATIVAR (nem para papel que antes via o botão)", async () => {
    abrirPerfil({
      papel: "SECRETARIA",
      permissoes: ["PACIENTE_VER", "PACIENTE_EDITAR"],
    });
    await screen.findAllByText("Ana Souza");
    expect(
      screen.queryAllByRole("button", { name: "Inativar paciente" }),
    ).toHaveLength(0);
  });

  it("não aparece com paciente inativo, mesmo com PACIENTE_INATIVAR", async () => {
    abrirPerfil({
      permissoes: ["PACIENTE_VER", "PACIENTE_INATIVAR"],
      status: "inativo",
    });
    await screen.findAllByText("Ana Souza");
    expect(
      screen.queryAllByRole("button", { name: "Inativar paciente" }),
    ).toHaveLength(0);
  });
});
