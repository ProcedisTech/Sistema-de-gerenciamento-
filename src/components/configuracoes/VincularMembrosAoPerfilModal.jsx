import { useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Search, Users, X } from "lucide-react";
import { equipeApi, getApiErrorToastMessage } from "../../services/api";
import { useBodyScrollLock } from "../../hooks/useBodyScrollLock";
import { useFocoPreso } from "./useFocoPreso";
import { useToast } from "../../contexts/useToast";
import {
  displayInitials,
  perfilFotoDisplaySrc,
} from "../layout/identityDisplay";

const SEM_NOME = "Pessoa sem nome";
const nomeExibido = (pessoa) =>
  pessoa.nomeCompleto || pessoa.usuarioNome || SEM_NOME;
const ordemAlfabetica = (a, b) =>
  nomeExibido(a).localeCompare(nomeExibido(b), "pt-BR");
const contar = (n, singular, plural) => `${n} ${n === 1 ? singular : plural}`;

function Foto({ pessoa }) {
  const src = perfilFotoDisplaySrc(pessoa.fotoUrl);
  return (
    <span className="grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-full bg-slate-200 text-xs font-semibold text-slate-700">
      {src ? (
        <img className="h-full w-full object-cover" src={src} alt="" />
      ) : (
        displayInitials(nomeExibido(pessoa))
      )}
    </span>
  );
}

function BotaoTexto({ children, ...resto }) {
  return (
    <button
      type="button"
      {...resto}
      className="mt-3 text-sm font-medium text-slate-700 hover:underline disabled:opacity-50"
    >
      {children}
    </button>
  );
}

function CampoBusca({ valor, aoDigitar }) {
  return (
    <div className="relative">
      <Search
        className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 pointer-events-none"
        aria-hidden="true"
      />
      <input
        type="text"
        placeholder="Buscar por nome, e-mail ou perfil..."
        className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-9 text-sm"
        value={valor}
        onChange={(ev) => aoDigitar(ev.target.value)}
      />
      {valor ? (
        <button
          type="button"
          aria-label="Limpar busca"
          className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-slate-500 hover:bg-slate-100"
          onClick={() => aoDigitar("")}
        >
          <X aria-hidden="true" className="h-4 w-4" />
        </button>
      ) : null}
    </div>
  );
}

function LinhaColaborador({
  pessoa,
  rotuloPerfil,
  vinculado,
  marcado,
  travado,
  aoAlternar,
}) {
  return (
    <li>
      <label
        className={
          "flex items-center gap-3 py-2 " +
          (vinculado ? "opacity-70" : "cursor-pointer")
        }
      >
        <input
          type="checkbox"
          checked={vinculado || marcado}
          disabled={vinculado || travado}
          aria-label={`Selecionar ${nomeExibido(pessoa)}`}
          onChange={aoAlternar}
        />
        <Foto pessoa={pessoa} />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold text-slate-900">
            {nomeExibido(pessoa)}
          </span>
          <span className="block truncate text-sm text-slate-500">
            {pessoa.email || "Sem e-mail cadastrado"}
          </span>
        </span>
        <span className="shrink-0 text-xs text-slate-500">
          {vinculado ? "Já vinculado" : rotuloPerfil}
        </span>
      </label>
    </li>
  );
}

export function VincularMembrosAoPerfilModal(props) {
  const { selectedProfile, isOpen, onSuccess, onClose } = props;
  const usuarios = props.usuarios === undefined ? [] : props.usuarios;
  const perfisAcesso =
    props.perfisAcesso === undefined ? [] : props.perfisAcesso;
  const idTitulo = useId();
  const idDescricao = useId();
  const raizRef = useRef(null);
  const [busca, setBusca] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");
  const [selecao, setSelecao] = useState(() => new Set());
  const toast = useToast();

  const visivel = Boolean(isOpen && selectedProfile);
  const dispensar = () => {
    if (!salvando) onClose?.();
  };
  useBodyScrollLock(visivel);
  useFocoPreso(raizRef, visivel, dispensar);

  // Ao fechar, a próxima abertura começa limpa (o componente continua montado no pai).
  if (!isOpen && (selecao.size > 0 || busca || erro)) {
    setSelecao(new Set());
    setBusca("");
    setErro("");
  }
  if (!visivel) return null;

  const perfilId = selectedProfile.id;
  const nomeDoPerfil = (id) =>
    perfisAcesso.find((perfil) => perfil.id === id)?.nome || "Sem perfil";
  const noPerfil = (pessoa) => pessoa.perfilAcessoId === perfilId;

  const candidatos = usuarios.filter(
    (pessoa) => pessoa.ativo !== false && pessoa.perfilAcessoCodigo !== "DONO",
  );
  const chave = busca.trim().toLowerCase();
  const encontrados = candidatos
    .filter((pessoa) => {
      if (!chave) return true;
      const campos = [
        nomeExibido(pessoa),
        pessoa.email,
        nomeDoPerfil(pessoa.perfilAcessoId),
      ];
      return campos.some((campo) =>
        String(campo || "")
          .toLowerCase()
          .includes(chave),
      );
    })
    .sort(ordemAlfabetica);
  const livres = encontrados.filter((pessoa) => !noPerfil(pessoa));
  const linhas = livres.concat(encontrados.filter(noPerfil));
  const jaIncluidos = candidatos.filter(noPerfil).length;
  const tudoMarcado =
    livres.length > 0 && livres.every((pessoa) => selecao.has(pessoa.id));
  const total = selecao.size;

  const alternarUm = (id) =>
    setSelecao((anterior) => {
      const copia = new Set(anterior);
      if (copia.has(id)) copia.delete(id);
      else copia.add(id);
      return copia;
    });

  const alternarLivres = () =>
    setSelecao((anterior) => {
      const copia = new Set(anterior);
      for (const pessoa of livres) {
        if (tudoMarcado) copia.delete(pessoa.id);
        else copia.add(pessoa.id);
      }
      return copia;
    });

  const salvar = async () => {
    if (salvando || total === 0) return;
    setSalvando(true);
    setErro("");
    const feitos = [];
    let primeiraFalha = "";
    try {
      // Uma chamada por pessoa, em sequência, na ordem em que foram marcadas.
      for (const id of selecao) {
        const pessoa = usuarios.find((u) => u.id === id);
        if (!pessoa) continue;
        const corpo = {
          ...pessoa,
          perfilAcessoId: perfilId,
          nomeCompleto: nomeExibido(pessoa),
          apareceNaAgenda: undefined,
          agendaMultiVer: undefined,
        };
        try {
          await equipeApi.update(id, corpo);
          feitos.push(id);
        } catch (falha) {
          if (!primeiraFalha) {
            const motivo = getApiErrorToastMessage(falha, "Falha ao vincular");
            primeiraFalha = nomeExibido(pessoa) + ": " + motivo;
          }
        }
      }
      // Falha parcial fecha o modal e não é mostrada: comportamento atual, mantido de propósito.
      if (feitos.length === 0) {
        setErro(primeiraFalha);
        return;
      }
      const quem = contar(
        feitos.length,
        "colaborador vinculado",
        "colaboradores vinculados",
      );
      toast.success(`${quem} a ${selectedProfile.nome} com sucesso.`);
      await onSuccess?.();
      onClose?.();
    } finally {
      setSalvando(false);
    }
  };

  const textoConfirmar = salvando
    ? "Salvando..."
    : total === 0
      ? "Adicionar ao perfil"
      : "Adicionar " + contar(total, "colaborador", "colaboradores");

  return createPortal(
    <div
      ref={raizRef}
      className="fixed inset-0 z-[160] grid place-items-center p-4"
    >
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-slate-900/50"
        onClick={dispensar}
      ></div>
      <section
        data-foco-inicial=""
        tabIndex={-1}
        aria-describedby={idDescricao}
        aria-labelledby={idTitulo}
        aria-modal="true"
        role="dialog"
        className="relative flex max-h-[85vh] w-full max-w-2xl flex-col rounded-2xl bg-white shadow-2xl outline-none"
      >
        <header className="flex items-start gap-3 border-b border-slate-200 px-5 py-4">
          <span className="grid h-9 w-9 place-items-center rounded-lg bg-slate-100 text-slate-600">
            <Users aria-hidden="true" className="h-5 w-5" />
          </span>
          <div className="flex-1">
            <h2
              className="text-base font-semibold leading-tight text-slate-900"
              id={idTitulo}
            >
              Adicionar Membros ao Perfil
            </h2>
            <p className="mt-0.5 text-sm text-slate-500" id={idDescricao}>
              Vincular colaboradores ao perfil {selectedProfile.nome}
            </p>
          </div>
          <button
            className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 disabled:opacity-50"
            onClick={dispensar}
            disabled={salvando}
            aria-label="Fechar"
            type="button"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </header>

        <p className="flex items-center justify-between gap-3 bg-slate-50 px-5 py-2.5 text-sm text-slate-600">
          <span className="min-w-0">
            Colaboradores vinculados assumirão todas as permissões deste perfil.
          </span>
          {jaIncluidos > 0 ? (
            <span className="shrink-0 rounded-full bg-slate-200 px-2.5 py-0.5 text-xs font-medium text-slate-700">
              {jaIncluidos} já no perfil
            </span>
          ) : null}
        </p>

        <div className="px-5 pt-4">
          <CampoBusca valor={busca} aoDigitar={setBusca} />
          {erro ? (
            <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
              {erro}
            </p>
          ) : null}
          {livres.length > 0 ? (
            <BotaoTexto disabled={salvando} onClick={alternarLivres}>
              {tudoMarcado ? "Desmarcar todos" : "Marcar todos"}
            </BotaoTexto>
          ) : null}
        </div>

        <div className="min-h-[12rem] flex-1 overflow-y-auto px-5 py-3">
          {linhas.length > 0 ? (
            <ul
              aria-label="Lista de colaboradores elegíveis"
              className="divide-y divide-slate-100"
            >
              {linhas.map((pessoa) => (
                <LinhaColaborador
                  key={pessoa.id}
                  pessoa={pessoa}
                  rotuloPerfil={nomeDoPerfil(pessoa.perfilAcessoId)}
                  vinculado={noPerfil(pessoa)}
                  marcado={selecao.has(pessoa.id)}
                  travado={salvando}
                  aoAlternar={() => alternarUm(pessoa.id)}
                />
              ))}
            </ul>
          ) : (
            <div className="py-10 text-center">
              <strong className="block font-medium text-slate-700">
                Nenhum colaborador encontrado
              </strong>
              <span className="mt-1 block text-sm text-slate-500">
                Tente buscar por outro termo.
              </span>
            </div>
          )}
        </div>

        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-5 py-3.5">
          <span className="text-sm text-slate-600">
            {total > 0
              ? contar(total, "selecionado", "selecionados")
              : "Nenhum novo membro selecionado"}
          </span>
          <span className="ml-auto flex gap-2">
            <button
              className="rounded-lg px-4 py-2 text-sm font-medium text-slate-700 ring-1 ring-slate-300 disabled:opacity-50"
              type="button"
              onClick={dispensar}
              disabled={salvando}
            >
              Cancelar
            </button>
            <button
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
              onClick={salvar}
              disabled={total === 0 || salvando}
              type="button"
            >
              {textoConfirmar}
            </button>
          </span>
        </footer>
      </section>
    </div>,
    document.body,
  );
}
