// Props mínimas da ListaEquipe para os testes de estilo (as classes Tailwind do elemento renderizado).
// A BarraPerfis é trocada por um invólucro simples em cada teste (vi.mock), então `barra` fica vazio.
import { vi } from "vitest";

export const pessoaComPerfil = {
  id: "u1",
  nomeCompleto: "Bruno Silva com um nome bem comprido para cortar",
  roleName: "DENTISTA",
  ativo: true,
  apareceNaAgenda: true,
  perfilAcessoId: "p1",
};

export const perfilClinico = { id: "p1", nome: "Profissional Clínico" };

export function propsListaEquipe(sobrescrever = {}) {
  const fn = () => vi.fn();
  return {
    usuarios: [pessoaComPerfil],
    filteredUsers: [pessoaComPerfil],
    stats: { ativos: 1, atendem: 1, hoje: 0, mes: 0 },
    agenda: [],
    agendaError: "",
    previewError: "",
    onTentarNovamenteDados: fn(),
    hojeIso: "2026-10-04",
    monthName: "outubro",
    entrada: () => "",
    perfisAcesso: [perfilClinico],
    permissoes: [],
    permissionsByProfile: {},
    profileIds: () => [],
    count: () => 0,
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
    ...sobrescrever,
  };
}
