import { useCallback, useEffect, useMemo, useState } from "react";
import { useOrg } from "../../contexts/OrgContext";
import { usePapel } from "../../hooks/usePapel";
import {
  agendasApi,
  getApiErrorToastMessage,
  perfilApi,
  permissoesApi,
} from "../../services/api";
import { useAgoraDaClinica } from "../hooks/useAgoraDaClinica.js";
import { ConfigCardStackSkeleton } from "../shared/ConfigPanelSkeletons";
import EquipePessoaView from "./EquipePessoaView";
import { effectiveProfilePermissions } from "./equipePrototypeUtils";

const PERFIL_PERSONALIZADO = "Perfil Personalizado";
const INTERVALO_RELOGIO_MS = 60000;
const PERIODO_INICIAL = "mes";

// Nome técnico de perfil personalizado nunca vai para a tela.
const ehPersonalizado = (nome) => /^CST_/i.test(String(nome ?? "").trim());

const doisDigitos = (n) => String(n).padStart(2, "0");

const comoLista = (resposta) =>
  Array.isArray(resposta) ? resposta : (resposta?.content ?? []);

/** Janela da agenda: do começo do período até o último dia do mês de hoje. */
function janelaDaAgenda(hojeIso, periodo) {
  const [ano, mes] = hojeIso.split("-").map(Number);
  const fim = new Date(Date.UTC(ano, mes, 0)).getUTCDate();
  let anoInicio = ano;
  let mesInicio = mes;
  if (periodo === "3m") mesInicio = mes - 2;
  if (periodo === "ano") mesInicio = 1;
  if (mesInicio < 1) {
    mesInicio += 12;
    anoInicio -= 1;
  }
  return {
    inicio: `${anoInicio}-${doisDigitos(mesInicio)}-01`,
    fim: `${ano}-${doisDigitos(mes)}-${doisDigitos(fim)}`,
  };
}

/** Pede um dado ao servidor e guarda o resultado junto com a chave de quem pediu. */
function useCarga({ ativo, chave, buscar, mensagemDeErro, aoCarregar }) {
  const [estado, setEstado] = useState(null);

  useEffect(() => {
    if (!ativo) return undefined;
    const controle = new AbortController();
    buscar(controle.signal)
      .then((resposta) => {
        if (controle.signal.aborted) return;
        setEstado({
          chave,
          dados: aoCarregar ? aoCarregar(resposta) : resposta,
        });
      })
      .catch((erro) => {
        if (controle.signal.aborted) return;
        setEstado({
          chave,
          erro: getApiErrorToastMessage(erro, mensagemDeErro),
        });
      });
    return () => controle.abort();
    // buscar/aoCarregar mudam a cada render; a chave já resume tudo o que importa.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ativo, chave]);

  // Resposta de outra clínica, outro usuário ou de uma consulta antiga não vale.
  const valido = estado?.chave === chave ? estado : null;
  return [valido, setEstado];
}

const CLASSE_ERRO = "space-y-3 rounded-xl border border-red-200 bg-red-50 p-4";
const CLASSE_TENTAR =
  "rounded-lg border border-red-300 bg-white px-3 py-1.5 text-sm font-semibold text-red-800 hover:bg-red-100";
const CLASSE_RAIZ = [
  "prototype-equipe",
  "[&_:where(input:focus-visible)]:outline",
  "[&_:where(input:focus-visible)]:outline-2",
  "[&_:where(input:focus-visible)]:outline-offset-2",
  "[&_:where(input:focus-visible)]:outline-[#00a88e]",
  "[&_button:focus-visible]:outline",
  "[&_button:focus-visible]:outline-2",
  "[&_button:focus-visible]:outline-offset-2",
  "[&_button:focus-visible]:outline-[#00a88e]",
].join(" ");

function Esqueleto() {
  return (
    <div aria-busy="true" aria-label="Carregando meu perfil" role="status">
      <ConfigCardStackSkeleton className="h-24" count={3} />
    </div>
  );
}

function ErroDoCadastro({ mensagem, aoTentar }) {
  return (
    <div className={CLASSE_ERRO} role="alert">
      <p className="text-sm font-medium text-red-800">{mensagem}</p>
      <button className={CLASSE_TENTAR} onClick={aoTentar} type="button">
        Tentar novamente
      </button>
    </div>
  );
}

export function MeuPerfilConfigPanel({
  onBackToHub,
  onDisponibilidadeInvalidate,
  onEquipeInvalidate,
  onNavigateAgenda,
  onPerfilAtualizado,
  onSelectPatient,
}) {
  const contexto = useOrg();
  const acesso = usePapel();
  const { orgId, roleUserId, papel } = contexto;
  const { canSeeAgenda, canManageUsers, canManageBloqueiosAgenda, isDono } =
    acesso;
  const { fuso, hojeIso } = useAgoraDaClinica(INTERVALO_RELOGIO_MS);

  const [periodo, setPeriodo] = useState(PERIODO_INICIAL);
  const [reload, setReload] = useState(0);
  const vinculado = Boolean(roleUserId);
  const escopo = `${orgId}:${roleUserId}`;
  const chaveCadastro = [escopo, reload].join("|");
  const chaveAgenda = [escopo, hojeIso, periodo, reload].join("|");

  const [perfilCarga, setPerfilCarga] = useCarga({
    ativo: vinculado,
    chave: chaveCadastro,
    mensagemDeErro: "Não foi possível carregar seu cadastro.",
    buscar: (signal) => perfilApi.buscar({ signal }),
  });
  const [funcoesCarga] = useCarga({
    ativo: vinculado,
    chave: chaveCadastro,
    mensagemDeErro: "Não foi possível carregar as funções.",
    buscar: (signal) => permissoesApi.list({ signal }),
    aoCarregar: comoLista,
  });
  const [agendaCarga] = useCarga({
    ativo: Boolean(canSeeAgenda && roleUserId && hojeIso),
    chave: chaveAgenda,
    mensagemDeErro: "Não foi possível carregar a agenda.",
    aoCarregar: comoLista,
    buscar: (signal) => {
      const { inicio, fim } = janelaDaAgenda(hojeIso, periodo);
      return agendasApi.byRange(inicio, fim, {
        excluirCancelado: true,
        profissionalRoleUserId: roleUserId,
        signal,
      });
    },
  });
  const tentarDeNovo = useCallback(() => setReload((n) => n + 1), []);

  const catalogo = useMemo(() => funcoesCarga?.dados ?? [], [funcoesCarga]);
  const codigosDoContexto = contexto.permissoes;
  const permissoesPerfil = useMemo(() => {
    const ids = catalogo
      .filter((funcao) => codigosDoContexto.includes(funcao.codigo))
      .map((funcao) => funcao.permissaoId);
    return effectiveProfilePermissions({ codigo: papel }, ids, catalogo);
  }, [catalogo, codigosDoContexto, papel]);

  // O cadastro do servidor manda; o contexto da organização é a reserva.
  const montarPessoa = (cadastro) => {
    const nomePerfil = cadastro.perfilAcessoNome || contexto.perfilNome;
    const cargo = cadastro.cargoNome || contexto.roleNome;
    let perfilExibido = nomePerfil;
    if (ehPersonalizado(nomePerfil)) {
      perfilExibido = ehPersonalizado(papel) ? PERFIL_PERSONALIZADO : papel;
    }
    return {
      ...cadastro,
      agendaMultiVer:
        cadastro.agendaMultiVer ??
        contexto.permissoes.includes("AGENDA_MULTI_VER"),
      apareceNaAgenda: cadastro.apareceNaAgenda ?? contexto.apareceNaAgenda,
      id: roleUserId,
      perfilAcessoCodigo: papel,
      perfilAcessoNome: perfilExibido,
      roleName: ehPersonalizado(cargo) ? "" : cargo,
      usuarioId: cadastro.id,
    };
  };
  const cadastroDoServidor = perfilCarga?.dados ?? null;
  const pessoa = cadastroDoServidor ? montarPessoa(cadastroDoServidor) : null;

  const aoAtualizarPerfil = (campos) => {
    const { id: _descartado, ...novos } = campos;
    setPerfilCarga((atual) => {
      if (atual?.chave !== chaveCadastro || !atual.dados) return atual;
      return { ...atual, dados: { ...atual.dados, ...novos } };
    });
    onPerfilAtualizado?.(novos);
  };

  if (!vinculado) return <Esqueleto />;
  if (perfilCarga?.erro) {
    const aviso = { aoTentar: tentarDeNovo, mensagem: perfilCarga.erro };
    return <ErroDoCadastro {...aviso} />;
  }
  if (!pessoa) return <Esqueleto />;

  const propsDaFicha = {
    agenda: agendaCarga?.dados ?? [],
    agendaError: agendaCarga?.erro,
    backLabel: "Configurações",
    canDeleteUsers: false,
    canManageDisponibilidade: Boolean(
      isDono || canManageUsers || canManageBloqueiosAgenda,
    ),
    canManageUsers,
    canSeeAgenda,
    canSeeConfigAuditoria: acesso.canSeeConfigAuditoria,
    fuso,
    hideBreadcrumb: !onBackToHub,
    hojeIso,
    isSelf: true,
    loadingAgenda: Boolean(canSeeAgenda && !agendaCarga),
    loadingPermissoes: !funcoesCarga,
    onBack: onBackToHub,
    onDisponibilidadeInvalidate,
    onEquipeInvalidate: () => {
      contexto.recarregarContextoOrg?.();
      if (onEquipeInvalidate) onEquipeInvalidate();
    },
    onNavigateAgenda: (alvo) =>
      onNavigateAgenda?.(alvo, { onAgendaSaved: tentarDeNovo }),
    onPerfilAtualizado: aoAtualizarPerfil,
    onPeriodoChange: setPeriodo,
    onRetryPermissoes: tentarDeNovo,
    onSelectPatient,
    orgId,
    perfil: { codigo: papel, nome: pessoa.perfilAcessoNome },
    permissoes: catalogo,
    permissoesError: funcoesCarga?.erro,
    permissoesPerfil,
    pessoa,
  };

  return (
    <div className={CLASSE_RAIZ}>
      <EquipePessoaView key={escopo} {...propsDaFicha} />
    </div>
  );
}
