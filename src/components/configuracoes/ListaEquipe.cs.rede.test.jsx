/* global process */
// Rede da ListaEquipe (caixa-preta): o DOM renderizado (atributos e classes ordenados) vira impressão digital
// e os gestos chamam os callbacks certos. Só o que se vê por fora: nada aqui depende da ordem de props ou de classes.
import React from "react";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("./BarraPerfis", () => ({
  BarraPerfis: ({ children }) => (
    <section data-testid="barra-mock">{children}</section>
  ),
}));

import { ListaEquipe } from "./ListaEquipe";

afterEach(cleanup);

const HOJE = "2026-10-05";
const perfis = [
  { id: "p1", nome: "Profissional Clínico", codigo: "CLI" },
  { id: "p2", nome: "Dono da clínica", codigo: "DONO" },
];
const pessoas = [
  {
    id: "u1",
    nomeCompleto: "Ana Souza",
    email: "ana@x.com",
    telefone: "11999990000",
    perfilAcessoId: "p1",
    apareceNaAgenda: true,
    ativo: true,
  },
  {
    id: "u2",
    nomeCompleto: "Bia Dono",
    email: "bia@x.com",
    perfilAcessoId: "p2",
    perfilAcessoCodigo: "DONO",
    apareceNaAgenda: false,
    ativo: true,
  },
  {
    id: "u3",
    nomeCompleto: "Caio Sem",
    email: "caio@x.com",
    telefone: "5511988887777",
    apareceNaAgenda: true,
    ativo: true,
  },
  {
    id: "u4",
    nomeCompleto: "Duda Off",
    email: "duda@x.com",
    perfilAcessoId: "p1",
    apareceNaAgenda: false,
    ativo: false,
  },
];
const agenda = [
  {
    profissionalRoleUserId: "u1",
    dataAgendamento: HOJE,
    horaInicio: "09:30:00",
  },
  {
    profissionalRoleUserId: "u1",
    dataAgendamento: "2026-10-02",
    horaInicio: "10:00:00",
    status: "REALIZADO",
  },
];

const props = (sobre = {}) => {
  const fn = () => vi.fn();
  return {
    usuarios: pessoas,
    filteredUsers: pessoas,
    stats: { ativos: 3, atendem: 2, hoje: 1, mes: 1 },
    agenda,
    agendaError: "",
    previewError: "",
    onTentarNovamenteDados: fn(),
    hojeIso: HOJE,
    monthName: "outubro",
    entrada: (c) => `ent-${c}`,
    perfisAcesso: perfis,
    permissoes: [],
    permissionsByProfile: {},
    profileIds: () => [],
    count: () => 2,
    canCreateUsers: true,
    canManageUsers: true,
    canSeeAgendaMulti: true,
    onConvidar: fn(),
    abrirFicha: fn(),
    setAtribuirPessoa: fn(),
    searchName: "",
    setSearchName: fn(),
    sortOption: "hier",
    setSortOption: fn(),
    statusFilter: "",
    setStatusFilter: fn(),
    selectedStatusFilters: [],
    setSelectedStatusFilters: fn(),
    effectiveStatusFilters: [],
    setAgendaAvailabilityFilter: fn(),
    setSelectedAgendaFilters: fn(),
    effectiveAgendaFilters: [],
    agendaAvailabilityFilter: "all",
    selectedAtendimentoFilters: [],
    setSelectedAtendimentoFilters: fn(),
    setSelectedProfileIds: fn(),
    setFilterLevel: fn(),
    effectiveProfileIds: [],
    removerPerfil: fn(),
    isFilterPopoverOpen: false,
    setIsFilterPopoverOpen: fn(),
    isSortMenuOpen: false,
    setIsSortMenuOpen: fn(),
    filterBtnRef: { current: null },
    sortWrapperRef: { current: null },
    activeFiltersCount: 0,
    clearAllFilters: fn(),
    barra: {},
    ...sobre,
  };
};

// Serializa o DOM com atributos e classes em ordem alfabética (a ordem escrita no JSX não conta).
const serializar = (no) => {
  if (no.nodeType === 3) return JSON.stringify(no.textContent);
  if (no.nodeType !== 1) return "";
  const attrs = [...no.attributes]
    .map(
      (a) =>
        `${a.name}=${a.name === "class" ? a.value.split(/\s+/).filter(Boolean).sort().join(" ") : a.value}`,
    )
    .sort()
    .join(" ");
  return `<${no.tagName.toLowerCase()} ${attrs}>${[...no.childNodes].map(serializar).join("")}</>`;
};
const digital = (el) => {
  const s = serializar(el);
  return `${s.length}:${crypto.createHash("sha1").update(s).digest("hex").slice(0, 12)}`;
};

const todos = {
  effectiveStatusFilters: ["ativos", "inativos"],
  selectedStatusFilters: ["semperfil"],
  effectiveAgendaFilters: ["yes", "no"],
  selectedAtendimentoFilters: ["hoje", "mes"],
  effectiveProfileIds: ["p1"],
  searchName: "ana",
  activeFiltersCount: 7,
};
const cenarios = {
  base: () => props(),
  aberta: () =>
    props({
      isFilterPopoverOpen: true,
      effectiveStatusFilters: ["ativos"],
      activeFiltersCount: 1,
    }),
  pilulas: () => props(todos),
  ordem: () => props({ isSortMenuOpen: true, sortOption: "atendimentos" }),
  ordemAz: () => props({ sortOption: "az" }),
  erro: () => props({ agendaError: "falhou a agenda" }),
  vazia: () => props({ filteredUsers: [], usuarios: [] }),
  solo: () => props({ usuarios: [pessoas[0]], filteredUsers: [pessoas[0]] }),
  semAgenda: () => props({ agenda: null, canSeeAgendaMulti: false }),
  semConvidar: () => props({ canCreateUsers: false, canManageUsers: false }),
};
const ARQ = path.resolve(
  process.cwd(),
  "src/components/configuracoes/ListaEquipe.cs.rede.digitais.json",
);
const ESPERADO = JSON.parse(fs.readFileSync(ARQ, "utf8"));

describe("ListaEquipe (rede): DOM por cenário", () => {
  const colhidos = {};
  for (const [nome, monta] of Object.entries(cenarios)) {
    it(`cenário ${nome}`, () => {
      const { container } = render(<ListaEquipe {...monta()} />);
      colhidos[nome] = digital(container);
      if (process.env.GERAR_DIGITAIS)
        fs.writeFileSync(
          ARQ,
          JSON.stringify({ ...ESPERADO, ...colhidos }, null, 2),
        );
      else expect(colhidos[nome]).toBe(ESPERADO[nome]);
    });
  }
});

describe("ListaEquipe (rede): gestos", () => {
  it("busca, convidar, filtros e ordenação chamam os callbacks", () => {
    const p = props();
    render(<ListaEquipe {...p} />);
    fireEvent.change(screen.getByLabelText("Buscar pessoa"), {
      target: { value: "bia" },
    });
    expect(p.setSearchName).toHaveBeenCalledWith("bia");
    fireEvent.click(screen.getByText("Convidar pessoa"));
    expect(p.onConvidar).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByText("Filtros"));
    expect(p.setIsFilterPopoverOpen).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByLabelText("Opções de ordenação"));
    expect(p.setIsSortMenuOpen).toHaveBeenCalledTimes(1);
  });
  it("sem permissão de criar, o botão Convidar some", () => {
    render(<ListaEquipe {...props({ canCreateUsers: false })} />);
    expect(screen.queryByText("Convidar pessoa")).toBeNull();
  });
  it("cartões de filtro rápido e cabeçalho de colunas", () => {
    const p = props();
    render(<ListaEquipe {...p} />);
    const k = within(screen.getByTestId("kpis")).getAllByTestId("kpi");
    expect(k).toHaveLength(5);
    fireEvent.click(k[0]);
    fireEvent.click(k[4]);
    expect(p.setSelectedStatusFilters).toHaveBeenCalledTimes(2);
    fireEvent.click(k[2]);
    expect(p.setSelectedAtendimentoFilters).toHaveBeenCalledTimes(1);
    const cols = screen.getAllByTestId("ordenar-coluna");
    fireEvent.click(cols[0]);
    expect(p.setSortOption).toHaveBeenCalledWith("az");
    fireEvent.click(cols[2]);
    expect(p.setSortOption).toHaveBeenCalledWith("atendimentos");
  });
  it("linhas: abrir por Enter, Ver, atribuir perfil e WhatsApp", () => {
    const p = props();
    render(<ListaEquipe {...p} />);
    const linhas = [
      ...screen.getAllByTestId("linha-pessoa"),
      ...screen.getAllByTestId("linha-sem-perfil"),
    ];
    expect(linhas).toHaveLength(4);
    fireEvent.keyDown(linhas[0], { key: "Enter" });
    expect(p.abrirFicha).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByLabelText("Ver Ana Souza"));
    expect(p.abrirFicha).toHaveBeenCalledTimes(2);
    fireEvent.click(screen.getAllByText("Atribuir perfil")[0]);
    expect(p.setAtribuirPessoa).toHaveBeenCalledTimes(1);
    expect(p.abrirFicha).toHaveBeenCalledTimes(2);
    expect(
      screen
        .getByLabelText("Conversar com Ana Souza no WhatsApp")
        .getAttribute("href"),
    ).toBe("https://wa.me/5511999990000");
    expect(
      screen
        .getByLabelText("Conversar com Caio Sem no WhatsApp")
        .getAttribute("href"),
    ).toBe("https://wa.me/5511988887777");
  });
  it("pílulas: cada uma remove o seu filtro", () => {
    const p = props(todos);
    render(<ListaEquipe {...p} />);
    const area = screen.getByLabelText("Filtros ativos");
    fireEvent.click(within(area).getByLabelText("Remover filtro de busca"));
    expect(p.setSearchName).toHaveBeenCalledWith("");
    fireEvent.click(
      within(area).getByLabelText(
        "Remover filtro de perfil Profissional Clínico",
      ),
    );
    expect(p.removerPerfil).toHaveBeenCalledWith("p1");
    fireEvent.click(within(area).getByLabelText("Remover filtro de ativos"));
    fireEvent.click(
      within(area).getByLabelText("Remover filtro de sem perfil"),
    );
    fireEvent.click(within(area).getByLabelText("Remover filtro de atendem"));
    fireEvent.click(within(area).getByLabelText("Remover filtro de hoje"));
    fireEvent.click(
      within(area).getByLabelText("Remover filtro de atendimentos em outubro"),
    );
    expect(p.setSelectedStatusFilters).toHaveBeenCalledTimes(2);
    expect(p.setSelectedAgendaFilters).toHaveBeenCalledTimes(1);
    expect(p.setSelectedAtendimentoFilters).toHaveBeenCalledTimes(2);
  });
  it("menu de ordenação e tentar novamente", () => {
    const p = props({ isSortMenuOpen: true, agendaError: "x" });
    render(<ListaEquipe {...p} />);
    fireEvent.click(screen.getByText("Tentar novamente"));
    expect(p.onTentarNovamenteDados).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByText("Perfil de acesso (A–Z)"));
    expect(p.setSortOption).toHaveBeenCalledWith("perfil");
  });
});
