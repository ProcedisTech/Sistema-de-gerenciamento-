import { useCallback, useEffect, useMemo, useState } from "react";
import { useOrg } from "../../contexts/OrgContext";
import { usePapel } from "../../hooks/usePapel";
import { useAgoraDaClinica } from "../hooks/useAgoraDaClinica.js";
import {
  agendasApi,
  getApiErrorToastMessage,
  perfilApi,
  permissoesApi,
} from "../../services/api";
import { ConfigCardStackSkeleton } from "../shared/ConfigPanelSkeletons";
import EquipePessoaView from "./EquipePessoaView";
import { effectiveProfilePermissions } from "./equipePrototypeUtils";

const PERFIL_PERSONALIZADO = "Perfil Personalizado";

// Nome técnico de perfil personalizado nunca vai para a tela.
const ehPersonalizado = (nome) => /^CST_/i.test(String(nome ?? "").trim());

const doisDigitos = (n) => String(n).padStart(2, "0");

const comoLista = (resposta) =>
  Array.isArray(resposta) ? resposta : resposta?.content ?? [];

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
        setEstado({ chave, dados: aoCarregar ? aoCarregar(resposta) : resposta });
      })
      .catch((erro) => {
        if (controle.signal.aborted) return;
        setEstado({ chave, erro: getApiErrorToastMessage(erro, mensagemDeErro) });
      });
    return () => controle.abort();
    // buscar/aoCarregar mudam a cada render; a chave já resume tudo o que importa.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ativo, chave]);

  // Resposta de outra clínica, outro usuário ou de uma consulta antiga não vale.
  const valido = estado?.chave === chave ? estado : null;
  return [valido, setEstado];
}

export function MeuPerfilConfigPanel({
  onBackToHub,
  onPerfilAtualizado,
  onNavigateAgenda,
  onSelectPatient,
  onDisponibilidadeInvalidate,
  onEquipeInvalidate,
}) {
  const {
    orgId,
    roleUserId,
    roleNome,
    perfilNome,
    papel,
    apareceNaAgenda,
    permissoes: codigosDoContexto = [],
    recarregarContextoOrg,
  } = useOrg();
  const {
    isDono,
    canManageUsers,
    canSeeAgenda,
    canSeeConfigPerfil,
    canSeeConfigAuditoria,
    canManageBloqueiosAgenda,
  } = usePapel();
  const { hojeIso, fuso } = useAgoraDaClinica(60000);

  const [reload, setReload] = useState(0);
  const [periodo, setPeriodo] = useState("mes");

  const escopo = `${orgId}:${roleUserId}`;
  const chaveCadastro = `${escopo}|${reload}`;
  const chaveAgenda = `${escopo}|${hojeIso}|${periodo}|${reload}`;

  const [perfilCarga, setPerfilCarga] = useCarga({
    ativo: Boolean(roleUserId),
    chave: chaveCadastro,
    buscar: (signal) => perfilApi.buscar({ signal }),
    mensagemDeErro: "Não foi possível carregar seu cadastro.",
  });
  const [funcoesCarga] = useCarga({
    ativo: Boolean(roleUserId),
    chave: chaveCadastro,
    buscar: (signal) => permissoesApi.list({ signal }),
    aoCarregar: comoLista,
    mensagemDeErro: "Não foi possível carregar as funções.",
  });
  const [agendaCarga] = useCarga({
    ativo: Boolean(canSeeAgenda && roleUserId && hojeIso),
    chave: chaveAgenda,
    buscar: (signal) => {
      const { inicio, fim } = janelaDaAgenda(hojeIso, periodo);
      return agendasApi.byRange(inicio, fim, {
        signal,
        profissionalRoleUserId: roleUserId,
        excluirCancelado: true,
      });
    },
    aoCarregar: comoLista,
    mensagemDeErro: "Não foi possível carregar a agenda.",
  });

  const tentarDeNovo = useCallback(() => setReload((n) => n + 1), []);

  const catalogo = useMemo(() => funcoesCarga?.dados ?? [], [funcoesCarga]);
  const permissoesPerfil = useMemo(() => {
    const ids = catalogo
      .filter((p) => codigosDoContexto.includes(p.codigo))
      .map((p) => p.permissaoId);
    return effectiveProfilePermissions({ codigo: papel }, ids, catalogo);
  }, [catalogo, codigosDoContexto, papel]);

  const perfilDoServidor = perfilCarga?.dados ?? null;
  const pessoa = useMemo(() => {
    if (!perfilDoServidor) return null;
    const cargoBruto = perfilDoServidor.cargoNome || roleNome;
    const nomeBruto = perfilDoServidor.perfilAcessoNome || perfilNome;
    let nomeDoPerfil = nomeBruto;
    if (ehPersonalizado(nomeBruto)) {
      nomeDoPerfil = ehPersonalizado(papel) ? PERFIL_PERSONALIZADO : papel;
    }
    return {
      ...perfilDoServidor,
      id: roleUserId,
      usuarioId: perfilDoServidor.id,
      roleName: ehPersonalizado(cargoBruto) ? "" : cargoBruto,
      perfilAcessoCodigo: papel,
      perfilAcessoNome: nomeDoPerfil,
      apareceNaAgenda: perfilDoServidor.apareceNaAgenda ?? apareceNaAgenda,
      agendaMultiVer:
        perfilDoServidor.agendaMultiVer ?? codigosDoContexto.includes("AGENDA_MULTI_VER"),
    };
  }, [perfilDoServidor, roleNome, perfilNome, papel, roleUserId, apareceNaAgenda, codigosDoContexto]);

  const aoAtualizarPerfil = (campos) => {
    const novos = { ...campos };
    delete novos.id;
    setPerfilCarga((atual) =>
      atual?.chave === chaveCadastro && atual.dados
        ? { ...atual, dados: { ...atual.dados, ...novos } }
        : atual,
    );
    onPerfilAtualizado?.(novos);
  };

  const carregandoPerfil = (
    <div role="status" aria-label="Carregando meu perfil" aria-busy="true">
      <ConfigCardStackSkeleton count={3} className="h-24" />
    </div>
  );

  if (!roleUserId) return carregandoPerfil;

  if (perfilCarga?.erro) {
    return (
      <div role="alert" className="space-y-3 rounded-xl border border-red-200 bg-red-50 p-4">
        <p className="text-sm font-medium text-red-800">{perfilCarga.erro}</p>
        <button
          type="button"
          onClick={tentarDeNovo}
          className="rounded-lg border border-red-300 bg-white px-3 py-1.5 text-sm font-semibold text-red-800 hover:bg-red-100"
        >
          Tentar novamente
        </button>
      </div>
    );
  }

  if (!pessoa) return carregandoPerfil;

  return (
    <div className="prototype-equipe">
      <EquipePessoaView
        key={escopo}
        isSelf
        pessoa={pessoa}
        perfil={{ codigo: papel, nome: pessoa.perfilAcessoNome }}
        orgId={orgId}
        fuso={fuso}
        hojeIso={hojeIso}
        permissoes={catalogo}
        permissoesPerfil={permissoesPerfil}
        loadingPermissoes={!funcoesCarga}
        permissoesError={funcoesCarga?.erro}
        onRetryPermissoes={tentarDeNovo}
        agenda={agendaCarga?.dados ?? []}
        loadingAgenda={Boolean(canSeeAgenda && !agendaCarga)}
        agendaError={agendaCarga?.erro}
        onPeriodoChange={setPeriodo}
        canManageUsers={canManageUsers}
        canDeleteUsers={false}
        canSeeAgenda={canSeeAgenda}
        canSeeConfigPerfil={canSeeConfigPerfil}
        canSeeConfigAuditoria={canSeeConfigAuditoria}
        canManageDisponibilidade={Boolean(isDono || canManageUsers || canManageBloqueiosAgenda)}
        onBack={onBackToHub}
        backLabel="Configurações"
        hideBreadcrumb={!onBackToHub}
        onNavigateAgenda={(alvo) =>
          onNavigateAgenda?.(alvo, { onAgendaSaved: tentarDeNovo })
        }
        onSelectPatient={onSelectPatient}
        onDisponibilidadeInvalidate={onDisponibilidadeInvalidate}
        onEquipeInvalidate={() => {
          recarregarContextoOrg?.();
          onEquipeInvalidate?.();
        }}
        onPerfilAtualizado={aoAtualizarPerfil}
      />
    </div>
  );
}
