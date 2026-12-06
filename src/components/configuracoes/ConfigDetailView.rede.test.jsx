import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ConfigDetailView } from "./ConfigDetailView";

const capturas = vi.hoisted(() => ({
  perfil: null,
  fichas: null,
  clinica: null,
  horarios: null,
  inativados: null,
}));

vi.mock("../anamnese", () => ({
  AnamneseFichasHome: (props) => {
    capturas.fichas = props;
    return <div>painel-fichas</div>;
  },
  AnamneseConfigPublicaPanel: () => <div>painel-anamnese-publica</div>,
}));
vi.mock("../termos/TermosManager", () => ({
  TermosManager: () => <div>painel-termos</div>,
}));
vi.mock("./MetodosAssinaturaPanel", () => ({
  MetodosAssinaturaPanel: () => <div>painel-metodos</div>,
}));
vi.mock("./BancoProcedimentosPanel", () => ({
  BancoProcedimentosPanel: () => <div>painel-procedimentos</div>,
}));
vi.mock("./FeriadosPanel", () => ({
  FeriadosPanel: () => <div>painel-feriados</div>,
}));
vi.mock("./TemplatesMensagemPanel", () => ({
  TemplatesMensagemPanel: () => <div>painel-templates</div>,
}));
vi.mock("./DadosClinicaPanel", () => ({
  DadosClinicaPanel: (props) => {
    capturas.clinica = props;
    return <div>painel-clinica</div>;
  },
}));
vi.mock("./HorarioClinicaPanel", () => ({
  HorarioClinicaPanel: (props) => {
    capturas.horarios = props;
    return <div>painel-horarios</div>;
  },
}));
vi.mock("./PacientesInativadosPanel", () => ({
  PacientesInativadosPanel: (props) => {
    capturas.inativados = props;
    return <div>painel-inativados</div>;
  },
}));
vi.mock("./MeuPerfilConfigPanel", () => ({
  MeuPerfilConfigPanel: (props) => {
    capturas.perfil = props;
    return <div>painel-perfil</div>;
  },
}));

const TRILHA = "Navegação de configurações";

function abrir(props) {
  return render(
    <ConfigDetailView irParaSecao={vi.fn()} onBackToHub={vi.fn()} {...props} />,
  );
}

beforeEach(() => {
  Object.keys(capturas).forEach((k) => {
    capturas[k] = null;
  });
});

describe("rede - ConfigDetailView", () => {
  it("abre os paineis que a casca basica nao cobre", () => {
    const casos = [
      ["termos", "clinica-group", { canSeeTermos: true }, "painel-termos"],
      ["fichas", "anamnese", { canSeeAnamnese: true }, "painel-fichas"],
      [
        "anamnese-publica",
        "anamnese",
        { canSeeAnamnese: true },
        "painel-anamnese-publica",
      ],
      [
        "agenda-feriados",
        "agenda",
        { canSeeAgendaConfig: true },
        "painel-feriados",
      ],
      [
        "agenda-templates",
        "agenda",
        { canSeeAgendaConfig: true },
        "painel-templates",
      ],
    ];
    casos.forEach(([configSection, categoryKey, flags, texto]) => {
      const v = abrir({ configSection, categoryKey, ...flags });
      expect(screen.getByText(texto)).toBeTruthy();
      v.unmount();
    });
  });

  it("trilha mostra a categoria e leva de volta ao hub", () => {
    const onBackToHub = vi.fn();
    abrir({
      categoryKey: "agenda",
      configSection: "agenda-feriados",
      canSeeAgendaConfig: true,
      onBackToHub,
    });
    const trilha = screen.getByRole("navigation", { name: TRILHA });
    expect(trilha.textContent).toContain("Agenda");
    fireEvent.click(screen.getByRole("button", { name: /Configurações/ }));
    expect(onBackToHub).toHaveBeenCalledTimes(1);
  });

  it("barra lateral lista so os itens permitidos e marca o ativo", () => {
    abrir({
      categoryKey: "termos-assinatura",
      configSection: "termos",
      canSeeTermos: true,
      canSeeProcedimentos: false,
    });
    const termos = screen.getByRole("button", {
      name: /Termos de Consentimento/,
    });
    expect(termos.className).toContain("ring-1");
    expect(
      screen.getByRole("button", { name: /Métodos de Assinatura/ }),
    ).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Procedimentos/ })).toBeNull();
  });

  it("clicar em outra secao chama irParaSecao; na atual nao chama", () => {
    const irParaSecao = vi.fn();
    abrir({
      categoryKey: "termos-assinatura",
      configSection: "termos",
      canSeeTermos: true,
      canSeeProcedimentos: true,
      irParaSecao,
    });
    fireEvent.click(
      screen.getByRole("button", { name: /Termos de Consentimento/ }),
    );
    expect(irParaSecao).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: /Procedimentos/ }));
    expect(irParaSecao).toHaveBeenCalledWith("procedimentos");
  });

  it("clicar em Fichas na propria secao ainda passa por irParaSecao", () => {
    const irParaSecao = vi.fn();
    abrir({
      categoryKey: "anamnese",
      configSection: "fichas",
      canSeeAnamnese: true,
      irParaSecao,
    });
    fireEvent.click(screen.getByRole("button", { name: /Fichas/ }));
    expect(irParaSecao).toHaveBeenCalledWith("fichas");
  });

  it("secao inexistente na categoria cai no primeiro item visivel", () => {
    abrir({
      categoryKey: "agenda",
      configSection: "nao-existe",
      canSeeAgendaConfig: true,
    });
    expect(screen.getByText("painel-horarios")).toBeTruthy();
  });

  it("secao de outro card, se permitida, abre o painel dela (sem troca silenciosa) e a trilha segue o card dela", () => {
    abrir({
      categoryKey: "dados-clinica",
      configSection: "termos",
      canSeeTermos: true,
      canSeeClinica: true,
    });
    expect(screen.getByText("painel-termos")).toBeTruthy();
    expect(screen.queryByText("painel-clinica")).toBeNull();
    expect(screen.getByRole("navigation", { name: TRILHA }).textContent).toContain(
      "Termos e assinatura",
    );
  });

  it("secao sem permissao cai no primeiro item visivel do card de entrada", () => {
    abrir({
      categoryKey: "dados-clinica",
      configSection: "termos",
      canSeeTermos: false,
      canSeeClinica: true,
    });
    expect(screen.getByText("painel-clinica")).toBeTruthy();
    expect(screen.queryByText("painel-termos")).toBeNull();
  });

  it("barra lateral lista TODOS os itens visiveis, com titulo por grupo, na ordem do hub", () => {
    abrir({
      categoryKey: "anamnese",
      configSection: "fichas",
      canSeeAnamnese: true,
      canSeeProcedimentos: true,
      canSeeTermos: true,
      canSeePerfil: true,
      canSeeClinica: true,
      canSeeAgendaConfig: true,
      canSeeEquipe: true,
    });
    const lateral = screen.getByRole("complementary");
    expect([...lateral.querySelectorAll("p")].map((p) => p.textContent)).toEqual([
      "Minhas",
      "Clínica",
      "Atendimento",
    ]);
    const itens = [...lateral.querySelectorAll("button")].map(
      (b) => b.querySelector("span > span").textContent,
    );
    expect(itens).toEqual([
      "Meus Dados",
      "Dados da Clínica",
      "Horário de atendimento",
      "Feriados",
      "Templates de mensagem",
      "Pacientes Inativados",
      "Procedimentos",
      "Fichas",
      "Acesso Público",
      "Termos de Consentimento",
      "Métodos de Assinatura",
    ]);
    const ativo = lateral.querySelector("[aria-current='page']");
    expect(ativo.textContent).toContain("Fichas");
  });

  it("grupo sem item visivel nao aparece no menu lateral", () => {
    abrir({
      categoryKey: "procedimentos",
      configSection: "procedimentos",
      canSeeProcedimentos: true,
      canSeeTermos: true,
    });
    const lateral = screen.getByRole("complementary");
    expect([...lateral.querySelectorAll("p")].map((p) => p.textContent)).toEqual([
      "Atendimento",
    ]);
  });

  it("clicar num item de outro card chama irParaSecao com o id dele", () => {
    const irParaSecao = vi.fn();
    abrir({
      categoryKey: "anamnese",
      configSection: "fichas",
      canSeeAnamnese: true,
      canSeeAgendaConfig: true,
      irParaSecao,
    });
    fireEvent.click(screen.getByRole("button", { name: /Horário de atendimento/ }));
    expect(irParaSecao).toHaveBeenCalledWith("horarios-funcionamento");
  });

  it("categoria desconhecida: painel segue a secao pedida e a trilha mostra o card dela", () => {
    abrir({
      categoryKey: "zzz",
      configSection: "procedimentos",
      canSeeProcedimentos: true,
    });
    expect(screen.getByText("painel-procedimentos")).toBeTruthy();
    expect(screen.getByRole("navigation", { name: TRILHA }).textContent).toContain(
      "Procedimentos",
    );
  });

  it("sem nenhum item visivel nao ha barra lateral nem painel", () => {
    abrir({ categoryKey: "agenda", configSection: "agenda-feriados" });
    expect(screen.queryByRole("complementary")).toBeNull();
    expect(screen.queryByText("painel-feriados")).toBeNull();
    expect(screen.getByRole("navigation", { name: TRILHA })).toBeTruthy();
  });

  it("fichas recebe os callbacks e o nome da ficha chega na trilha", () => {
    const onDirty = vi.fn();
    abrir({
      categoryKey: "anamnese",
      configSection: "fichas",
      canSeeAnamnese: true,
      onDirtyFichaChange: onDirty,
    });
    expect(capturas.fichas.onDirtyFichaChange).toBe(onDirty);
    act(() => capturas.fichas.onFichaNomeChange("Ficha X"));
    expect(
      screen.getByRole("navigation", { name: TRILHA }).textContent,
    ).toContain("Ficha X");
  });

  it("perfil recebe o repasse e o proprio onPerfilAtualizado", () => {
    const f = {
      onBackToHub: vi.fn(),
      onDisponibilidadeInvalidate: vi.fn(),
      onPerfilAtualizado: vi.fn(),
      onNavigateAgenda: vi.fn(),
      onSelectPatient: vi.fn(),
      onEquipeInvalidate: vi.fn(),
    };
    abrir({
      categoryKey: "meu-perfil",
      configSection: "perfil",
      canSeePerfil: true,
      ...f,
    });
    Object.entries(f).forEach(([nome, fn]) =>
      expect(capturas.perfil[nome]).toBe(fn),
    );
  });

  it("paineis recebem os callbacks da casca", () => {
    const onClinicaAtualizada = vi.fn();
    abrir({
      categoryKey: "dados-clinica",
      configSection: "clinica",
      canSeeClinica: true,
      onClinicaAtualizada,
    });
    expect(capturas.clinica.onClinicaAtualizada).toBe(onClinicaAtualizada);
    expect(typeof capturas.clinica.getAuthHeaders).toBe("function");
  });

  it("horarios e inativados recebem os callbacks da casca", () => {
    const onDisponibilidadeInvalidate = vi.fn();
    const onDirtyHorariosChange = vi.fn();
    const v = abrir({
      categoryKey: "agenda",
      configSection: "horarios-funcionamento",
      canSeeAgendaConfig: true,
      onDisponibilidadeInvalidate,
      onDirtyHorariosChange,
    });
    expect(capturas.horarios.onDisponibilidadeInvalidate).toBe(
      onDisponibilidadeInvalidate,
    );
    expect(capturas.horarios.onDirtyChange).toBe(onDirtyHorariosChange);
    v.unmount();

    const onPacientesCatalogRefresh = vi.fn();
    abrir({
      categoryKey: "pacientes",
      configSection: "pacientes-inativados",
      canSeeEquipe: true,
      onPacientesCatalogRefresh,
    });
    expect(capturas.inativados.onPacientesCatalogRefresh).toBe(
      onPacientesCatalogRefresh,
    );
  });

  it("sectionGuardRef recebe o seletor de secao e e limpo ao desmontar", () => {
    const irParaSecao = vi.fn();
    const sectionGuardRef = { current: null };
    const v = abrir({
      categoryKey: "termos-assinatura",
      configSection: "termos",
      canSeeTermos: true,
      irParaSecao,
      sectionGuardRef,
    });
    expect(typeof sectionGuardRef.current).toBe("function");
    sectionGuardRef.current("termos");
    expect(irParaSecao).not.toHaveBeenCalled();
    sectionGuardRef.current("metodos-assinatura");
    expect(irParaSecao).toHaveBeenCalledWith("metodos-assinatura");
    sectionGuardRef.current("fichas");
    expect(irParaSecao).toHaveBeenCalledWith("fichas");
    v.unmount();
    expect(sectionGuardRef.current).toBeNull();
  });

  it("o painel ativo fica numa area com animacao de entrada", () => {
    abrir({
      categoryKey: "agenda",
      configSection: "agenda-feriados",
      canSeeAgendaConfig: true,
    });
    expect(
      screen.getByText("painel-feriados").parentElement.className,
    ).toContain("animate-agenda-rise");
  });
});
