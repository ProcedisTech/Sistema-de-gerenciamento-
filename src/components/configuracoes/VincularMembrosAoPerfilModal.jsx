import { useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Search, Users, X } from "lucide-react";
import { useBodyScrollLock } from "../../hooks/useBodyScrollLock";
import { useFocoPreso } from "./useFocoPreso";
import { equipeApi, getApiErrorToastMessage } from "../../services/api";
import { useToast } from "../../contexts/useToast";
import { initialsFromName } from "../../utils/agendaAvatarUtils";
import { perfilFotoDisplaySrc } from "../layout/identityDisplay";

const nomeDe = (u) => u.nomeCompleto || u.usuarioNome || "Pessoa sem nome";
const porNome = (a, b) => nomeDe(a).localeCompare(nomeDe(b), "pt-BR");

export function VincularMembrosAoPerfilModal(props) {
  const { isOpen, onClose, selectedProfile, onSuccess } = props;
  const usuarios = props.usuarios === undefined ? [] : props.usuarios;
  const perfisAcesso =
    props.perfisAcesso === undefined ? [] : props.perfisAcesso;
  const toast = useToast();
  const tituloId = useId();
  const descricaoId = useId();
  const painelRef = useRef(null);
  const [termoBusca, setTermoBusca] = useState("");
  const [gravando, setGravando] = useState(false);
  const [mensagemErro, setMensagemErro] = useState("");
  const [marcados, setMarcados] = useState(() => new Set());

  const aberto = Boolean(isOpen && selectedProfile);

  const fechar = () => {
    if (!gravando) onClose?.();
  };
  // Janela própria (portal + foco preso): Esc fecha também com o foco na busca.
  useBodyScrollLock(aberto);
  useFocoPreso(painelRef, aberto, fechar);

  // Ao fechar, a próxima abertura começa limpa (o componente continua montado no pai).
  if (!isOpen && (marcados.size > 0 || termoBusca || mensagemErro)) {
    setMarcados(new Set());
    setTermoBusca("");
    setMensagemErro("");
  }

  if (!aberto) return null;

  const nomePerfil = (id) =>
    perfisAcesso.find((p) => p.id === id)?.nome || "Sem perfil";
  const elegiveis = usuarios.filter(
    (u) => u.ativo !== false && u.perfilAcessoCodigo !== "DONO",
  );
  const jaVinculado = (u) => u.perfilAcessoId === selectedProfile.id;

  const termo = termoBusca.trim().toLowerCase();
  const filtrados = elegiveis
    .filter(
      (u) =>
        !termo ||
        [nomeDe(u), u.email, nomePerfil(u.perfilAcessoId)].some((t) =>
          String(t || "")
            .toLowerCase()
            .includes(termo),
        ),
    )
    .sort(porNome);
  const lista = [
    ...filtrados.filter((u) => !jaVinculado(u)),
    ...filtrados.filter(jaVinculado),
  ];
  const disponiveis = lista.filter((u) => !jaVinculado(u));
  const totalJaNoPerfil = elegiveis.filter(jaVinculado).length;
  const todosMarcados =
    disponiveis.length > 0 && disponiveis.every((u) => marcados.has(u.id));

  const alternar = (id) => {
    setMarcados((prev) => {
      const prox = new Set(prev);
      if (!prox.delete(id)) prox.add(id);
      return prox;
    });
  };

  const marcarTodos = () => {
    setMarcados((prev) => {
      const prox = new Set(prev);
      disponiveis.forEach((u) =>
        todosMarcados ? prox.delete(u.id) : prox.add(u.id),
      );
      return prox;
    });
  };

  const handleSalvar = async () => {
    if (gravando || marcados.size === 0) return;
    setGravando(true);
    setMensagemErro("");
    const vinculados = [];
    let primeiroErro = "";
    try {
      // Uma chamada por pessoa, em sequência, na ordem em que foram marcadas.
      for (const id of marcados) {
        const pessoa = usuarios.find((u) => u.id === id);
        if (!pessoa) continue;
        try {
          await equipeApi.update(id, {
            ...pessoa,
            apareceNaAgenda: undefined,
            agendaMultiVer: undefined,
            nomeCompleto: nomeDe(pessoa),
            perfilAcessoId: selectedProfile.id,
          });
          vinculados.push(id);
        } catch (e) {
          primeiroErro ||= `${nomeDe(pessoa)}: ${getApiErrorToastMessage(e, "Falha ao vincular")}`;
        }
      }
      // Falha parcial fecha o modal e não é mostrada: comportamento atual, mantido de propósito.
      const sucessos = vinculados.length;
      if (sucessos > 0) {
        toast.success(
          `${sucessos} ${sucessos === 1 ? "colaborador vinculado" : "colaboradores vinculados"} a ${selectedProfile.nome} com sucesso.`,
        );
        await onSuccess?.();
        onClose?.();
      } else {
        setMensagemErro(primeiroErro);
      }
    } finally {
      setGravando(false);
    }
  };

  const qtd = marcados.size;
  const rotuloAdicionar =
    qtd === 0
      ? "Adicionar ao perfil"
      : `Adicionar ${qtd} ${qtd === 1 ? "colaborador" : "colaboradores"}`;

  return createPortal(
    <div
      ref={painelRef}
      className="fixed inset-0 z-[160] grid place-items-center p-4"
    >
      <div
        className="absolute inset-0 bg-slate-900/50"
        aria-hidden="true"
        onClick={fechar}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={tituloId}
        aria-describedby={descricaoId}
        tabIndex={-1}
        data-foco-inicial=""
        className="relative flex max-h-[85vh] w-full max-w-2xl flex-col rounded-2xl bg-white shadow-2xl outline-none"
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
              <Users className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2
                id={tituloId}
                className="text-base font-semibold text-slate-900"
              >
                Adicionar Membros ao Perfil
              </h2>
              <p id={descricaoId} className="text-sm text-slate-500">
                Vincular colaboradores ao perfil {selectedProfile.nome}
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Fechar"
            onClick={fechar}
            disabled={gravando}
            className="rounded-md p-1 text-slate-500 hover:bg-slate-100 disabled:opacity-50"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex items-center justify-between gap-3 bg-slate-50 px-5 py-2 text-sm text-slate-600">
          <span>
            Colaboradores vinculados assumirão todas as permissões deste perfil.
          </span>
          {totalJaNoPerfil > 0 && (
            <span className="shrink-0 rounded-full bg-slate-200 px-2 py-0.5 text-xs font-medium">
              {totalJaNoPerfil} já no perfil
            </span>
          )}
        </div>

        <div className="px-5 pt-4">
          <div className="relative">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              value={termoBusca}
              onChange={(e) => setTermoBusca(e.target.value)}
              placeholder="Buscar por nome, e-mail ou perfil..."
              className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-9 text-sm"
            />
            {termoBusca && (
              <button
                type="button"
                aria-label="Limpar busca"
                onClick={() => setTermoBusca("")}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>
          {mensagemErro && (
            <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
              {mensagemErro}
            </p>
          )}
          {disponiveis.length > 0 && (
            <button
              type="button"
              onClick={marcarTodos}
              disabled={gravando}
              className="mt-3 text-sm font-medium text-slate-700 hover:underline disabled:opacity-50"
            >
              {todosMarcados ? "Desmarcar todos" : "Marcar todos"}
            </button>
          )}
        </div>

        <div className="min-h-[12rem] flex-1 overflow-y-auto px-5 py-3">
          {lista.length === 0 ? (
            <div className="py-10 text-center">
              <p className="font-medium text-slate-700">
                Nenhum colaborador encontrado
              </p>
              <p className="text-sm text-slate-500">
                Tente buscar por outro termo.
              </p>
            </div>
          ) : (
            <ul
              aria-label="Lista de colaboradores elegíveis"
              className="divide-y divide-slate-100"
            >
              {lista.map((u) => {
                const vinculado = jaVinculado(u);
                return (
                  <li key={u.id}>
                    <label
                      className={`flex items-center gap-3 py-2 ${vinculado ? "opacity-70" : "cursor-pointer"}`}
                    >
                      <input
                        type="checkbox"
                        aria-label={`Selecionar ${nomeDe(u)}`}
                        checked={vinculado || marcados.has(u.id)}
                        disabled={vinculado || gravando}
                        onChange={() => alternar(u.id)}
                      />
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-slate-200 text-xs font-semibold text-slate-700">
                        {u.fotoUrl ? (
                          <img
                            src={perfilFotoDisplaySrc(u.fotoUrl)}
                            alt=""
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          initialsFromName(nomeDe(u))
                        )}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="truncate font-semibold text-slate-900">
                            {nomeDe(u)}
                          </span>
                        </div>
                        <p className="truncate text-sm text-slate-500">
                          {u.email || "Sem e-mail cadastrado"}
                        </p>
                      </div>
                      <span className="shrink-0 text-xs text-slate-500">
                        {vinculado
                          ? "Já vinculado"
                          : nomePerfil(u.perfilAcessoId)}
                      </span>
                    </label>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="border-t border-slate-200 px-5 py-3">
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm text-slate-600">
              {qtd === 0
                ? "Nenhum novo membro selecionado"
                : `${qtd} ${qtd === 1 ? "selecionado" : "selecionados"}`}
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={fechar}
                disabled={gravando}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleSalvar}
                disabled={qtd === 0 || gravando}
                className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
              >
                {gravando ? "Salvando..." : rotuloAdicionar}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
