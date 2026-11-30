import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, screen } from "@testing-library/react";
import { waitFor, within } from "@testing-library/react";
import { GestaoUsuariosView } from "./GestaoUsuariosView";
import { montarComRoteador } from "../../test/rotas/montarComRoteador.jsx";

const montar = (props, caminho = "/equipe") =>
  montarComRoteador(<GestaoUsuariosView {...props} />, { caminho });

// Estado que os falsos leem: o que cada teste muda antes de montar a tela.
const mocks = vi.hoisted(() => ({
  access: {},
  logadoId: "owner",
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
  update: vi.fn(),
  buscarPerfil: vi.fn(),
  recarregarContexto: vi.fn(),
  porPeriodo: vi.fn(),
}));
vi.mock("../../hooks/usePapel", async (importOriginal) => ({
  ...(await importOriginal()), // papelDe real: o menu da janela Atribuir perfil o usa
  usePapel: () => mocks.access,
}));
vi.mock("../../contexts/useToast.js", () => ({ useToast: () => mocks.toast }));
vi.mock("../../contexts/OrgContext", () => ({
  useOrg: () => ({
    roleUserId: mocks.logadoId,
    recarregarContextoOrg: mocks.recarregarContexto,
  }),
}));
const RELOGIO_FIXO = { fuso: "America/Sao_Paulo", hojeIso: "2026-10-04" };
vi.mock("../hooks/useAgoraDaClinica.js", () => ({
  useAgoraDaClinica: () => RELOGIO_FIXO,
}));
vi.mock("../../services/api", () => ({
  authHeadersForFetch: () => Promise.resolve({}),
  getApiErrorToastMessage: (erro, padrao) => (erro && erro.message) || padrao,
  agendasApi: { byRange: (...args) => mocks.porPeriodo(...args) },
  equipeApi: { update: (...args) => mocks.update(...args) },
  perfilApi: { buscar: (...args) => mocks.buscarPerfil(...args) },
}));
vi.mock("./InviteModal", () => ({
  InviteModal: ({ onClose }) => (
    <div role="dialog" aria-label="Convidar pessoa">
      <button type="button" onClick={onClose}>
        Fechar convite
      </button>
    </div>
  ),
}));
vi.mock("./AuditoriaView", () => ({
  AuditoriaView: () => <div>Auditoria: clínica</div>,
}));
vi.mock("./GestaoPerfisTab", () => ({
  GestaoPerfisTab: ({ criarNovoNonce, onBack }) => (
    <div>
      <p>Editor de perfis: {criarNovoNonce}</p>
      <button type="button" onClick={() => onBack()}>
        Voltar à equipe
      </button>
    </div>
  ),
}));
// A ficha da pessoa é de outro lote: o falso mostra só o que a lista repassa e testa.
vi.mock("./EquipePessoaView", async () => {
  const { useState } = await import("react");
  return {
    default: function FichaSimulada(props) {
      const [painel, setPainel] = useState(null);
      const { pessoa, permissoes, permissoesPerfil } = props;
      const abrir = (nome) => () => setPainel(nome);
      const textoDoPainel = {
        historico: `Auditoria: ${pessoa.id}`,
        acesso: `${permissoesPerfil.length} de ${permissoes.length} funções habilitadas`,
      }[painel];
      return (
        <section>
          <h2>{pessoa.nomeCompleto}</h2>
          <button type="button" onClick={() => props.onBack()}>
            Voltar da pessoa
          </button>
          {props.isSelf ? (
            <button
              type="button"
              onClick={() =>
                props.onPerfilAtualizado({
                  nomeCompleto: "Nome atualizado",
                  fotoUrl: "foto-nova.png",
                })
              }
            >
              Cadastro pessoal
            </button>
          ) : null}
          {props.canSeeConfigAuditoria ? (
            <button type="button" onClick={abrir("historico")}>
              Histórico
            </button>
          ) : null}
          <button type="button" onClick={abrir("acesso")}>
            Acesso
          </button>
          {props.canManageUsers ? (
            <button type="button">Editar pessoa</button>
          ) : null}
          {props.canDeleteUsers && props.perfil?.codigo !== "DONO" ? (
            <button type="button">Desativar acesso</button>
          ) : null}
          {textoDoPainel ? <p>{textoDoPainel}</p> : null}
        </section>
      );
    },
  };
});

const CHAVE = "procedi_pinned_profiles_undefined";
const perfis = [
  { id: "dono", nome: "Dono", codigo: "DONO" },
  { id: "clin", nome: "Profissional Clínico" },
];
const nomesBarra = () =>
  within(screen.getByTestId("chips-perfis"))
    .getAllByTestId("nome-chip")
    .map((n) => n.textContent);

beforeEach(() => {
  mocks.access = {
    isDono: true,
    canSeeConfigEquipe: true,
    canManageUsers: true,
    canSeeConfigPerfil: true,
    canSeeAgenda: true,
  };
  mocks.logadoId = "owner";
  mocks.porPeriodo.mockReset().mockResolvedValue([]);
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url) => {
      const u = String(url);
      if (/\/perfis-acesso\/[^/]+\/permissoes$/.test(u))
        return { ok: true, json: async () => [] };
      if (u.endsWith("/perfis-acesso"))
        return { ok: true, json: async () => perfis };
      return { ok: true, json: async () => [] };
    }),
  );
});

afterEach(() => {
  cleanup();
  localStorage.removeItem(CHAVE);
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

// Ordem observável: no instante em que a barra aparece filtrada, o navegador já está podado?
it("fixados guardados: a poda grava junto da barra filtrada, uma única vez", async () => {
  localStorage.setItem(CHAVE, JSON.stringify(["clin", "apagado"]));
  const gravacoes = [];
  const setItem = Storage.prototype.setItem;
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(function (k, v) {
    if (k === CHAVE) gravacoes.push(v);
    return setItem.call(this, k, v);
  });
  let naBarra = null;
  const olho = new MutationObserver(() => {
    if (naBarra) return;
    const chips = document.querySelector('[data-testid="chips-perfis"]');
    if (!chips) return;
    const nomes = [...chips.querySelectorAll('[data-testid="nome-chip"]')].map(
      (n) => n.textContent,
    );
    if (nomes.join("|") === "Toda a equipe|Profissional Clínico")
      naBarra = {
        guardado: localStorage.getItem(CHAVE),
        gravacoes: gravacoes.length,
      };
  });
  olho.observe(document.body, {
    childList: true,
    subtree: true,
    characterData: true,
  });
  montar();
  await waitFor(() =>
    expect(nomesBarra()).toEqual(["Toda a equipe", "Profissional Clínico"]),
  );
  olho.disconnect();
  await new Promise((r) => setTimeout(r, 50));
  const relato = { naBarra, gravacoes, final: localStorage.getItem(CHAVE) };
  expect(relato.final).toBe(JSON.stringify(["clin"]));
  expect(gravacoes).toEqual([JSON.stringify(["clin"])]);
  expect(naBarra).toEqual({ guardado: JSON.stringify(["clin"]), gravacoes: 1 });
});
