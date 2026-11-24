// Dados da lista de equipe: as cargas, as funções de cada perfil, a agenda, o modo "só o próprio
// usuário" e as gravações (acesso, desativar, opções de agenda do Dono).
import { useCallback, useEffect, useRef, useState } from "react";
import {
  agendasApi,
  authHeadersForFetch,
  equipeApi,
  getApiErrorToastMessage,
  perfilApi,
} from "../../services/api";
import { resolveApiUrl } from "../../config/apiEnv";
import { effectiveProfilePermissions } from "./equipePrototypeUtils";
import { intervaloDaAgenda } from "./filtrosEquipe";

// A API devolve lista pura ou página `{ content: [...] }`.
const listaDe = (corpo) => (Array.isArray(corpo) ? corpo : corpo?.content ?? []);

const CAMPO_DA_FUNCAO = { AGENDA_APARECER: "apareceNaAgenda", AGENDA_MULTI_VER: "agendaMultiVer" };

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
  const [usuarios, setUsuarios] = useState([]);
  const [roles, setRoles] = useState([]);
  const [perfisAcesso, setPerfisAcesso] = useState([]);
  const [especialidadesList, setEspecialidadesList] = useState([]);
  const [permissoes, setPermissoes] = useState([]);
  const [permissionsByProfile, setPermissionsByProfile] = useState({});
  const [agenda, setAgenda] = useState(null);
  const [agendaError, setAgendaError] = useState("");
  const [agendaReload, setAgendaReload] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState("");
  const [selfReload, setSelfReload] = useState(0);
  const [savingOwnerAgenda, setSavingOwnerAgenda] = useState("");
  const [ownerAgendaError, setOwnerAgendaError] = useState("");

  const fetchHeaders = useCallback(() => authHeadersForFetch({ needsOrg: true }), []);

  const loadData = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      const [equipeRes, rolesRes, perfisRes, especialidadesRes, permissoesRes] = await Promise.all([
        fetch(resolveApiUrl("/api/v1/equipe"), {
            headers: await fetchHeaders(),
          credentials: "include",
        }),
        fetch(resolveApiUrl("/api/v1/dimensoes/roles"), {
            headers: await fetchHeaders(),
          credentials: "include",
        }),
        fetch(resolveApiUrl("/api/v1/perfis-acesso"), {
            headers: await fetchHeaders(),
          credentials: "include",
        }),
        fetch(resolveApiUrl("/api/v1/dimensoes/especialidades"), {
            headers: await fetchHeaders(),
          credentials: "include",
        }),
        fetch(resolveApiUrl("/api/v1/permissoes"), {
            headers: await fetchHeaders(),
          credentials: "include",
        }),
      ]);
      const respostas = [equipeRes, rolesRes, perfisRes, especialidadesRes, permissoesRes];
      if (respostas.every((r) => r.ok)) {
        const [equipe, cargos, perfis, especialidades, catalogo] = await Promise.all(
          respostas.map((r) => r.json()),
        );
        // Os cinco estados trocam juntos: a tela nunca vê metade da carga nova.
        setUsuarios(listaDe(equipe));
        setRoles(listaDe(cargos));
        setPerfisAcesso(listaDe(perfis));
        setEspecialidadesList(listaDe(especialidades));
        setPermissoes(listaDe(catalogo));
      } else {
        const badRes = respostas.find((r) => !r.ok);
        const body = await badRes.json().catch(() => ({}));
        setLoadError(
          body.detail || body.message || "Erro ao carregar dados da equipe.",
        );
      }
    } catch (e) {

      setLoadError(getApiErrorToastMessage(e, "Falha de rede ao carregar equipe."));
    } finally {
      setLoading(false);
    }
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
    if (ultimaPreview.current.perfis === perfisAcesso && ultimaPreview.current.catalogo === permissoes) {
      return;
    }
    ultimaPreview.current = { perfis: perfisAcesso, catalogo: permissoes };
    const minha = ++rodadaPreview.current;
    setPreviewLoading(true);
    setPreviewError("");
    Promise.all(
      perfisAcesso.map(async (perfil) => {
        const res = await fetch(resolveApiUrl(`/api/v1/perfis-acesso/${perfil.id}/permissoes`), {
          headers: await fetchHeaders(),
          credentials: "include",
        });
        const ids = res.ok ? await res.json() : null;
        if (!Array.isArray(ids)) throw new Error("funcoes-do-perfil");
        return [perfil.id, effectiveProfilePermissions(perfil, ids, permissoes)];
      }),
    )
      .then((pares) => {
        if (minha === rodadaPreview.current) setPermissionsByProfile(Object.fromEntries(pares));
      })
      .catch(() => {
        if (minha !== rodadaPreview.current) return;
        // Um perfil com erro derruba o mapa de todos (comportamento de sempre).
        setPermissionsByProfile({});
        setPreviewError("Não foi possível carregar as funções dos perfis.");
      })
      .finally(() => {
        if (minha === rodadaPreview.current) setPreviewLoading(false);
      });
  }, [perfisAcesso, permissoes, fetchHeaders]);

  // Agenda do período (só quem pode ver agenda).
  useEffect(() => {
    if (!canSeeAgenda || !hojeIso) return undefined;
    setAgenda(null);
    setAgendaError("");
    const controller = new AbortController();
    const { inicio, fim } = intervaloDaAgenda(hojeIso, periodo);
    agendasApi
      .byRange(inicio, fim, { signal: controller.signal, excluirCancelado: true })
      .then((lista) => setAgenda(listaDe(lista)))
      .catch((err) => {
        if (controller.signal.aborted) return;
        setAgendaError(getApiErrorToastMessage(err, "Não foi possível carregar a agenda."));
      });
    return () => controller.abort();
  }, [canSeeAgenda, hojeIso, periodo, agendaReload]);

  // Só o próprio usuário: nenhuma carga da equipe, só a ficha dele a partir do perfil.
  useEffect(() => {
    if (!selfOnly) return undefined;
    const controller = new AbortController();
    setLoading(true);
    setLoadError("");
    perfilApi
      .buscar({ signal: controller.signal })
      .then((perfil) => {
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
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        setLoadError(getApiErrorToastMessage(err, "Não foi possível carregar seu cadastro."));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [selfOnly, selfReload, currentRoleUserId, roleNome, papel, apareceNaAgenda]);

  const recarregarAgenda = () => setAgendaReload((n) => n + 1);
  const tentarNovamente = () => (selfOnly ? setSelfReload((n) => n + 1) : loadData());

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
    if (!canDeleteUsers || String(pessoa.id) === String(currentRoleUserId)) return;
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
        const body = await res.json().catch(() => ({}));
        throw new Error(
          body.message || body.detail || "Erro ao desativar acesso.",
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
      (u) => String(u.id) === String(currentRoleUserId) && u.perfilAcessoCodigo === "DONO",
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
          [donoLogado.perfilAcessoId]: ligado ? [...semEla, funcao.permissaoId] : semEla,
        };
      });
      if (codigo === "AGENDA_APARECER") {
        setUsuarios((prev) =>
          prev.map((u) => (u.id === donoLogado.id ? { ...u, apareceNaAgenda: ligado } : u)),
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
      const mensagem = getApiErrorToastMessage(err, "Não foi possível salvar a opção da agenda.");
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
