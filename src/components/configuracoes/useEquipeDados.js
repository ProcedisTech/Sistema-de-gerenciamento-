// Dados da lista de equipe: as cargas, as funções de cada perfil, a agenda, o modo "só o próprio
// usuário" e as gravações (acesso, desativar, opções de agenda do Dono).
import { useCallback, useEffect, useRef, useState } from "react";
import { agendasApi, equipeApi, perfilApi } from "../../services/api";
import {
  authHeadersForFetch,
  getApiErrorToastMessage,
} from "../../services/api";
import { resolveApiUrl } from "../../config/apiEnv";
import { effectiveProfilePermissions } from "./equipePrototypeUtils";
import { intervaloDaAgenda } from "./filtrosEquipe";

// A API devolve lista pura ou página `{ content: [...] }`.
const listaDe = (corpo) =>
  Array.isArray(corpo) ? corpo : (corpo?.content ?? []);

const CAMPO_DA_FUNCAO = {
  AGENDA_APARECER: "apareceNaAgenda",
  AGENDA_MULTI_VER: "agendaMultiVer",
};

const CARGAS_VAZIAS = {
  usuarios: [],
  roles: [],
  perfisAcesso: [],
  especialidadesList: [],
  permissoes: [],
};
// Ordem fixa: a resposta de cada rota entra na lista de mesma posição.
const ROTAS_DA_CARGA = [
  "/api/v1/equipe",
  "/api/v1/dimensoes/roles",
  "/api/v1/perfis-acesso",
  "/api/v1/dimensoes/especialidades",
  "/api/v1/permissoes",
];

export function useEquipeDados({
  orgId,
  canSeeConfigEquipe,
  canSeeAgenda,
  canManageUsers,
  canDeleteUsers,
  selfOnly,
  currentRoleUserId,
  roleNome,
  papel,
  apareceNaAgenda,
  hojeIso,
  periodo,
  toast,
  recarregarContextoOrg,
  onEquipeInvalidate,
  onDisponibilidadeInvalidate,
}) {
  // As cinco listas da carga ficam juntas: a tela nunca vê metade da carga nova.
  const [cargas, setCargas] = useState(CARGAS_VAZIAS);
  const { usuarios, roles, perfisAcesso, especialidadesList, permissoes } =
    cargas;
  const setUsuarios = useCallback(
    (novo) =>
      setCargas((c) => ({
        ...c,
        usuarios: typeof novo === "function" ? novo(c.usuarios) : novo,
      })),
    [],
  );
  const [permissionsByProfile, setPermissionsByProfile] = useState({});
  const [dadosAgenda, setDadosAgenda] = useState({ itens: null, erro: "" });
  const { itens: agenda, erro: agendaError } = dadosAgenda;
  const [agendaRodada, setAgendaRodada] = useState(0);
  const [estadoCarga, setEstadoCarga] = useState({ ocupado: true, erro: "" });
  const { ocupado: loading, erro: loadError } = estadoCarga;
  const [funcoesPerfil, setFuncoesPerfil] = useState({
    ocupado: false,
    erro: "",
  });
  const { ocupado: previewLoading, erro: previewError } = funcoesPerfil;
  const [selfReload, setSelfReload] = useState(0);
  const [savingOwnerAgenda, setSavingOwnerAgenda] = useState("");
  const [ownerAgendaError, setOwnerAgendaError] = useState("");

  const fetchHeaders = useCallback(
    () => authHeadersForFetch({ needsOrg: true }),
    [],
  );

  const loadData = useCallback(async () => {
    setEstadoCarga({ ocupado: true, erro: "" });
    let erro = "";
    try {
      const respostas = await Promise.all(
        ROTAS_DA_CARGA.map(async (rota) =>
          fetch(resolveApiUrl(rota), {
            headers: await fetchHeaders(),
            credentials: "include",
          }),
        ),
      );
      const falha = respostas.find((r) => !r.ok);
      if (falha) {
        const corpo = await falha.json().catch(() => ({}));
        erro =
          corpo.detail || corpo.message || "Erro ao carregar dados da equipe.";
      } else {
        const [equipe, cargos, perfis, especialidades, catalogo] = (
          await Promise.all(respostas.map((r) => r.json()))
        ).map(listaDe);
        setCargas({
          usuarios: equipe,
          roles: cargos,
          perfisAcesso: perfis,
          especialidadesList: especialidades,
          permissoes: catalogo,
        });
      }
    } catch (e) {
      erro = getApiErrorToastMessage(e, "Falha de rede ao carregar equipe.");
    }
    setEstadoCarga({ ocupado: false, erro });
  }, [fetchHeaders]);

  // StrictMode monta duas vezes: a segunda não repete a carga da mesma clínica.
  const cargaFeita = useRef("");
  useEffect(() => {
    if (!canSeeConfigEquipe) {
      cargaFeita.current = "";
      return;
    }
    const chave = String(orgId);
    if (cargaFeita.current === chave) return;
    cargaFeita.current = chave;
    loadData();
  }, [orgId, canSeeConfigEquipe, loadData]);

  // Funções de cada perfil. Refaz quando a lista de perfis ou o catálogo mudam (inclusive a cada
  // recarga); a resposta de uma rodada velha é descartada.
  const rodadaPreview = useRef(0);
  const ultimaPreview = useRef({ perfis: null, catalogo: null });
  useEffect(() => {
    if (
      ultimaPreview.current.perfis === perfisAcesso &&
      ultimaPreview.current.catalogo === permissoes
    ) {
      return;
    }
    ultimaPreview.current = { perfis: perfisAcesso, catalogo: permissoes };
    const minha = ++rodadaPreview.current;
    if (!perfisAcesso.length) {
      setFuncoesPerfil({ ocupado: false, erro: "" });
      return;
    }
    setFuncoesPerfil({ ocupado: true, erro: "" });
    const vigente = () => minha === rodadaPreview.current;
    const buscarFuncoes = async (perfil) => {
      const res = await fetch(
        resolveApiUrl(`/api/v1/perfis-acesso/${perfil.id}/permissoes`),
        {
          headers: await fetchHeaders(),
          credentials: "include",
        },
      );
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const marcadas = await res.json();
      if (!Array.isArray(marcadas)) throw new Error("Resposta inesperada.");
      return [
        perfil.id,
        effectiveProfilePermissions(perfil, marcadas, permissoes),
      ];
    };
    Promise.all(perfisAcesso.map(buscarFuncoes))
      .then((pares) => {
        if (vigente()) setPermissionsByProfile(Object.fromEntries(pares));
      })
      .then(
        () => vigente() && setFuncoesPerfil({ ocupado: false, erro: "" }),
        () => {
          if (!vigente()) return;
          setPermissionsByProfile({});
          setFuncoesPerfil({
            ocupado: false,
            erro: "Não foi possível carregar as funções dos perfis.",
          });
        },
      );
  }, [perfisAcesso, permissoes, fetchHeaders]);

  // Agenda do período; quem não vê agenda não a consulta.
  useEffect(() => {
    if (!canSeeAgenda || !hojeIso) return undefined;
    const controle = new AbortController();
    let descartada = false;
    const { inicio, fim } = intervaloDaAgenda(hojeIso, periodo);
    const guardar = (dados) => descartada || setDadosAgenda(dados);
    setDadosAgenda({ itens: null, erro: "" });
    Promise.resolve(
      agendasApi.byRange(inicio, fim, {
        excluirCancelado: true,
        signal: controle.signal,
      }),
    ).then(
      (itens) => guardar({ itens: listaDe(itens), erro: "" }),
      (e) =>
        guardar({
          itens: null,
          erro: getApiErrorToastMessage(
            e,
            "Não foi possível carregar a agenda.",
          ),
        }),
    );
    return () => {
      descartada = true;
      controle.abort();
    };
  }, [canSeeAgenda, hojeIso, periodo, agendaRodada]);

  // Sem permissão de equipe, a pessoa abre só a própria ficha, montada a partir do perfil pessoal.
  useEffect(() => {
    if (!selfOnly) return undefined;
    const controle = new AbortController();
    setEstadoCarga({ ocupado: true, erro: "" });
    perfilApi.buscar({ signal: controle.signal }).then(
      (perfil) => {
        setUsuarios([
          {
            ...perfil,
            usuarioId: perfil.id,
            id: currentRoleUserId,
            roleName: roleNome || perfil.cargoNome,
            perfilAcessoCodigo: papel,
            perfilAcessoNome: papel,
            apareceNaAgenda,
          },
        ]);
        setEstadoCarga({ ocupado: false, erro: "" });
      },
      (e) =>
        controle.signal.aborted ||
        setEstadoCarga({
          ocupado: false,
          erro: getApiErrorToastMessage(
            e,
            "Não foi possível carregar seu cadastro.",
          ),
        }),
    );
    return () => controle.abort();
  }, [
    selfOnly,
    currentRoleUserId,
    orgId,
    selfReload,
    roleNome,
    papel,
    apareceNaAgenda,
    setUsuarios,
  ]);

  const recarregarAgenda = () => setAgendaRodada((n) => n + 1);
  const tentarNovamente = () =>
    selfOnly ? setSelfReload((n) => n + 1) : loadData();

  // Troca o perfil (ou outro campo) de alguém. O erro sobe para quem chamou.
  const saveAccess = async (pessoa, mudancas) => {
    if (!canManageUsers || pessoa.perfilAcessoCodigo === "DONO") return;
    await equipeApi.update(pessoa.id, {
      ...pessoa,
      apareceNaAgenda: undefined,
      agendaMultiVer: undefined,
      nomeCompleto: pessoa.nomeCompleto || pessoa.usuarioNome,
      ...mudancas,
    });
    toast.success("Acesso atualizado.");
    await loadData();
    onEquipeInvalidate?.();
    onDisponibilidadeInvalidate?.({ scope: "role", roleUserId: pessoa.id });
  };

  const handleDeactivate = async (pessoa) => {
    if (!canDeleteUsers || String(pessoa.id) === String(currentRoleUserId))
      return;
    if (pessoa.perfilAcessoCodigo === "DONO") return;
    const nome = pessoa.nomeCompleto || pessoa.usuarioNome || "esta pessoa";
    // eslint-disable-next-line no-alert
    if (!window.confirm(`Desativar o acesso de ${nome}?`)) return;
    try {
      const res = await fetch(resolveApiUrl(`/api/v1/equipe/${pessoa.id}`), {
        method: "DELETE",
        headers: await fetchHeaders(),
        credentials: "include",
      });
      if (!res.ok) {
        const corpo = await res.json().catch(() => ({}));
        throw new Error(
          corpo.message || corpo.detail || "Erro ao desativar acesso.",
        );
      }
      toast.success("Acesso desativado com sucesso.");
      await loadData();
      onEquipeInvalidate?.();
    } catch (err) {
      toast.error(err?.message || "Erro ao desativar acesso.");
    }
  };

  // O Dono logado (as opções de agenda dele ficam na faixa do perfil Dono).
  const donoLogado =
    usuarios.find(
      (u) =>
        String(u.id) === String(currentRoleUserId) &&
        u.perfilAcessoCodigo === "DONO",
    ) || null;

  const changeOwnerAgenda = async (codigo, ligado) => {
    const funcao = permissoes.find((p) => p.codigo === codigo);
    if (!donoLogado || !canManageUsers || savingOwnerAgenda) return;
    if (previewLoading || previewError || !funcao) return;
    setSavingOwnerAgenda(codigo);
    setOwnerAgendaError("");
    try {
      await equipeApi.update(donoLogado.id, {
        usuarioId: donoLogado.usuarioId,
        roleId: donoLogado.roleId,
        [CAMPO_DA_FUNCAO[codigo]]: ligado,
      });
      setPermissionsByProfile((prev) => {
        const atuais = prev[donoLogado.perfilAcessoId] || [];
        const semEla = atuais.filter((id) => id !== funcao.permissaoId);
        return {
          ...prev,
          [donoLogado.perfilAcessoId]: ligado
            ? [...semEla, funcao.permissaoId]
            : semEla,
        };
      });
      if (codigo === "AGENDA_APARECER") {
        setUsuarios((prev) =>
          prev.map((u) =>
            u.id === donoLogado.id ? { ...u, apareceNaAgenda: ligado } : u,
          ),
        );
      }
      recarregarContextoOrg?.();
      recarregarAgenda();
      onEquipeInvalidate?.();
      onDisponibilidadeInvalidate?.({
        scope: "role",
        roleUserId: donoLogado.id,
      });
      toast.success("Opção da agenda atualizada.");
    } catch (err) {
      const mensagem = getApiErrorToastMessage(
        err,
        "Não foi possível salvar a opção da agenda.",
      );
      setOwnerAgendaError(mensagem);
      toast.error(mensagem);
    } finally {
      setSavingOwnerAgenda("");
    }
  };

  return {
    usuarios,
    setUsuarios,
    roles,
    perfisAcesso,
    especialidadesList,
    permissoes,
    permissionsByProfile,
    setPermissionsByProfile,
    agenda,
    agendaError,
    recarregarAgenda,
    loading,
    loadError,
    previewLoading,
    previewError,
    fetchHeaders,
    loadData,
    tentarNovamente,
    saveAccess,
    handleDeactivate,
    donoLogado,
    savingOwnerAgenda,
    ownerAgendaError,
    changeOwnerAgenda,
  };
}
