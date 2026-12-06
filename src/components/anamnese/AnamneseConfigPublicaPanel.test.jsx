import React from "react";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AnamneseConfigPublicaPanel } from "./AnamneseConfigPublicaPanel.jsx";

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));

vi.mock("../../services/api", () => ({
  acessoPublicoApi: { buscar: vi.fn(), atualizar: vi.fn() },
  anamneseApi: { listarFichas: vi.fn() },
}));
vi.mock("../../contexts/useToast", () => ({ useToast: () => toast }));
vi.mock("../../hooks/usePapel.js", async (orig) => ({
  ...(await orig()),
  usePapel: vi.fn(),
}));

import { acessoPublicoApi, anamneseApi } from "../../services/api";
import { PERMISSOES, usePapel } from "../../hooks/usePapel.js";

const CFG = {
  slug: "clinica-x",
  validadeAnamneseDias: 90,
  anamnesePadraoId: "f-2",
  notificarNovaFicha: true,
  notificarVencimento: false,
};
const FICHAS = [
  { id: "f-1", nome: "Ficha geral" },
  { id: "f-2", nome: "Ficha estética" },
];
const LINK = `${window.location.origin}/anamnese?clinic=clinica-x`;

function papel(...codigos) {
  usePapel.mockReturnValue({ hasPerm: (c) => codigos.includes(c) });
}
async function montar() {
  const r = render(<AnamneseConfigPublicaPanel />);
  await screen.findByText("Endereço público");
  return r;
}
const salvarBtn = () =>
  screen.getByRole("button", { name: "Salvar alterações" });
const interruptores = () => screen.getAllByRole("switch");

describe("AnamneseConfigPublicaPanel", () => {
  let writeText;
  beforeEach(() => {
    vi.clearAllMocks();
    papel(PERMISSOES.ANAMNESE_MODELO_EDITAR);
    acessoPublicoApi.buscar.mockResolvedValue(CFG);
    acessoPublicoApi.atualizar.mockResolvedValue({});
    anamneseApi.listarFichas.mockResolvedValue(FICHAS);
    writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });
    vi.spyOn(window, "open").mockReturnValue(null);
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
    vi.spyOn(HTMLCanvasElement.prototype, "toDataURL").mockReturnValue(
      "data:image/png;base64,AAA",
    );
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("carrega em paralelo e preenche os campos", async () => {
    render(<AnamneseConfigPublicaPanel />);
    expect(salvarBtn()).toBeDisabled();
    await screen.findByText(LINK);
    expect(acessoPublicoApi.buscar).toHaveBeenCalledWith();
    expect(anamneseApi.listarFichas).toHaveBeenCalledWith();
    expect(screen.getByRole("combobox")).toHaveValue("f-2");
    expect(
      screen.getByRole("option", { name: "Ficha estética" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Ativo")).toBeInTheDocument();
    // barra fixa (06/12): Salvar só acende com alteração
    expect(salvarBtn()).toBeDisabled();
  });

  it("campos ausentes usam os padroes (180 dias, notificacoes ligadas)", async () => {
    acessoPublicoApi.buscar.mockResolvedValue({ slug: "a" });
    await montar();
    // barra fixa (06/12): Salvar só acende com alteração
    await userEvent.click(interruptores()[0]);
    await userEvent.click(salvarBtn());
    expect(acessoPublicoApi.atualizar).toHaveBeenCalledWith({
      slug: "a",
      validadeAnamneseDias: 180,
      anamnesePadraoId: null,
      notificarNovaFicha: false,
      notificarVencimento: true,
    });
  });

  it("salva com os valores carregados e avisa sucesso", async () => {
    await montar();
    // barra fixa (06/12): Salvar só acende com alteração
    await userEvent.click(interruptores()[1]);
    await userEvent.click(salvarBtn());
    expect(acessoPublicoApi.atualizar).toHaveBeenCalledWith({
      slug: "clinica-x",
      validadeAnamneseDias: 90,
      anamnesePadraoId: "f-2",
      notificarNovaFicha: true,
      notificarVencimento: true,
    });
    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith(
        "Configurações salvas com sucesso!",
      ),
    );
  });

  it("salva depois de editar validade, ficha e interruptores", async () => {
    await montar();
    await userEvent.click(screen.getByRole("button", { name: "1 ano" }));
    await userEvent.selectOptions(screen.getByRole("combobox"), "");
    const [nova, venc] = interruptores();
    await userEvent.click(nova);
    await userEvent.click(venc);
    await userEvent.click(salvarBtn());
    expect(acessoPublicoApi.atualizar).toHaveBeenCalledWith({
      slug: "clinica-x",
      validadeAnamneseDias: 365,
      anamnesePadraoId: null,
      notificarNovaFicha: false,
      notificarVencimento: true,
    });
  });

  it("erro ao salvar mostra aviso de erro", async () => {
    acessoPublicoApi.atualizar.mockRejectedValue(new Error("x"));
    await montar();
    await userEvent.click(screen.getByRole("button", { name: "1 ano" }));
    await userEvent.click(salvarBtn());
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        "Erro ao salvar as configurações.",
      ),
    );
    expect(toast.success).not.toHaveBeenCalled();
    expect(salvarBtn()).toBeEnabled();
  });

  it("erro ao carregar avisa e mostra o formulario com valores iniciais", async () => {
    acessoPublicoApi.buscar.mockRejectedValue(new Error("x"));
    await montar();
    expect(toast.error).toHaveBeenCalledWith(
      "Erro ao carregar configurações de acesso público.",
    );
    expect(screen.getByText("Slug não configurado")).toBeInTheDocument();
  });

  it("listarFichas null vira lista vazia", async () => {
    anamneseApi.listarFichas.mockResolvedValue(null);
    await montar();
    expect(screen.getAllByRole("option")).toHaveLength(1);
  });

  it("copiar: grava o link real, avisa e o icone de copiado volta apos 2s", async () => {
    await montar();
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const btn = screen.getByRole("button", { name: "Copiar" });
    const iconeAntes = btn.querySelector("svg").outerHTML;
    await act(async () => {
      fireEvent.click(btn);
    });
    expect(writeText).toHaveBeenCalledWith(LINK);
    expect(toast.success).toHaveBeenCalledWith("Link copiado com sucesso!");
    expect(btn.querySelector("svg").outerHTML).not.toBe(iconeAntes);
    await act(async () => {
      vi.advanceTimersByTime(2100);
    });
    expect(btn.querySelector("svg").outerHTML).toBe(iconeAntes);
  });

  it("abrir portal abre o link real em nova aba", async () => {
    await montar();
    await userEvent.click(screen.getByRole("button", { name: "Abrir portal" }));
    expect(window.open).toHaveBeenCalledWith(LINK, "_blank");
  });

  it("sem slug: Copiar desativado, abrir portal avisa, QR some", async () => {
    acessoPublicoApi.buscar.mockResolvedValue({
      ...CFG,
      slug: "",
      validadeAnamneseDias: 0,
    });
    anamneseApi.listarFichas.mockResolvedValue([]);
    await montar();
    expect(screen.getByText("Slug não configurado")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Copiar" })).toBeDisabled();
    expect(
      screen.getByText(
        "Nenhum identificador configurado para gerar o QR Code.",
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText("Ativo")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Abrir portal" }));
    expect(window.open).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalledWith(
      "É necessário ter um identificador (slug) configurado.",
    );
  });

  it("baixar QR cria o link de download com o nome do slug", async () => {
    await montar();
    const baixados = [];
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(
      function clique() {
        baixados.push(this.download);
      },
    );
    await userEvent.click(screen.getByRole("button", { name: "Baixar" }));
    expect(baixados).toEqual(["qrcode_clinica-x.png"]);
  });

  it("imprimir QR: pop-up bloqueado nao quebra; liberado escreve a pagina com o link", async () => {
    await montar();
    await userEvent.click(screen.getByRole("button", { name: "Imprimir" }));
    expect(window.open).toHaveBeenCalledWith(
      "",
      "_blank",
      "width=800,height=800",
    );
    const w = { document: { write: vi.fn(), close: vi.fn() } };
    window.open.mockReturnValue(w);
    await userEvent.click(screen.getByRole("button", { name: "Imprimir" }));
    const html = w.document.write.mock.calls[0][0];
    expect(html).toContain("Acesso ao Portal do Paciente");
    expect(html).toContain(
      "Escaneie o QR Code abaixo com a câmera do seu celular.",
    );
    expect(html).toContain(LINK);
    expect(w.document.close).toHaveBeenCalled();
  });

  it("imprimir QR: slug com HTML e escapado na pagina de impressao", async () => {
    acessoPublicoApi.buscar.mockResolvedValue({
      ...CFG,
      slug: "<img src=x onerror=alert(1)>",
    });
    await montar();
    const w = { document: { write: vi.fn(), close: vi.fn() } };
    window.open.mockReturnValue(w);
    await userEvent.click(screen.getByRole("button", { name: "Imprimir" }));
    const html = w.document.write.mock.calls[0][0];
    expect(html).not.toContain("<img src=x");
    expect(html).toContain("&lt;img");
  });

  describe("permissao", () => {
    it("sem ANAMNESE_MODELO_EDITAR: campos e Salvar desativados", async () => {
      papel();
      await montar();
      expect(screen.getByRole("combobox")).toBeDisabled();
      for (const t of ["1 mês", "3 meses", "6 meses", "1 ano", "Nunca"]) {
        expect(screen.getByRole("button", { name: t })).toBeDisabled();
      }
      const toggles = interruptores();
      expect(toggles).toHaveLength(2);
      toggles.forEach((t) => expect(t).toBeDisabled());
      expect(salvarBtn()).toBeDisabled();
      expect(screen.getByRole("button", { name: "Copiar" })).toBeEnabled();
    });

    it("sem permissao o envio do formulario nao chama a API", async () => {
      papel();
      await montar();
      fireEvent.submit(document.querySelector("form"));
      expect(acessoPublicoApi.atualizar).not.toHaveBeenCalled();
    });

    it("com ANAMNESE_MODELO_EDITAR tudo habilitado", async () => {
      await montar();
      expect(screen.getByRole("combobox")).toBeEnabled();
      expect(screen.getByRole("button", { name: "1 ano" })).toBeEnabled();
      interruptores().forEach((t) => expect(t).toBeEnabled());
      // barra fixa (06/12): Salvar só acende com alteração
      expect(salvarBtn()).toBeDisabled();
      await userEvent.click(screen.getByRole("button", { name: "1 ano" }));
      expect(salvarBtn()).toBeEnabled();
    });
  });
});
