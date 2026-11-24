import React from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import UsuarioCadastroModal from "./UsuarioCadastroModal";

const mocks = vi.hoisted(() => ({
  toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() },
  buscar: vi.fn(),
  atualizar: vi.fn(),
  uploadFoto: vi.fn(),
  buscarAssinatura: vi.fn(),
  salvarAssinatura: vi.fn(),
}));

vi.mock("../../services/api", () => ({
  perfilApi: {
    buscar: (...args) => mocks.buscar(...args),
    atualizar: (...args) => mocks.atualizar(...args),
    uploadFoto: (...args) => mocks.uploadFoto(...args),
    buscarAssinatura: (...args) => mocks.buscarAssinatura(...args),
    salvarAssinatura: (...args) => mocks.salvarAssinatura(...args),
  },
  getApiErrorToastMessage: (erro, padrao) => erro?.message || padrao,
}));

vi.mock("../../contexts/useToast.js", () => ({ useToast: () => mocks.toast }));

vi.mock("../hooks/useFusoClinica.js", () => ({
  useFusoClinica: () => ({ fuso: "America/Sao_Paulo", pronto: true }),
}));

vi.mock("../../hooks/useEstadosCivis.js", () => ({
  useEstadosCivis: () => ({
    estadosCivis: [{ id: "civil", nome: "Solteiro(a)" }],
    loading: false,
    error: null,
    reload: vi.fn(),
  }),
}));

// Janela de assinatura falsa: marca o diálogo como o componente real faz e só expõe o que o cadastro usa.
vi.mock("../journey/Step4LGPD.jsx", () => ({
  SignatureFullscreenModal: ({ open, title, onClose, onConfirm, saving }) =>
    open ? (
      <div role="dialog" aria-label={title} data-signature-dialog>
        <button type="button" aria-label="Fechar" onClick={onClose} disabled={saving}>
          x
        </button>
        <button
          type="button"
          onClick={() => onConfirm("data:image/png;base64,assinatura-falsa")}
          disabled={saving}
        >
          Confirmar assinatura
        </button>
      </div>
    ) : null,
}));

const PERFIL = {
  id: "user-id",
  email: "maria@clinica.test",
  nomeCompleto: "Maria Souza",
  apelido: "Maria",
  telefone: "11988887777",
  fotoUrl: null,
  statusPresenca: "online",
  cpf: "529.982.247-25",
  dataNascimento: "1990-05-15",
  estadoCivilId: "civil",
  cep: "01310000",
  logradouro: "Avenida Paulista",
  numero: "1000",
  complemento: "Sala 10",
  bairro: "Bela Vista",
  cidade: "São Paulo",
  uf: "SP",
};

let onClose;
let onSaved;
let onMediaAtualizada;

const montar = (props = {}) =>
  render(
    <UsuarioCadastroModal
      onClose={onClose}
      onSaved={onSaved}
      onMediaAtualizada={onMediaAtualizada}
      {...props}
    />,
  );

// Os rótulos do painel terminam com " *" quando o campo é obrigatório.
const campo = (nome) => screen.getByLabelText(new RegExp(`^${nome}`));
const esperarCampo = (nome) => screen.findByLabelText(new RegExp(`^${nome}`));

const entrarNaEdicao = async () => {
  await esperarCampo("Nome completo");
  fireEvent.click(screen.getByRole("button", { name: "Editar" }));
};

beforeEach(() => {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: vi.fn().mockImplementation((query) => ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
  onClose = vi.fn();
  onSaved = vi.fn();
  onMediaAtualizada = vi.fn();
  mocks.buscar.mockReset().mockResolvedValue(PERFIL);
  mocks.atualizar.mockReset().mockImplementation(async (corpo) => ({ ...corpo, id: "user-id" }));
  mocks.uploadFoto.mockReset().mockResolvedValue({ fotoUrl: "https://exemplo.test/foto.webp" });
  mocks.buscarAssinatura.mockReset().mockResolvedValue({ assinaturaPadrao: null });
  mocks.salvarAssinatura.mockReset().mockResolvedValue({});
  vi.stubGlobal("fetch", vi.fn());
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

describe("UsuarioCadastroModal", () => {
  it("abre só para leitura e, ao editar, libera os campos sem consultar CEP nem salvar", async () => {
    montar();
    expect(screen.getByRole("dialog", { name: "Cadastro do Usuário" })).toBeInTheDocument();
    await esperarCampo("Nome completo");
    expect(campo("Nome completo")).toBeDisabled();
    expect(screen.queryByRole("button", { name: "Salvar alterações" })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Editar" }));

    expect(screen.getByRole("dialog", { name: "Editar Cadastro" })).toBeInTheDocument();
    expect(campo("Nome completo")).toBeEnabled();
    expect(campo("CPF")).toBeDisabled();
    expect(campo("CEP")).toHaveValue("01310000");
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(fetch).not.toHaveBeenCalled();
    expect(mocks.atualizar).not.toHaveBeenCalled();
  });

  it("grava o cadastro com os textos aparados e devolve ao pai a resposta do servidor", async () => {
    montar();
    await entrarNaEdicao();
    fireEvent.change(campo("Nome completo"), { target: { value: "  Maria Silva  " } });
    fireEvent.change(campo("Complemento"), { target: { value: "" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar alterações" }));

    await waitFor(() => expect(mocks.atualizar).toHaveBeenCalledTimes(1));
    const corpo = mocks.atualizar.mock.calls[0][0];
    expect(corpo).toMatchObject({
      nomeCompleto: "Maria Silva",
      cpf: "52998224725",
      telefone: "11988887777",
      dataNascimento: "1990-05-15",
      estadoCivilId: "civil",
      complemento: "",
    });
    expect(corpo).not.toHaveProperty("id");
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
    expect(onSaved.mock.calls[0][0]).toMatchObject({ id: "user-id", nomeCompleto: "Maria Silva" });
  });

  it("trata 409 como CPF repetido: mantém a edição, libera o CPF e não avisa o pai", async () => {
    mocks.atualizar.mockRejectedValue(
      Object.assign(new Error("Já existe um usuário cadastrado com este CPF."), { status: 409 }),
    );
    montar();
    await entrarNaEdicao();
    fireEvent.click(screen.getByRole("button", { name: "Salvar alterações" }));

    expect(
      (await screen.findAllByText("Já existe um usuário cadastrado com este CPF.")).length,
    ).toBeGreaterThan(0);
    expect(campo("CPF")).toBeEnabled();
    expect(campo("CPF")).toHaveAttribute("aria-invalid", "true");
    expect(onSaved).not.toHaveBeenCalled();
  });

  it("barra CPF inválido e nascimento no futuro antes de chamar o servidor", async () => {
    montar();
    await entrarNaEdicao();
    fireEvent.click(screen.getByRole("button", { name: "Alterar CPF" }));
    fireEvent.change(campo("CPF"), { target: { value: "11111111111" } });
    fireEvent.change(campo("Data de nascimento"), { target: { value: "01012999" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar alterações" }));

    await waitFor(() => expect(campo("CPF")).toHaveAttribute("aria-invalid", "true"));
    expect(campo("Data de nascimento")).toHaveAttribute("aria-invalid", "true");
    expect(mocks.atualizar).not.toHaveBeenCalled();
  });

  it("prende o Tab na janela, fecha com Escape e devolve o foco a quem abriu", async () => {
    const gatilho = document.createElement("button");
    document.body.appendChild(gatilho);
    gatilho.focus();
    const { unmount } = montar();
    await entrarNaEdicao();

    const fecharX = screen.getByRole("button", { name: "Fechar cadastro do usuário" });
    const dialogo = screen.getByRole("dialog", { name: "Editar Cadastro" });
    const focaveis = Array.from(
      dialogo.querySelectorAll('button, input:not([type="hidden"]), select, textarea, a[href], [tabindex="0"]'),
    ).filter((el) => !el.disabled && !el.closest(".sr-only"));
    expect(focaveis[0]).toBe(fecharX);

    fecharX.focus();
    fireEvent.keyDown(document, { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(focaveis[focaveis.length - 1]);
    fireEvent.keyDown(document, { key: "Tab" });
    expect(document.activeElement).toBe(fecharX);

    fireEvent.keyDown(document, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);

    unmount();
    expect(document.activeElement).toBe(gatilho);
    gatilho.remove();
  });

  it("enquanto grava não deixa fechar nem enviar de novo", async () => {
    let concluir;
    mocks.atualizar.mockReturnValue(new Promise((resolve) => (concluir = resolve)));
    montar();
    await entrarNaEdicao();
    fireEvent.click(screen.getByRole("button", { name: "Salvar alterações" }));

    expect(await screen.findByRole("button", { name: "Salvando…" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Fechar cadastro do usuário" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Fechar cadastro pelo fundo" })).toBeDisabled();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(onClose).not.toHaveBeenCalled();

    concluir({ id: "user-id" });
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
  });

  it("falha ao ler o cadastro oferece nova tentativa e não deixa salvar nada", async () => {
    mocks.buscar.mockRejectedValueOnce(new Error("Falha ao carregar perfil"));
    montar();

    expect(await screen.findByText("Falha ao carregar perfil")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Editar" }));
    expect(screen.queryByRole("button", { name: "Salvar alterações" })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
    expect(await screen.findByDisplayValue("Maria Souza")).toBeInTheDocument();
  });

  it("envia a foto, avisa a identidade e, ao remover, grava o cadastro sem foto", async () => {
    mocks.buscar.mockResolvedValue({ ...PERFIL, fotoUrl: "antiga.webp" });
    const criarUrl = vi.fn(() => "blob:previa");
    vi.stubGlobal("URL", { ...URL, createObjectURL: criarUrl, revokeObjectURL: vi.fn() });
    const { container } = montar();
    await entrarNaEdicao();

    const arquivo = new File(["x"], "foto.png", { type: "image/png" });
    const campo = document.querySelector('input[type="file"]');
    expect(campo).not.toBeNull();
    expect(container.contains(campo)).toBe(false);
    fireEvent.change(campo, { target: { files: [arquivo] } });

    await waitFor(() => expect(mocks.uploadFoto).toHaveBeenCalledWith(arquivo));
    await waitFor(() =>
      expect(onMediaAtualizada).toHaveBeenCalledWith(expect.objectContaining({ fotoUrl: "https://exemplo.test/foto.webp" })),
    );

    fireEvent.click(screen.getByRole("button", { name: "Remover foto" }));
    fireEvent.click(screen.getByRole("button", { name: "Salvar alterações" }));
    await waitFor(() => expect(mocks.atualizar).toHaveBeenCalledTimes(1));
    expect(mocks.atualizar.mock.calls[0][0].fotoUrl).toBeFalsy();
  });

  it("confirma a assinatura padrão pela API do próprio perfil", async () => {
    montar();
    await entrarNaEdicao();
    fireEvent.click(screen.getByRole("button", { name: "Adicionar assinatura padrão" }));

    expect(await screen.findByRole("dialog", { name: "Assinatura padrão" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Confirmar assinatura" }));
    await waitFor(() =>
      expect(mocks.salvarAssinatura).toHaveBeenCalledWith("data:image/png;base64,assinatura-falsa"),
    );
  });

  it("falha no envio da foto mantém a foto anterior e permite tentar outra vez", async () => {
    mocks.buscar.mockResolvedValue({ ...PERFIL, fotoUrl: "https://exemplo.test/anterior.webp" });
    mocks.uploadFoto.mockRejectedValue(new Error("Foto indisponível"));
    montar();
    await entrarNaEdicao();

    const campo = document.querySelector('input[type="file"]');
    fireEvent.change(campo, { target: { files: [new File(["x"], "foto.png", { type: "image/png" })] } });

    expect(await screen.findByText("Foto indisponível")).toBeInTheDocument();
    expect(document.querySelector('img[src="https://exemplo.test/anterior.webp"]')).not.toBeNull();
    expect(onMediaAtualizada).not.toHaveBeenCalled();
  });

  it("Escape com a assinatura aberta fecha só a assinatura e mantém o cadastro", async () => {
    montar();
    await entrarNaEdicao();
    fireEvent.click(screen.getByRole("button", { name: "Adicionar assinatura padrão" }));
    await screen.findByRole("dialog", { name: "Assinatura padrão" });

    fireEvent.keyDown(document, { key: "Escape" });

    await waitFor(() =>
      expect(screen.queryByRole("dialog", { name: "Assinatura padrão" })).not.toBeInTheDocument(),
    );
    expect(screen.getByRole("dialog", { name: "Editar Cadastro" })).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("para um colaborador mostra só a visualização, sem o botão Editar, e leva ao acesso", async () => {
    const onAlterarAcesso = vi.fn();
    montar({
      pessoa: {
        id: "role-camila",
        usuarioId: "user-camila",
        nomeCompleto: "Dra. Camila Souza",
        roleName: "Médica",
        perfilAcessoNome: "Profissional Clínico",
      },
      isSelf: false,
      canManageUsers: true,
      onAlterarAcesso,
    });

    expect(screen.getByRole("dialog", { name: "Cadastro do Colaborador" })).toBeInTheDocument();
    expect(screen.getByText("Visualização dos dados cadastrais de Dra. Camila Souza")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Editar" })).not.toBeInTheDocument();
    expect(await esperarCampo("Nome completo")).toBeDisabled();
    expect(screen.getByText("Cargo e Perfil de Acesso")).toBeInTheDocument();
    expect(screen.getByText("Médica")).toBeInTheDocument();
    expect(screen.getByText("Profissional Clínico")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Alterar Acesso & Permissões" }));
    expect(onAlterarAcesso).toHaveBeenCalledTimes(1);
  });

  it("monta dentro de React.StrictMode, trava a rolagem e a devolve ao desmontar", async () => {
    document.body.style.overflow = "auto";
    const { unmount } = render(
      <React.StrictMode>
        <UsuarioCadastroModal onClose={onClose} onSaved={onSaved} />
      </React.StrictMode>,
    );

    expect(screen.getAllByRole("dialog", { name: "Cadastro do Usuário" })).toHaveLength(1);
    expect(document.body.style.overflow).toBe("hidden");
    await esperarCampo("Nome completo");
    fireEvent.keyDown(document, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);

    unmount();
    expect(document.body.style.overflow).toBe("auto");
    document.body.style.overflow = "";
  });
});
