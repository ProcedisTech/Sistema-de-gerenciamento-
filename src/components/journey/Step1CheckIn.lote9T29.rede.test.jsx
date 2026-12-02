import { act, fireEvent, render } from "@testing-library/react";
import { createHash } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { Step1CheckIn } from "./Step1CheckIn.jsx";

// Caixa-preta: DOM canonico e chamadas dos callbacks, so como impressao digital.
vi.mock("../../services/api", () => ({
  pacientesApi: { search: vi.fn(async () => ({ content: [] })) },
}));
vi.mock("../../contexts/useToast.js", () => ({
  useToast: () => ({ error: () => {} }),
}));
vi.mock("../hooks/useFusoClinica.js", () => ({
  useFusoClinica: () => ({ fuso: "America/Sao_Paulo" }),
}));
vi.mock("../patients/ProfissaoSelect", () => ({
  default: () => <i data-profissao />,
}));
vi.mock("../patients/EstadoCivilSelect", () => ({
  EstadoCivilSelect: () => <i data-civil />,
}));

const digital = (v) =>
  createHash("sha1").update(String(v)).digest("hex").slice(0, 10);

function canon(no) {
  if (no.nodeType === 3) return JSON.stringify(no.textContent);
  const attrs = [...no.attributes]
    .map((a) => `${a.name}=${JSON.stringify(a.value)}`)
    .sort();
  const vivo = "value" in no ? `|v=${no.value}|ro=${no.readOnly}` : "";
  return `<${no.tagName} ${attrs.join(" ")}${vivo}>${[...no.childNodes].map(canon).join("")}</>`;
}

const pacientes = [
  {
    id: "p1",
    nome: "Ana Costa",
    cpf: "529.982.247-25",
    telefone: "11999990000",
  },
  { nome: "Bruno Dias", cpf: "111.444.777-35" },
  { nome: "Sem Cpf" },
];

function montar(extra = {}) {
  const nomes = [
    "setActiveTab",
    "setSearchQuery",
    "setSelectedPatientCpf",
    "setNome",
    "setDataNascimento",
    "setIdade",
    "setSexo",
    "setEstadoCivilId",
    "setProfissaoId",
    "setEndereco",
    "setCpf",
    "setRg",
    "setTelefone",
    "setEmail",
    "setStep1Errors",
    "selectPatient",
  ];
  const props = {
    activeTab: "existente",
    searchQuery: "",
    selectedPatientCpf: "",
    patients: pacientes,
    nome: "",
    dataNascimento: "",
    idade: "",
    sexo: "",
    estadoCivilId: "",
    profissaoId: null,
    endereco: "",
    cpf: "",
    rg: "",
    telefone: "",
    email: "",
    step1Errors: {},
    ...Object.fromEntries(nomes.map((n) => [n, vi.fn()])),
    ...extra,
  };
  const tela = render(<Step1CheckIn {...props} />);
  const chamadas = () =>
    JSON.stringify(
      nomes.flatMap((n) =>
        props[n].mock.calls.map((args) => [
          n,
          args.map((a) =>
            typeof a === "function" ? { fn: a({ x: true }) } : a,
          ),
        ]),
      ),
    );
  return {
    props,
    tela,
    chamadas,
    dom: () => digital(canon(tela.container.firstChild)),
  };
}

const mudar = (el, value) => fireEvent.change(el, { target: { value } });

describe("rede 9T-29 - check-in", () => {
  it("caminho existente", () => {
    const a = montar({ selectedPatientCpf: "529.982.247-25" });
    const domCheio = a.dom();
    const [busca] = a.tela.container.querySelectorAll("input");
    mudar(busca, "Ana 1");
    const cartoes = a.tela.container.querySelectorAll('[role="button"]');
    fireEvent.click(cartoes[1]);
    fireEvent.keyDown(cartoes[0], { key: "Enter" });
    fireEvent.keyDown(cartoes[2], { key: "a" });
    expect(cartoes.length).toBe(3);
    expect(a.props.selectPatient.mock.calls[0][0]).toBe(pacientes[1]);
    const chamadas = digital(a.chamadas());
    a.tela.unmount();
    const b = montar({ searchQuery: "z", patients: [] });
    const domVazio = b.dom();
    b.tela.unmount();
    const c = montar({ searchQuery: "Ana" });
    expect({ domCheio, chamadas, domVazio, domBusca: c.dom() }).toEqual({
      domCheio: "101c90020f",
      chamadas: "0942ddc2c0",
      domVazio: "15c1be88bb",
      domBusca: "0d0184c0f9",
    });
  });

  it("ficha nova preenchida, com e sem erros, e o que cada campo envia", async () => {
    const valores = {
      activeTab: "novo",
      nome: "Ana",
      idade: 30,
      sexo: "F",
      cpf: "529.982",
      rg: "12.345",
      email: "a@b.co",
      endereco: "Rua 1",
    };
    const limpa = montar(valores);
    const domLimpo = limpa.dom();
    const q = (s) => limpa.tela.container.querySelector(s);
    const porDica = (p) => q(`[placeholder="${p}"]`);
    await act(async () => {
      mudar(porDica("Nome completo do paciente"), `Jo4o ${"a".repeat(400)}`);
      mudar(porDica("DD/MM/AAAA"), "01022000");
      mudar(porDica("Calculada automaticamente"), "9");
      mudar(
        porDica("Calculada automaticamente")
          .closest(".grid")
          .querySelector("select"),
        "M",
      );
      mudar(porDica("000.000.000-00"), "52998224725");
      fireEvent.blur(porDica("000.000.000-00"));
      mudar(
        q(
          'input[maxlength][class*="eff6ff"]:not([placeholder="000.000.000-00"])',
        ),
        "123456789",
      );
      mudar(q('input[type="tel"]'), "11999");
      fireEvent.blur(q('input[type="tel"]'));
      mudar(porDica("email@exemplo.com"), " a b@c.co ");
      mudar(porDica("Rua, número, bairro, cidade - UF"), "Rua 2");
    });
    const depois = limpa.dom();
    const chamadas = digital(limpa.chamadas());
    limpa.tela.unmount();
    const erros = Object.fromEntries(
      [
        "nome",
        "dataNascimento",
        "sexo",
        "estadoCivil",
        "profissao",
        "cpf",
        "telefone",
        "email",
      ].map((k) => [k, true]),
    );
    const ruim = montar({ ...valores, step1Errors: erros });
    expect({ domLimpo, depois, chamadas, domErros: ruim.dom() }).toEqual({
      domLimpo: "af1e7770b4",
      depois: "2edbf6a8b7",
      chamadas: "f1968e2b68",
      domErros: "8403ab55eb",
    });
  });
});
