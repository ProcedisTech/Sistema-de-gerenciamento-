import { StrictMode } from "react";
import { describe, expect, it, vi } from "vitest";
import { render, screen, within, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AuditoriaDetailsModal } from "./AuditoriaDetailsModal";

vi.mock("../hooks/useFusoClinica", () => ({
  useFusoClinica: () => ({ fuso: "America/Sao_Paulo" }),
}));

const base = {
  id: "a1",
  criadoEm: "2026-10-01T00:30:00Z",
  nomeUsuario: "Pessoa A",
  papel: "Gerente",
  perfilAcessoNome: "Administrador",
  acao: "PACIENTE_EDITAR",
  entidade: "PACIENTE",
  descricao: "Paciente Maria",
  permissaoNome: "Editar paciente",
  permissaoCodigo: "PACIENTE_EDITAR",
  permissaoModulo: "Pacientes",
  ipOrigem: "192.0.2.1",
  userAgent: "Navegador de teste",
  dadosAntigos: '{"nome":"Antes","ativo":false}',
  dadosNovos: '{"nome":"Depois","ativo":true}',
};

const mostrar = (registro, extra = {}) => {
  const onClose = vi.fn();
  const r = render(
    <AuditoriaDetailsModal registro={registro} onClose={onClose} {...extra} />,
  );
  return { onClose, ...r };
};

describe("AuditoriaDetailsModal - detalhe do registro", () => {
  it("preserva alterações estruturadas, autorização e origem (também em StrictMode)", () => {
    render(
      <StrictMode>
        <AuditoriaDetailsModal registro={base} onClose={vi.fn()} />
      </StrictMode>,
    );
    expect(screen.getAllByText("Antes")).toHaveLength(3);
    expect(screen.getAllByText("Depois")).toHaveLength(3);
    expect(screen.getByText("Sim (Ativo)")).toBeInTheDocument();
    expect(screen.getByText("Não (Inativo)")).toBeInTheDocument();
    expect(screen.getAllByText("PACIENTE_EDITAR")).toHaveLength(1);
    expect(screen.getByText("192.0.2.1")).toBeInTheDocument();
    expect(screen.getByText("Navegador de teste")).toBeInTheDocument();
    expect(screen.getByText("Alterações detalhadas")).toBeInTheDocument();
    expect(screen.getByText("2 campos alterados")).toBeInTheDocument();
    expect(screen.getByText("Nome")).toBeInTheDocument();
    expect(screen.getByText("Status")).toBeInTheDocument();
  });

  it("textos fixos, rótulos, grupos e data no fuso da clínica", () => {
    mostrar(base);
    const d = screen.getByRole("dialog", { name: "Detalhes do registro" });
    expect(d).toHaveAttribute("aria-modal", "true");
    expect(within(d).getByRole("heading", { level: 2 })).toHaveAttribute(
      "id",
      "auditoria-detail-title",
    );
    expect(within(d).getByText("Editou paciente")).toBeInTheDocument();
    expect(
      screen.getByText("Cargo e perfil no momento da ação"),
    ).toBeInTheDocument();
    expect(screen.getByText("Gerente · Administrador")).toBeInTheDocument();
    expect(screen.getByText("Módulo")).toBeInTheDocument();
    expect(screen.getByText("Pacientes")).toBeInTheDocument();
    expect(screen.getByText("Origem da ação")).toBeInTheDocument();
    expect(screen.getByText("Permissão exercida")).toBeInTheDocument();
    expect(screen.getByText("Editar paciente")).toBeInTheDocument();
    expect(screen.getByText("Responsável")).toBeInTheDocument();
    expect(screen.getByText("Pessoa A")).toBeInTheDocument();
    expect(screen.getByText("30/09/2026, 21:30")).toBeInTheDocument();
    expect(screen.getByText("Pessoa ou item afetado")).toBeInTheDocument();
    expect(screen.getByText("Paciente Maria")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Fechar detalhes" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByText(/Ação suspeita · conferir/),
    ).not.toBeInTheDocument();
  });

  it("registro mínimo mostra os valores padrão", () => {
    mostrar({ id: "m", criadoEm: "2026-10-01T00:30:00Z" });
    expect(
      screen.getByText("Não registrado · Não registrado"),
    ).toBeInTheDocument();
    expect(screen.getByText("Ação interna do sistema")).toBeInTheDocument();
    expect(screen.getByText("Ação")).toBeInTheDocument();
    expect(screen.getAllByText("Não registrado").length).toBeGreaterThanOrEqual(
      3,
    );
    expect(screen.queryByText("Alterações detalhadas")).not.toBeInTheDocument();
    expect(screen.queryByText("Antes")).not.toBeInTheDocument();
  });

  it("ação fora do mapa mostra o código com espaços", () => {
    mostrar({
      ...base,
      acao: "ACAO_NOVA_X",
      dadosAntigos: null,
      dadosNovos: null,
    });
    expect(screen.getByText("ACAO NOVA X")).toBeInTheDocument();
  });

  it("suspeito: faixa com motivo; motivo alternativo; sem motivo usa o texto padrão", () => {
    const a = mostrar({
      ...base,
      suspeito: true,
      motivoSuspeita: "Fora do horário",
    });
    expect(screen.getByText(/Ação suspeita · conferir/)).toBeInTheDocument();
    expect(screen.getByText("Fora do horário")).toBeInTheDocument();
    expect(
      screen.getByText("Esta sinalização não confirma uma irregularidade."),
    ).toBeInTheDocument();
    a.unmount();
    const b = mostrar({ ...base, isSuspeito: true, motivo: "Motivo B" });
    expect(screen.getByText("Motivo B")).toBeInTheDocument();
    b.unmount();
    mostrar({ ...base, suspeito: true });
    expect(
      screen.getByText("Registro sinalizado para conferência."),
    ).toBeInTheDocument();
  });

  it("texto livre não JSON vira par bruto de texto", () => {
    mostrar({ ...base, dadosAntigos: "texto livre antigo", dadosNovos: "42" });
    expect(screen.queryByText("Alterações detalhadas")).not.toBeInTheDocument();
    expect(screen.getByText("texto livre antigo")).toBeInTheDocument();
    expect(screen.getByText("42")).toBeInTheDocument();
    expect(screen.getAllByText("Antes")).toHaveLength(1);
    expect(screen.getAllByText("Depois")).toHaveLength(1);
  });

  it('valor vazio vira "Não informado", objeto vira JSON e chave desconhecida é separada', () => {
    mostrar({
      ...base,
      dadosAntigos: '{"dataNascimento":"","outroCampo_extra":{"a":1}}',
      dadosNovos: '{"dataNascimento":"1990-01-01","outroCampo_extra":{"a":2}}',
    });
    expect(screen.getByText("Data de Nascimento")).toBeInTheDocument();
    expect(screen.getByText("Outro Campo extra")).toBeInTheDocument();
    expect(screen.getByText("Não informado")).toBeInTheDocument();
    expect(screen.getByText("1990-01-01")).toBeInTheDocument();
    expect(screen.getByText(/"a": 2/)).toBeInTheDocument();
  });

  it('diff vindo da descrição: padrão seta e padrão "alterado de ... para"', () => {
    const a = mostrar({
      ...base,
      dadosAntigos: null,
      dadosNovos: null,
      descricao:
        "Paciente Maria — Alterado: Nome ('Ana' ➔ 'Bia'), Cidade ('X' -> 'Y')",
    });
    expect(screen.getByText("2 campos alterados")).toBeInTheDocument();
    expect(screen.getByText("Ana")).toBeInTheDocument();
    expect(screen.getByText("Bia")).toBeInTheDocument();
    expect(screen.getByText("Y")).toBeInTheDocument();
    expect(screen.getByText("Paciente Maria")).toBeInTheDocument();
    a.unmount();
    mostrar({
      ...base,
      dadosAntigos: null,
      dadosNovos: null,
      descricao: "Editou (Nome alterado de 'Ana' para 'Bia')",
    });
    expect(screen.getByText("1 campos alterados")).toBeInTheDocument();
    expect(screen.getByText("Ana")).toBeInTheDocument();
    expect(screen.getByText("Bia")).toBeInTheDocument();
    expect(screen.getByText("Editou")).toBeInTheDocument();
  });

  it("mantém foco no diálogo, fecha com Escape e devolve foco ao gatilho (StrictMode)", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const gatilho = document.createElement("button");
    document.body.appendChild(gatilho);
    gatilho.focus();
    const { unmount } = render(
      <StrictMode>
        <AuditoriaDetailsModal registro={base} onClose={onClose} />
      </StrictMode>,
    );
    const d = screen.getByRole("dialog", { name: "Detalhes do registro" });
    expect(d).toHaveFocus();
    expect(document.body.style.overflow).toBe("hidden");
    await user.tab();
    expect(screen.getByRole("button", { name: "Fechar" })).toHaveFocus();
    await user.tab({ shift: true });
    expect(
      screen.getByRole("button", { name: "Fechar detalhes" }),
    ).toHaveFocus();
    await user.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalledTimes(1);
    unmount();
    expect(document.body.style.overflow).toBe("");
    expect(gatilho).toHaveFocus();
    gatilho.remove();
  });

  it("clique no fundo fecha, clique dentro não; botões X e rodapé fecham", async () => {
    const user = userEvent.setup();
    const { onClose, container } = mostrar(base);
    await user.click(screen.getByRole("dialog"));
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(container.querySelector(".prototype-auditoria-overlay"));
    expect(onClose).toHaveBeenCalledTimes(1);
    await user.click(screen.getByRole("button", { name: "Fechar" }));
    await user.click(screen.getByRole("button", { name: "Fechar detalhes" }));
    expect(onClose).toHaveBeenCalledTimes(3);
  });

  it("sem registro nem relatório não renderiza nada", () => {
    const { container } = render(<AuditoriaDetailsModal onClose={vi.fn()} />);
    expect(container).toBeEmptyDOMElement();
  });
});

describe("AuditoriaDetailsModal - relatório", () => {
  const rows = [
    { ...base, id: "r1", suspeito: true, motivoSuspeita: "Fora do horário" },
    {
      id: "r2",
      criadoEm: "2026-10-01T00:30:00Z",
      acao: "USUARIO_CRIAR",
      entidade: "usuario_x",
    },
  ];
  const relatorio = (extra = {}) => ({
    clinica: { nomeFantasia: "Clínica Aurora", cnpj: "11222333000181" },
    rows,
    suspeitas: false,
    ordem: "desc",
    exportar: vi.fn(),
    exportando: false,
    limite: "",
    ...extra,
  });

  it("mostra a folha, a tabela e os textos exatos (StrictMode)", () => {
    render(
      <StrictMode>
        <AuditoriaDetailsModal
          relatorio={relatorio()}
          registro={base}
          onClose={vi.fn()}
        />
      </StrictMode>,
    );
    expect(screen.queryByText("Detalhes do registro")).not.toBeInTheDocument();
    const d = screen.getByRole("dialog", { name: "Relatório de auditoria" });
    expect(d).toHaveAttribute("aria-modal", "true");
    expect(
      screen.getByText(
        "Confira os registros selecionados antes de salvar o PDF.",
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Fechar relatório" }),
    ).toBeInTheDocument();
    expect(screen.getByText("HISTÓRICO / AUDITORIA")).toBeInTheDocument();
    expect(screen.getByText("Registro de atividades")).toBeInTheDocument();
    expect(screen.getByText("Clínica Aurora")).toBeInTheDocument();
    expect(screen.getByText("CNPJ: 11.222.333/0001-81")).toBeInTheDocument();
    expect(
      screen.getByText("Registros que correspondem aos filtros atuais."),
    ).toBeInTheDocument();
    expect(screen.getByText("registros")).toBeInTheDocument();
    expect(screen.getByText(/Todas as sinalizações/)).toBeInTheDocument();
    expect(screen.getByText(/Mais recentes primeiro/)).toBeInTheDocument();
    ["Data e responsável", "Ação realizada", "Origem e sinalização"].forEach(
      (t) =>
        expect(
          screen.getByRole("columnheader", { name: t }),
        ).toBeInTheDocument(),
    );
    expect(screen.getAllByRole("row")).toHaveLength(3);
    expect(screen.getByText("Ação suspeita")).toBeInTheDocument();
    expect(screen.getByText("Sem sinalização")).toBeInTheDocument();
    expect(screen.getByText("Fora do horário")).toBeInTheDocument();
    expect(screen.getAllByText("Não registrado").length).toBeGreaterThanOrEqual(
      2,
    );
    expect(screen.getByText("Perfil não registrado")).toBeInTheDocument();
    expect(screen.getByText("Dispositivo não registrado")).toBeInTheDocument();
    expect(screen.getByText("Usuario X")).toBeInTheDocument();
    expect(
      screen.getByText(
        "Sinalizações de ações suspeitas indicam necessidade de conferência e não confirmam uma irregularidade.",
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText("O PDF incluirá todos os 2 registros selecionados."),
    ).toBeInTheDocument();
    expect(screen.getAllByRole("cell")[0]).toHaveAttribute(
      "data-label",
      "Data e responsável",
    );
  });

  it("contexto asc/suspeitas, limite, sem dados da clínica", () => {
    render(
      <AuditoriaDetailsModal
        relatorio={relatorio({
          suspeitas: true,
          ordem: "asc",
          limite: "Mostrando as 2 ações mais recentes de 9 no total.",
          clinica: null,
        })}
        onClose={vi.fn()}
      />,
    );
    expect(screen.getByText(/Apenas ações suspeitas/)).toBeInTheDocument();
    expect(screen.getByText(/Mais antigas primeiro/)).toBeInTheDocument();
    expect(
      screen.getByText("Mostrando as 2 ações mais recentes de 9 no total."),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Nome da clínica não cadastrado"),
    ).toBeInTheDocument();
    expect(screen.getByText("CNPJ: Não cadastrado")).toBeInTheDocument();
  });

  it("botões: Fechar, Imprimir / Salvar PDF chama exportar; exportando desabilita", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const rel = relatorio();
    const { rerender } = render(
      <AuditoriaDetailsModal relatorio={rel} onClose={onClose} />,
    );
    await user.click(
      screen.getByRole("button", { name: "Imprimir / Salvar PDF" }),
    );
    expect(rel.exportar).toHaveBeenCalledTimes(1);
    await user.click(screen.getByRole("button", { name: "Fechar" }));
    expect(onClose).toHaveBeenCalledTimes(1);
    rerender(
      <AuditoriaDetailsModal
        relatorio={{ ...rel, exportando: true }}
        onClose={onClose}
      />,
    );
    expect(screen.getByRole("button", { name: "Gerando PDF…" })).toBeDisabled();
  });
});
