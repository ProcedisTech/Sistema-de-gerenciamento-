// Rede de caixa-preta do convite: grava o que o InviteModal faz hoje (criarAcessoConvite fica simulado).
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as RTL from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const { fireEvent, render, screen, waitFor, within } = RTL;

const dobles = vi.hoisted(() => ({
  toast: { success: vi.fn(), error: vi.fn() },
  criar: vi.fn(),
}));

vi.mock("../../contexts/useToast.js", () => ({ useToast: () => dobles.toast }));
vi.mock("../hooks/useAgoraDaClinica.js", () => {
  const relogio = { hojeIso: "2026-10-04" };
  return { useAgoraDaClinica: () => relogio };
});
vi.mock("../../hooks/useEstadosCivis.js", () => {
  const retorno = {
    estadosCivis: [{ id: "civil", nome: "Solteiro(a)" }],
    loading: false,
  };
  return { useEstadosCivis: () => retorno };
});
vi.mock("./criarAcessoConvite", () => ({ criarAcessoConvite: dobles.criar }));

import { InviteModal } from "./InviteModal";

const CATALOGO = [
  {
    permissaoId: 1,
    codigo: "AGENDA_VER",
    nome: "Visualizar Agenda",
    modulo: "Agenda",
  },
  {
    permissaoId: 2,
    codigo: "AGENDA_CRIAR",
    nome: "Criar Agendamento",
    modulo: "Agenda",
  },
];
const ROLES = [
  { id: "medico", nome: "MEDICO", perfilAcessoPadraoId: "clinico" },
  { id: "recepcao", nome: "SECRETARIA", perfilAcessoPadraoId: "secretaria" },
  { id: "outro", nome: "OUTRO", perfilAcessoPadraoId: "dono" },
  { id: "livre", nome: "LIVRE" },
];
const PERFIS = [
  { id: "dono", nome: "Dono", codigo: "DONO" },
  { id: "clinico", nome: "Clínico", codigo: "PROFISSIONAL_CLINICO" },
  { id: "secretaria", nome: "Recepção", codigo: "SECRETARIA" },
  { id: "custom", nome: "Perfil da clínica", organizacaoSaudeId: "org-1" },
];

let fetchMock;
const resposta = (dados, ok = true, status = 200) => ({
  ok,
  status,
  json: async () => dados,
});
const chamadas = (metodo, trecho) =>
  fetchMock.mock.calls.filter(
    ([url, init]) =>
      (init?.method ?? "GET") === metodo && String(url).includes(trecho),
  );

beforeEach(() => {
  fetchMock = vi.fn(async (url) => {
    if (String(url).includes("/permissoes")) return resposta([1]);
    if (String(url).includes("viacep.com.br"))
      return resposta({
        logradouro: "Rua A",
        bairro: "Centro",
        localidade: "Cidade B",
        uf: "SP",
      });
    return resposta({});
  });
  vi.stubGlobal("fetch", fetchMock);
  dobles.criar.mockResolvedValue({});
});
afterEach(() => {
  vi.clearAllMocks();
  RTL.cleanup();
  vi.unstubAllGlobals();
  document.body.style.overflow = "";
});

function montar(extra = {}) {
  const p = {
    roles: ROLES,
    perfisAcesso: PERFIS,
    permissoes: CATALOGO,
    especialidadesList: [
      { id: "e1", nome: "Odontologia" },
      { id: "e2", nome: "Ortodontia" },
    ],
    fetchHeaders: async () => ({}),
    onClose: vi.fn(),
    onSuccess: vi.fn(),
    ...extra,
  };
  const user = userEvent.setup();
  const utils = render(<InviteModal {...p} />);
  return { p, user, ...utils };
}

const campo = (rotulo) => screen.getByLabelText(rotulo);
const digitar = (rotulo, valor) =>
  fireEvent.change(campo(rotulo), { target: { value: valor } });
const botaoCriar = () =>
  screen.getByRole("button", { name: /Criar acesso|Criando/ });
const enviar = (user) =>
  user.click(screen.getByRole("button", { name: "Criar acesso" }));
const aguardarModulos = () =>
  screen.findByRole("group", { name: "Módulos do perfil" });

async function preencher(user, { cargo = "medico" } = {}) {
  await user.selectOptions(campo("Cargo na Clínica"), cargo);
  await aguardarModulos();
  digitar("Nome Completo", "  Ana Silva  ");
  digitar("E-mail", " ana@clinica.com ");
  digitar("CPF", "52998224725");
  digitar("Senha inicial", "senhaSegura123");
  digitar("Data de Nascimento", "1990-05-15");
  await user.selectOptions(campo("Estado Civil"), "civil");
  digitar("Telefone Celular", "11987654321");
}

describe("rede do convite: cargo e perfil", () => {
  it("trocar o cargo sugere o perfil padrão; cargo sem padrão ou com Dono deixa vazio", async () => {
    const { user } = montar();
    const cargo = campo("Cargo na Clínica");
    const perfil = campo("Perfil de acesso");
    await user.selectOptions(cargo, "medico");
    expect(perfil).toHaveValue("clinico");
    await user.selectOptions(cargo, "outro");
    expect(perfil).toHaveValue("");
    await user.selectOptions(cargo, "livre");
    expect(perfil).toHaveValue("");
    await user.selectOptions(cargo, "recepcao");
    expect(perfil).toHaveValue("secretaria");
    expect(chamadas("GET", "/permissoes").length).toBeGreaterThan(0);
  });

  it("as opções de cargo vêm rotuladas e o perfil agrupa os da clínica antes dos modelos, sem Dono", () => {
    montar();
    expect(
      [...campo("Cargo na Clínica").options].map((o) => o.textContent),
    ).toEqual(["Selecione", "Médico", "Secretaria", "Outro", "Livre"]);
    expect(
      [...campo("Perfil de acesso").options].map((o) => o.textContent),
    ).toEqual(["Selecione", "Perfil da clínica", "Clínico", "Recepção"]);
  });

  it("perfil escolhido à mão não é trocado pelo cargo", async () => {
    const { user } = montar();
    await user.selectOptions(campo("Perfil de acesso"), "secretaria");
    await user.selectOptions(campo("Cargo na Clínica"), "medico");
    expect(campo("Perfil de acesso")).toHaveValue("secretaria");
  });

  it("falha ao ler as funções do perfil bloqueia o botão Criar acesso", async () => {
    fetchMock.mockImplementation(async () => resposta({}, false, 500));
    const { user } = montar();
    await user.selectOptions(campo("Perfil de acesso"), "clinico");
    await waitFor(() => expect(botaoCriar()).toBeDisabled());
  });
});

describe("rede do convite: campos", () => {
  it("o CPF ganha máscara e o telefone ganha formato conforme o país", async () => {
    const { user } = montar();
    digitar("CPF", "52998224725");
    expect(campo("CPF")).toHaveValue("529.982.247-25");
    digitar("Telefone Celular", "11987654321");
    expect(campo("Telefone Celular")).toHaveValue("(11) 98765-4321");
    expect(campo("Telefone Celular")).toHaveAttribute(
      "placeholder",
      "(00) 00000-0000",
    );
    await user.selectOptions(campo("País"), "US");
    expect(campo("Telefone Celular")).toHaveAttribute("placeholder", "Número");
  });

  it("o olho da senha alterna entre ocultar e mostrar", async () => {
    const { user } = montar();
    expect(campo("Senha inicial")).toHaveAttribute("type", "password");
    await user.click(screen.getByRole("button", { name: "Mostrar senha" }));
    expect(campo("Senha inicial")).toHaveAttribute("type", "text");
    await user.click(screen.getByRole("button", { name: "Ocultar senha" }));
    expect(campo("Senha inicial")).toHaveAttribute("type", "password");
  });

  it("especialidades marcam e desmarcam", async () => {
    const { user } = montar();
    const odonto = screen.getByRole("checkbox", { name: /Odontologia/ });
    await user.click(odonto);
    expect(odonto).toBeChecked();
    await user.click(odonto);
    expect(odonto).not.toBeChecked();
  });

  it("sem especialidades na lista a seção não aparece", () => {
    montar({ especialidadesList: [] });
    expect(
      screen.queryByText("Especialidades Clínicas"),
    ).not.toBeInTheDocument();
  });

  it("o endereço começa recolhido e o botão expande e recolhe", async () => {
    const { user } = montar();
    const botao = screen.getByRole("button", { name: /Endereço/ });
    const painel = document.getElementById("invite-endereco");
    expect(painel).toHaveAttribute("hidden");
    expect(botao).toHaveAttribute("aria-expanded", "false");
    await user.click(botao);
    expect(painel).not.toHaveAttribute("hidden");
    expect(botao).toHaveAttribute("aria-expanded", "true");
    expect(botao).toHaveTextContent("Toque para recolher");
    await user.click(botao);
    expect(painel).toHaveAttribute("hidden");
  });

  it("o UF vira maiúsculo e o CEP completo consulta o ViaCEP, preenche o endereço e foca o número", async () => {
    const { user } = montar();
    await user.click(screen.getByRole("button", { name: /Endereço/ }));
    digitar("CEP", "01310100");
    await waitFor(() => expect(campo("Logradouro")).toHaveValue("Rua A"));
    expect(campo("CEP")).toHaveValue("01310-100");
    expect(campo("Bairro")).toHaveValue("Centro");
    expect(campo("Cidade")).toHaveValue("Cidade B");
    expect(campo("Estado")).toHaveValue("SP");
    expect(document.activeElement.id).toBe("invite-numero");
    expect(fetchMock.mock.calls.map((c) => c[0])).toContain(
      "https://viacep.com.br/ws/01310100/json/",
    );
    digitar("Estado", "rj");
    expect(campo("Estado")).toHaveValue("RJ");
  });

  it("CEP incompleto não consulta; CEP com erro:true não mexe no endereço; falha de rede só registra no console", async () => {
    const { user } = montar();
    await user.click(screen.getByRole("button", { name: /Endereço/ }));
    digitar("CEP", "0131");
    expect(
      fetchMock.mock.calls.filter((c) => String(c[0]).includes("viacep")),
    ).toHaveLength(0);

    fetchMock.mockImplementation(async () => resposta({ erro: true }));
    digitar("CEP", "01310100");
    await waitFor(() =>
      expect(
        fetchMock.mock.calls.filter((c) => String(c[0]).includes("viacep")),
      ).toHaveLength(1),
    );
    expect(campo("Logradouro")).toHaveValue("");

    const erro = vi.spyOn(console, "error").mockImplementation(() => {});
    fetchMock.mockImplementation(async () => {
      throw new Error("rede");
    });
    digitar("CEP", "01001000");
    await waitFor(() => expect(erro).toHaveBeenCalled());
    expect(erro.mock.calls[0][0]).toBe("Falha ao consultar o CEP");
    expect(campo("Logradouro")).toHaveValue("");
    erro.mockRestore();
  });
});

describe("rede do convite: enviar", () => {
  it("formulário vazio: toast do primeiro erro, foco no cargo, erros visíveis e nada é criado", async () => {
    const { user } = montar();
    await enviar(user);
    expect(dobles.toast.error).toHaveBeenCalledWith("Selecione um papel.");
    expect(document.activeElement.id).toBe("invite-cargo");
    expect(
      screen.getByText("O nome completo é obrigatório."),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Selecione um nível de permissão."),
    ).toBeInTheDocument();
    expect(dobles.criar).not.toHaveBeenCalled();
  });

  it("o contador de progresso sobe com os campos válidos", async () => {
    const { user } = montar();
    expect(
      screen.getByText("0 de 9 campos obrigatórios preenchidos"),
    ).toBeInTheDocument();
    expect(screen.getByRole("progressbar")).toHaveAttribute(
      "aria-valuenow",
      "0",
    );
    await user.selectOptions(campo("Cargo na Clínica"), "medico");
    expect(
      screen.getByText("2 de 9 campos obrigatórios preenchidos"),
    ).toBeInTheDocument();
    expect(screen.getByRole("progressbar")).toHaveAttribute(
      "aria-valuenow",
      "22",
    );
  });

  it("sucesso: pede a criação com os dados limpos, avisa e chama onSuccess sem argumentos", async () => {
    const { p, user } = montar();
    await user.click(screen.getByRole("button", { name: /Endereço/ }));
    await preencher(user);
    await user.click(screen.getByRole("checkbox", { name: /Ortodontia/ }));
    await enviar(user);
    await waitFor(() => expect(p.onSuccess).toHaveBeenCalledTimes(1));
    expect(dobles.criar).toHaveBeenCalledTimes(1);
    const arg = dobles.criar.mock.calls[0][0];
    expect(Object.keys(arg).sort()).toEqual([
      "dados",
      "perfilAcessoId",
      "toast",
    ]);
    expect(arg.perfilAcessoId).toBe("clinico");
    expect(arg.toast).toBe(dobles.toast);
    expect(arg.dados).toEqual({
      nome: "Ana Silva",
      email: "ana@clinica.com",
      senha: "senhaSegura123",
      cpf: "529.982.247-25",
      dataNascimento: "1990-05-15",
      estadoCivilId: "civil",
      telefone: "+5511987654321",
      cep: null,
      logradouro: "",
      numero: "",
      complemento: "",
      bairro: "",
      cidade: "",
      uf: "",
      especialidades: ["e2"],
      roleId: "medico",
    });
    expect(p.onSuccess.mock.calls[0]).toEqual([]);
    expect(dobles.toast.success).toHaveBeenCalledWith(
      "Acesso criado com sucesso!",
    );
    expect(p.onClose).not.toHaveBeenCalled();
    expect(botaoCriar()).not.toBeDisabled();
  });

  it("o endereço digitado vai no pedido, com o CEP só em dígitos", async () => {
    const { p, user } = montar();
    await user.click(screen.getByRole("button", { name: /Endereço/ }));
    await preencher(user);
    digitar("CEP", "01310100");
    await waitFor(() => expect(campo("Logradouro")).toHaveValue("Rua A"));
    digitar("Número", "123");
    digitar("Complemento", "Sala 4");
    await enviar(user);
    await waitFor(() => expect(p.onSuccess).toHaveBeenCalled());
    expect(dobles.criar.mock.calls[0][0].dados).toMatchObject({
      cep: "01310100",
      logradouro: "Rua A",
      numero: "123",
      complemento: "Sala 4",
      bairro: "Centro",
      cidade: "Cidade B",
      uf: "SP",
    });
  });

  it("sem onSuccess o envio ainda avisa o sucesso e não quebra", async () => {
    const { user } = montar({ onSuccess: undefined });
    await preencher(user);
    await enviar(user);
    await waitFor(() =>
      expect(dobles.toast.success).toHaveBeenCalledWith(
        "Acesso criado com sucesso!",
      ),
    );
  });

  it("durante a criação o botão mostra Criando... desabilitado e um segundo envio é ignorado", async () => {
    let liberar;
    dobles.criar.mockImplementation(
      () =>
        new Promise((r) => {
          liberar = () => r({});
        }),
    );
    const { p, user } = montar();
    await preencher(user);
    await enviar(user);
    await waitFor(() => expect(botaoCriar()).toHaveTextContent("Criando..."));
    expect(botaoCriar()).toBeDisabled();
    fireEvent.submit(botaoCriar().closest("form"));
    expect(dobles.criar).toHaveBeenCalledTimes(1);
    liberar();
    await waitFor(() => expect(p.onSuccess).toHaveBeenCalledTimes(1));
    expect(botaoCriar()).toHaveTextContent("Criar acesso");
  });

  it("CPF repetido: marca o campo, foca, avisa, não conclui e o erro some ao editar o CPF", async () => {
    dobles.criar.mockResolvedValueOnce({ cpfRepetido: "CPF já existe" });
    const { p, user } = montar();
    await preencher(user);
    await enviar(user);
    await waitFor(() =>
      expect(dobles.toast.error).toHaveBeenCalledWith("CPF já existe"),
    );
    expect(campo("CPF")).toHaveAttribute("data-invalido", "true");
    expect(document.activeElement.id).toBe("invite-cpf");
    expect(p.onSuccess).not.toHaveBeenCalled();
    expect(botaoCriar()).not.toBeDisabled();
    digitar("CPF", "52998224725");
    expect(campo("CPF")).not.toHaveAttribute("data-invalido");
  });

  it("falha da criação vira rejeição solta, sem onSuccess, e o botão volta", async () => {
    dobles.criar.mockRejectedValueOnce(new Error("boom"));
    const soltas = [];
    const ouvinte = (e) => soltas.push(e?.message ?? String(e));
    globalThis.process.on("unhandledRejection", ouvinte);
    const { p, user } = montar();
    await preencher(user);
    await enviar(user);
    await waitFor(() => expect(soltas).toContain("boom"));
    globalThis.process.off("unhandledRejection", ouvinte);
    expect(p.onSuccess).not.toHaveBeenCalled();
    expect(botaoCriar()).not.toBeDisabled();
  });
});

describe("rede do convite: perfil personalizado", () => {
  async function personalizar(user) {
    await user.click(await screen.findByRole("button", { name: /^Agenda/ }));
    await user.click(
      within(
        screen.getByRole("region", { name: "Funções de Agenda" }),
      ).getByRole("checkbox", { name: "Criar Agendamento" }),
    );
  }

  it("mexer numa função e criar abre a janela de salvar perfil com nome e descrição propostos, sem criar acesso", async () => {
    const { user } = montar();
    await preencher(user);
    await personalizar(user);
    await enviar(user);
    const janela = await screen.findByRole("dialog", {
      name: "Salvar Novo Perfil de Acesso",
    });
    expect(within(janela).getByLabelText("Nome do Novo Perfil")).toHaveValue(
      "Médico Personalizado",
    );
    expect(janela).toHaveTextContent(
      "Perfil personalizado na clínica com base em Clínico (2 funções liberadas).",
    );
    expect(dobles.criar).not.toHaveBeenCalled();
  });

  it("Escape fecha só a janela de salvar perfil e depois o convite", async () => {
    const { p, user } = montar();
    await preencher(user);
    await personalizar(user);
    await enviar(user);
    await screen.findByRole("dialog", { name: "Salvar Novo Perfil de Acesso" });
    await user.keyboard("{Escape}");
    expect(
      screen.queryByRole("dialog", { name: "Salvar Novo Perfil de Acesso" }),
    ).not.toBeInTheDocument();
    expect(p.onClose).not.toHaveBeenCalled();
    await user.keyboard("{Escape}");
    expect(p.onClose).toHaveBeenCalledTimes(1);
  });

  it("confirmar o novo perfil cria o acesso com o id do perfil criado", async () => {
    fetchMock.mockImplementation(async (url, init) => {
      const rota = String(url);
      const metodo = init?.method ?? "GET";
      if (rota.includes("/permissoes") && metodo === "GET")
        return resposta([1]);
      if (rota.endsWith("/api/v1/perfis-acesso") && metodo === "POST")
        return resposta({ id: "novo-9" });
      return resposta({});
    });
    const { p, user } = montar();
    await preencher(user);
    await personalizar(user);
    await enviar(user);
    const janela = await screen.findByRole("dialog", {
      name: "Salvar Novo Perfil de Acesso",
    });
    await user.click(
      within(janela).getByRole("button", {
        name: "Salvar perfil e criar acesso",
      }),
    );
    await waitFor(() => expect(p.onSuccess).toHaveBeenCalledTimes(1));
    expect(dobles.criar.mock.calls[0][0].perfilAcessoId).toBe("novo-9");
    expect(chamadas("POST", "/api/v1/perfis-acesso")).toHaveLength(1);
    expect(
      JSON.parse(chamadas("PUT", "/novo-9/permissoes")[0][1].body),
    ).toEqual([1, 2]);
  });

  it("Restaurar volta ao modelo e avisa", async () => {
    const { user } = montar();
    await preencher(user);
    await personalizar(user);
    await user.click(screen.getByRole("button", { name: "Restaurar" }));
    expect(dobles.toast.success).toHaveBeenCalledWith(
      "Permissões restauradas para o modelo base.",
    );
    expect(
      screen.queryByRole("button", { name: "Restaurar" }),
    ).not.toBeInTheDocument();
  });
});

describe("rede do convite: janela, foco e teclado", () => {
  it("abre focando a janela e travando a rolagem; ao desmontar devolve a rolagem e o foco", () => {
    const gatilho = document.createElement("button");
    document.body.appendChild(gatilho);
    gatilho.focus();
    document.body.style.overflow = "auto";
    const { unmount } = montar();
    expect(
      screen.getByRole("dialog", { name: "Convidar pessoa" }),
    ).toHaveFocus();
    expect(document.body.style.overflow).toBe("hidden");
    unmount();
    expect(document.body.style.overflow).toBe("auto");
    expect(gatilho).toHaveFocus();
    gatilho.remove();
  });

  it("Fechar, Cancelar, o fundo e Escape chamam onClose; sem onClose não quebra", async () => {
    const { p, user } = montar();
    await user.click(screen.getByRole("button", { name: "Fechar convite" }));
    await user.click(screen.getByRole("button", { name: "Cancelar" }));
    await user.click(document.querySelector('button[aria-hidden="true"]'));
    await user.keyboard("{Escape}");
    expect(p.onClose).toHaveBeenCalledTimes(4);
    RTL.cleanup();
    const sem = montar({ onClose: undefined });
    await sem.user.keyboard("{Escape}");
    expect(
      screen.getByRole("dialog", { name: "Convidar pessoa" }),
    ).toBeInTheDocument();
  });

  it("Escape com a lista de perfis aberta fecha só a lista", async () => {
    const { p, user } = montar();
    await user.click(screen.getByRole("button", { name: "Selecionar perfil" }));
    expect(
      screen.getByRole("listbox", { name: "Perfis Disponíveis" }),
    ).toBeInTheDocument();
    await user.keyboard("{Escape}");
    expect(
      screen.queryByRole("listbox", { name: "Perfis Disponíveis" }),
    ).not.toBeInTheDocument();
    expect(p.onClose).not.toHaveBeenCalled();
  });

  it("Tab no último item volta ao primeiro e Shift+Tab no primeiro vai ao último", async () => {
    const { user } = montar();
    await user.keyboard("{Tab}");
    expect(
      screen.getByRole("button", { name: "Fechar convite" }),
    ).toHaveFocus();
    await user.keyboard("{Shift>}{Tab}{/Shift}");
    expect(screen.getByRole("button", { name: "Criar acesso" })).toHaveFocus();
    await user.keyboard("{Tab}");
    expect(
      screen.getByRole("button", { name: "Fechar convite" }),
    ).toHaveFocus();
  });
});
