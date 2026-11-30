import React from "react";
import { fireEvent, render, screen, cleanup } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PatientsView } from "./PatientsView.jsx";

const capt = { perfil: null, lista: null, criar: null };

vi.mock("./PatientProfileView.jsx", () => ({
  PatientProfileView: (props) => {
    capt.perfil = props;
    return React.createElement("p", null, "perfil");
  },
}));
vi.mock("./PatientsListView.jsx", () => ({
  PatientsListView: (props) => {
    capt.lista = props;
    return React.createElement("p", null, "lista");
  },
  PatientPreviewPanel: () => null,
}));
vi.mock("./PatientCreateView.jsx", () => ({
  PatientCreateView: (props) => {
    capt.criar = props;
    return React.createElement("p", null, "criar");
  },
}));
vi.mock("../../rotas/NaoEncontrado.jsx", () => ({
  default: () => React.createElement("p", null, "nao-encontrado"),
}));

afterEach(() => {
  cleanup();
  capt.perfil = capt.lista = capt.criar = null;
});

const ana = { id: "p1", cpf: "1", nome: "Ana" };
const bia = { id: "p2", cpf: "2", nome: "Bia" };

function base(extra = {}) {
  return {
    patients: [ana, bia],
    patientView: "profile",
    selectedPatientCpf: "1",
    rota: {},
    irPara: vi.fn(),
    pacienteNaoEncontrado: false,
    ...extra,
  };
}

describe("PatientsView: rede de caracterizacao", () => {
  it("lista: renderiza a lista com as props repassadas", () => {
    render(<PatientsView {...base({ patientView: "list", marca: "x" })} />);
    expect(screen.getByText("lista")).toBeTruthy();
    expect(capt.lista.marca).toBe("x");
    expect(capt.perfil).toBeNull();
  });

  it("perfil sem id na rota: acha pelo CPF guardado", () => {
    render(<PatientsView {...base()} />);
    expect(capt.perfil.selectedPatient).toBe(ana);
  });

  it("perfil com id na rota: o id manda sobre o CPF", () => {
    render(<PatientsView {...base({ rota: { pacienteId: "p2" } })} />);
    expect(capt.perfil.selectedPatient).toBe(bia);
  });

  it("perfil: cai em patientListItems se nao estiver em patients", () => {
    const so = { id: "p9", cpf: "9" };
    render(
      <PatientsView
        {...base({
          patients: [],
          patientListItems: [so],
          rota: { pacienteId: "p9" },
        })}
      />,
    );
    expect(capt.perfil.selectedPatient).toBe(so);
  });

  it("perfil: sem paciente e sem id na rota nao monta o perfil", () => {
    render(<PatientsView {...base({ selectedPatientCpf: "zzz" })} />);
    expect(capt.perfil).toBeNull();
  });

  it("perfil: repassa callbacks e navegacao", () => {
    const p = base({
      onAgendarPaciente: vi.fn(),
      onAgendarPlanoItem: vi.fn(),
      onPlanoConcluido: vi.fn(),
      mergePatientById: vi.fn(),
      refreshPatients: vi.fn(),
      setSelectedPatientCpf: vi.fn(),
      roleUserId: 7,
      profileNav: { a: 1 },
      patientListBump: 3,
      navigateProfilePatient: vi.fn(),
    });
    render(<PatientsView {...p} />);
    const f = capt.perfil;
    for (const k of [
      "onAgendarPaciente",
      "onAgendarPlanoItem",
      "onPlanoConcluido",
      "mergePatientById",
      "refreshPatients",
      "setSelectedPatientCpf",
      "irPara",
      "rota",
      "profileNav",
    ]) {
      expect(f[k]).toBe(p[k]);
    }
    expect(f.roleUserId).toBe(7);
    expect(f.patientListBump).toBe(3);
    f.onProfileNavigatePrev();
    f.onProfileNavigateNext();
    expect(p.navigateProfilePatient.mock.calls).toEqual([[-1], [1]]);
    expect(typeof f.voltarParaLista).toBe("function");
  });

  it("perfil: navegacao sem navigateProfilePatient nao quebra", () => {
    render(<PatientsView {...base()} />);
    expect(() => {
      capt.perfil.onProfileNavigatePrev();
      capt.perfil.onProfileNavigateNext();
    }).not.toThrow();
  });

  it("perfil nao encontrado mostra a tela de nao encontrado", () => {
    render(<PatientsView {...base({ pacienteNaoEncontrado: true })} />);
    expect(screen.getByText("nao-encontrado")).toBeTruthy();
    expect(capt.perfil).toBeNull();
  });

  it("id na rota ainda carregando: mostra status Carregando paciente...", () => {
    render(
      <PatientsView
        {...base({
          patients: [],
          rota: { pacienteId: "x" },
          pacienteCarregando: true,
        })}
      />,
    );
    expect(screen.getByRole("status").textContent).toBe(
      "Carregando paciente...",
    );
  });

  it("id na rota sem paciente e carregamento terminado: alerta com Voltar chamando irPara", () => {
    const p = base({
      patients: [],
      rota: { pacienteId: "x" },
      pacienteCarregando: false,
      patientQuickFilter: "todos",
      statusPlanoFilter: "",
      patientListSortBy: "nome",
      patientListPage: 2,
      anamneseDesatualizadaFilter: true,
      semAgendamentoFuturoFilter: false,
      semRetornoFilter: true,
      ehNovoFilter: false,
      ehAniversarianteFilter: true,
    });
    render(<PatientsView {...p} />);
    const alerta = screen.getByRole("alert");
    expect(alerta.querySelector("p").textContent.length).toBe(36);
    fireEvent.click(screen.getByRole("button", { name: "Voltar" }));
    expect(p.irPara).toHaveBeenCalledTimes(1);
    const [destino, opcoes] = p.irPara.mock.calls[0];
    expect(opcoes).toBeUndefined();
    expect(typeof destino).toBe("string");
    expect(destino).toContain("pacientes");
  });

  it("Voltar com filtro rapido: destino comeca em /pacientes", () => {
    const p = base({
      patients: [],
      rota: { pacienteId: "x" },
      pacienteCarregando: false,
      patientQuickFilter: "ativos",
    });
    render(<PatientsView {...p} />);
    fireEvent.click(screen.getByRole("button", { name: "Voltar" }));
    expect(p.irPara.mock.calls[0][0].startsWith("/pacientes")).toBe(true);
  });

  it("criar: lista por baixo e modal de cadastro com as props", () => {
    const p = base({ patientView: "create", onPatientCreated: vi.fn() });
    render(<PatientsView {...p} />);
    expect(screen.getByText("lista")).toBeTruthy();
    expect(screen.getByText("criar")).toBeTruthy();
    expect(capt.criar.variant).toBe("modal");
    expect(capt.criar.rota).toBe(p.rota);
    expect(capt.criar.irPara).toBe(p.irPara);
    expect(capt.criar.onPatientCreated).toBe(p.onPatientCreated);
    expect(typeof capt.criar.voltarParaLista).toBe("function");
  });

  it("outra vista cai na lista", () => {
    render(<PatientsView {...base({ patientView: "qualquer" })} />);
    expect(screen.getByText("lista")).toBeTruthy();
    expect(capt.perfil).toBeNull();
  });
});
