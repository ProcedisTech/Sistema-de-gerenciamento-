import React from "react";
import { createHash } from "node:crypto";
import process from "node:process";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { ProfileHero } from "./ProfileHero.jsx";

vi.mock("../../hooks/usePatientProfilePhotoSrc.js", () => ({
  usePatientProfilePhotoSrc: () => ({ src: null, loading: false }),
}));

vi.mock("../hooks/useFusoClinica", () => ({
  useFusoClinica: () => ({
    fuso: "America/Sao_Paulo",
    pronto: true,
    recarregarFuso: () => {},
  }),
}));

const CB = [
  "onProfilePhotoClick",
  "onStartAttendance",
  "onAgendar",
  "onCadastro",
  "onInativar",
  "onAddAddress",
  "onAddResponsavel",
  "onGerarPdf",
  "onNavigatePrev",
  "onNavigateNext",
];
const CALLBACKS = () => Object.fromEntries(CB.map((n) => [n, vi.fn()]));

const PACIENTE = {
  id: "p1",
  nome: "Ana Lima",
  cpf: "12345678901",
  idade: 34,
  dataNascimento: "1990-05-17",
  telefone: "(11) 91234-5678",
  email: "ana@exemplo.com",
  cidade: "Santos",
  uf: "SP",
  createdAt: "2024-03-10T15:30:00Z",
  cep: "11000000",
};

const NAV = {
  globalIndex: 3,
  totalElements: 10,
  hasPrev: true,
  hasNext: false,
};

function props(extra, paciente) {
  return {
    patient: { ...PACIENTE, ...paciente },
    getPatientInitials: () => "AL",
    isPerfilAtivo: true,
    canEditPacientes: true,
    canStartAnamnese: true,
    showInativarPaciente: true,
    profilePhotoInputRef: { current: { click: vi.fn() } },
    profilePhotoBusy: false,
    gerarPdfBusy: false,
    ...CALLBACKS(),
    ...extra,
  };
}

function desenhar(p) {
  return render(
    <React.StrictMode>
      <ProfileHero {...p} />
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

const CENARIOS = {
  base: () => props(),
  inativo: () => props({ isPerfilAtivo: false }),
  semEdicao: () => props({ canEditPacientes: false }),
  semAnamnese: () => props({ canStartAnamnese: false }),
  semAnamneseInativo: () =>
    props({ canStartAnamnese: false, isPerfilAtivo: false }),
  semInativar: () => props({ showInativarPaciente: false }),
  comNavegacao: () => props({ profileNav: NAV }),
  navegacaoNoInicio: () =>
    props({ profileNav: { ...NAV, hasPrev: false, hasNext: true } }),
  pdfOcupado: () => props({ gerarPdfBusy: true }),
  fotoOcupada: () => props({ profilePhotoBusy: true }),
  semGerarPdf: () => props({ onGerarPdf: undefined }),
  semId: () => props({}, { id: undefined }),
  semDados: () =>
    props(
      {},
      {
        nome: "",
        cpf: "",
        idade: null,
        telefone: "",
        email: "",
        cidade: "",
        uf: "",
        cep: "",
        dataNascimento: null,
        createdAt: null,
      },
    ),
  semDadosSemEdicao: () =>
    props(
      { canEditPacientes: false },
      { telefone: "", email: "", cep: "", cidade: "", uf: "" },
    ),
  enderecoPorRua: () => props({}, { cep: "", enderecoRua: "Rua A" }),
  enderecoLivre: () => props({}, { cep: "", endereco: "Rua B, 10" }),
  telefoneComEspacos: () => props({}, { telefone: " 11 9 1234 5678 " }),
  semCallbacks: () => ({
    ...props(),
    ...Object.fromEntries(CB.map((n) => [n, undefined])),
  }),
};

const ESPERADO = {
  base: "029a3c3d70f6",
  inativo: "875b7689b1b0",
  semEdicao: "c92f30b0395c",
  semAnamnese: "d0719ebecc13",
  semAnamneseInativo: "25b4d8f701b6",
  semInativar: "df081a1c1d1b",
  comNavegacao: "fecc5cc04b40",
  navegacaoNoInicio: "ccab0cccacef",
  pdfOcupado: "a8074df44ab6",
  fotoOcupada: "fd49e68b0d56",
  semGerarPdf: "029a3c3d70f6",
  semId: "c1cda165a69f",
  semDados: "cd4fd3630189",
  semDadosSemEdicao: "b978b31db4c9",
  enderecoPorRua: "029a3c3d70f6",
  enderecoLivre: "029a3c3d70f6",
  telefoneComEspacos: "dffb8ec4cbd9",
  // Sem onStartAttendance o "Iniciar atendimento" some (painel do perfil na consulta): igual a semAnamnese.
  semCallbacks: "d0719ebecc13",
  botoes:
    '{"base":["Inativar paciente","Inativar paciente","Trocar foto do paciente","Responsável","Iniciar atendimento","Agendar","Cadastro","Gerar PDF"],"semEdicao":["Inativar paciente","Inativar paciente","Iniciar atendimento","Agendar","Gerar PDF"],"semAnamnese":["Inativar paciente","Inativar paciente","Trocar foto do paciente","Responsável","Agendar","Cadastro","Gerar PDF"],"pdfOcupado":["Inativar paciente","Inativar paciente","Trocar foto do paciente","Responsável","Iniciar atendimento","Agendar","Cadastro","Gerando..."],"semGerarPdf":["Inativar paciente","Inativar paciente","Trocar foto do paciente","Responsável","Iniciar atendimento","Agendar","Cadastro","Gerar PDF"]}',
  cliques:
    '["Inativar paciente:onInativar(outro)x1","Inativar paciente:onInativar(outro)x1","Paciente anterior:onNavigatePrev(outro)x1","Próximo paciente:onNavigateNext(outro)x1","Trocar foto do paciente:","Paciente anterior:onNavigatePrev(outro)x1","Próximo paciente:onNavigateNext(outro)x1","Responsável:onAddResponsavel(outro)x1","Iniciar atendimento:onStartAttendance(patient)x1","Agendar:onAgendar(outro)x1","Cadastro:onCadastro(outro)x1","Gerar PDF:onGerarPdf(outro)x1"]',
};

describe("rede2 - ProfileHero: DOM por cenario", () => {
  Object.entries(CENARIOS).forEach(([nome, montar]) => {
    it(nome, () => {
      const { container } = desenhar(montar());
      const d = digital(container);
      if (process.env.RECORD) console.log(`REC ${nome} ${d}`);
      else expect(d).toBe(ESPERADO[nome]);
    });
  });
});

describe("rede2 - ProfileHero: callbacks e botoes", () => {
  function clicarTodos(p) {
    const { container } = desenhar(p);
    const nomes = botoes(container);
    return [...container.querySelectorAll("button")].map((b, i) => {
      CB.forEach((n) => p[n]?.mockClear?.());
      fireEvent.click(b);
      const chamados = CB.filter((n) => p[n]?.mock?.calls.length > 0).map(
        (n) => {
          const [arg] = p[n].mock.calls[0];
          const tipo =
            arg === p.patient ? "patient" : arg === undefined ? "" : "outro";
          return `${n}(${tipo})x${p[n].mock.calls.length}`;
        },
      );
      return `${nomes[i]}:${chamados.join(",")}`;
    });
  }

  it("cada botao chama seu callback", () => {
    const r = clicarTodos(props({ profileNav: { ...NAV, hasNext: true } }));
    if (process.env.RECORD) console.log(`REC cliques ${JSON.stringify(r)}`);
    else expect(JSON.stringify(r)).toBe(ESPERADO.cliques);
  });

  it("inativo: iniciar nao dispara nem com clique forcado", () => {
    const p = props({ isPerfilAtivo: false });
    desenhar(p);
    fireEvent.click(screen.getByText("Iniciar atendimento"));
    expect(p.onStartAttendance).not.toHaveBeenCalled();
  });

  it("trocar foto abre o seletor do input", () => {
    const clique = vi
      .spyOn(HTMLInputElement.prototype, "click")
      .mockImplementation(() => {});
    desenhar(props());
    fireEvent.click(screen.getByLabelText("Trocar foto do paciente"));
    expect(clique).toHaveBeenCalledTimes(1);
    clique.mockRestore();
  });

  it("sem callbacks nenhum clique estoura", () => {
    const { container } = desenhar(CENARIOS.semCallbacks());
    expect(() =>
      container.querySelectorAll("button").forEach((b) => fireEvent.click(b)),
    ).not.toThrow();
  });

  it("botoes por papel", () => {
    const lista = (nome) => {
      const { container, unmount } = desenhar(CENARIOS[nome]());
      const r = botoes(container);
      unmount();
      return r;
    };
    const r = {
      base: lista("base"),
      semEdicao: lista("semEdicao"),
      semAnamnese: lista("semAnamnese"),
      pdfOcupado: lista("pdfOcupado"),
      semGerarPdf: lista("semGerarPdf"),
    };
    if (process.env.RECORD) console.log(`REC botoes ${JSON.stringify(r)}`);
    else expect(JSON.stringify(r)).toBe(ESPERADO.botoes);
  });

  it("texto curto: nome, status, idade, contatos e navegacao", () => {
    const { container } = desenhar(CENARIOS.comNavegacao());
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      "Ana Lima",
    );
    expect(screen.getByRole("status").textContent).toBe("Ativo");
    expect(container.textContent).toContain("34 anos");
    expect(container.textContent).toContain("3 de 10");
    expect(container.textContent).toContain("#123.456.789-01");
    expect(screen.getAllByLabelText("Navegar entre pacientes")).toHaveLength(2);
    expect(screen.getAllByLabelText("Paciente anterior")[0].disabled).toBe(
      false,
    );
    expect(screen.getAllByLabelText("Próximo paciente")[0].disabled).toBe(true);
    expect(screen.getByText("Ligar").closest("a").getAttribute("href")).toBe(
      "tel:(11)91234-5678",
    );
    expect(screen.getByText("ana@exemplo.com").closest("a").href).toBe(
      "mailto:ana@exemplo.com",
    );
  });

  it("inativo mostra Inativo e sem selo de status", () => {
    desenhar(CENARIOS.inativo());
    expect(screen.getByText("Inativo")).toBeTruthy();
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("sem dados mostra travessao no nome e na idade", () => {
    const { container } = desenhar(CENARIOS.semDados());
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("—");
    expect(container.textContent).toContain("—");
    expect(screen.getByText("Adicionar endereço")).toBeTruthy();
  });

  it("endereco por rua ou livre tira o atalho de adicionar", () => {
    desenhar(CENARIOS.enderecoPorRua());
    expect(screen.queryByText("Adicionar endereço")).toBeNull();
  });
});
