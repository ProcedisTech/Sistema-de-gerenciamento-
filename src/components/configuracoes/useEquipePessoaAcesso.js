// Rascunho de acesso da ficha da pessoa: cargo, perfil e funções editados e ainda não salvos,
// a diferença contra o perfil base e tudo o que grava (cargo, acesso direto ou decisão ao
// salvar função personalizada). Sem JSX: devolve valores e ações para a aba Acesso, a barra
// Salvar acesso e os modais.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { resolveApiUrl } from "../../config/apiEnv";
import { authHeadersForFetch } from "../../services/api";
import { atualizarPermissoesDoPerfil, criarPerfilComPermissoes } from "./gestaoUsuariosUtils";
import {
  PROTOTYPE_OPERATIONAL_CODES as OPERACIONAIS,
  PROTOTYPE_ROOT_CODES as RAIZES,
  generateUniqueProfileName,
  getActiveDependentPermissions,
  getPrerequisitesForPermission,
  isProfileNameDuplicate,
  profileType,
  summarizeModules,
} from "./equipePrototypeUtils";
import { modulosComFuncao } from "./equipePessoaDados";

// Tudo o que é local da pessoa e volta ao início quando pessoa ou clínica mudam.
const UI_INICIAL = {
  cargoSalvoSucesso: false,
  expandedMatrixModuleKey: null,
  profileDropdownOpen: false,
  abertosAcesso: {},
  isAgendaRnfExpanded: false,
  showDiffPopover: false,
  showDecisao: false,
  decisaoTipo: "novo",
  decisaoNome: "",
  decisaoDescricao: "",
  decisaoErro: "",
  salvandoDecisao: false,
  confirmacaoDesativarRaiz: null,
};
const SEM_ITENS = [];
const ATRASO_FECHAR_DIFERENCA_MS = 180;

const nomeDe = (p) => p?.nomeCompleto || p?.usuarioNome || "";
const doisIds = (lista) => (lista || SEM_ITENS).join(",");

export function useEquipePessoaAcesso({
  pessoa,
  pessoas = SEM_ITENS,
  escopo,
  owner,
  canManageUsers,
  canEditPerfis,
  perfil,
  perfisAcesso = SEM_ITENS,
  permissoes = SEM_ITENS,
  permissoesPerfil = SEM_ITENS,
  effectiveIds,
  fetchHeaders,
  onSalvarAcesso,
  onPerfilCriado,
}) {
  // ---- rascunho ----------------------------------------------------------------------------
  const [draftRole, setDraftRole] = useState(pessoa.roleId || "");
  const [draftPerfil, setDraftPerfil] = useState(pessoa.perfilAcessoId || "");
  const [permissoesDoNivel, setPermissoesDoNivel] = useState(() => [...permissoesPerfil]);
  // Conjunto de funções do perfil base (o que "restaurar" devolve e contra o que se compara).
  const originalPermissoesRef = useRef([...permissoesPerfil]);
  // Cada escolha de perfil ganha um número; resposta de escolha mais antiga é descartada.
  const permissionRequest = useRef(0);
  const [loadingTemplate, setLoadingTemplate] = useState(false);
  const [permissionError, setPermissionError] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [salvandoCargo, setSalvandoCargo] = useState(false);

  const [uiBruto, setUiBruto] = useState({ escopo, ...UI_INICIAL });
  const ui = uiBruto.escopo === escopo ? uiBruto : UI_INICIAL;
  const mudarUi = useCallback(
    (parcial) =>
      setUiBruto((atual) => {
        const base = atual.escopo === escopo ? atual : UI_INICIAL;
        return { ...base, ...(typeof parcial === "function" ? parcial(base) : parcial), escopo };
      }),
    [escopo],
  );

  // Pessoa, cargo, perfil ou funções do perfil mudaram no pai: o rascunho recomeça deles.
  const chaveBase = `${pessoa.id}|${pessoa.roleId ?? ""}|${pessoa.perfilAcessoId ?? ""}|${doisIds(permissoesPerfil)}`;
  useEffect(() => {
    setDraftRole(pessoa.roleId || "");
    setDraftPerfil(pessoa.perfilAcessoId || "");
    setPermissoesDoNivel([...permissoesPerfil]);
    originalPermissoesRef.current = [...permissoesPerfil];
    setUiBruto((atual) => ({ ...atual, expandedMatrixModuleKey: null }));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a chave já resume as dependências
  }, [chaveBase]);

  // ---- perfis, módulos e diferença ---------------------------------------------------------
  const perfisOferecidos = useMemo(
    () => perfisAcesso.filter((p) => p.codigo !== "DONO"),
    [perfisAcesso],
  );
  const perfisClinica = useMemo(
    () => perfisOferecidos.filter((p) => profileType(p) === "cli"),
    [perfisOferecidos],
  );
  const perfisModelo = useMemo(
    () => perfisOferecidos.filter((p) => profileType(p) === "tpl"),
    [perfisOferecidos],
  );
  const draftPerfilObj = draftPerfil
    ? perfisAcesso.find((p) => String(p.id) === String(draftPerfil)) || perfil || null
    : null;
  const draftProfileType = profileType(draftPerfilObj);

  const matrixModules = useMemo(
    () => modulosComFuncao(summarizeModules(permissoes, owner ? effectiveIds : permissoesDoNivel), owner),
    [permissoes, owner, effectiveIds, permissoesDoNivel],
  );
  // Função -> módulo (chave, nome, ícone); função sem módulo conhecido cai em "outros".
  const permissionToModuleMap = useMemo(() => {
    const mapa = new Map();
    summarizeModules(permissoes, []).forEach((m) =>
      m.permissions.forEach((p) => mapa.set(p.permissaoId, { key: m.key, name: m.name, icon: m.icon })),
    );
    return mapa;
  }, [permissoes]);

  // Lê o perfil base direto da referência (ela muda sem renderizar sozinha): calcula a cada render.
  const original = new Set(originalPermissoesRef.current);
  const atuais = new Set(permissoesDoNivel);
  const porModulo = {};
  let adicionadas = 0;
  let desmarcadas = 0;
  permissoes.forEach((p) => {
    const estava = original.has(p.permissaoId);
    const esta = atuais.has(p.permissaoId);
    if (estava === esta) return;
    const modulo = permissionToModuleMap.get(p.permissaoId) || {
      key: "outros",
      name: "Outros",
      icon: "gear",
    };
    const bloco = (porModulo[modulo.key] ||= {
      chave: modulo.key,
      nome: modulo.name,
      icone: modulo.icon,
      adicionadas: [],
      desmarcadas: [],
    });
    if (esta) {
      bloco.adicionadas.push(p);
      adicionadas += 1;
    } else {
      bloco.desmarcadas.push(p);
      desmarcadas += 1;
    }
  });
  const diffCalculado = { total: adicionadas + desmarcadas, adicionadas, desmarcadas, porModulo };
  const isPerfilCustomizado = diffCalculado.total > 0;

  const isCargoDirty = String(draftRole) !== String(pessoa.roleId || "");
  const isAccessDirty =
    isCargoDirty || String(draftPerfil) !== String(pessoa.perfilAcessoId || "") || isPerfilCustomizado;
  // "Atende na agenda": o campo da pessoa tem prioridade; sem ele, vale a função do rascunho.
  const idAparecer = permissoes.find((p) => p.codigo === "AGENDA_APARECER")?.permissaoId;
  const perfilSelecionadoAtendeAgenda =
    pessoa.apareceNaAgenda ?? (idAparecer != null && permissoesDoNivel.includes(idAparecer));
  const membrosVinculadosAoPerfil = pessoas.filter(
    (p) => p.ativo !== false && draftPerfil && String(p.perfilAcessoId) === String(draftPerfil),
  );
  const isNomeDuplicado =
    ui.decisaoTipo === "novo" && isProfileNameDuplicate(ui.decisaoNome, perfisAcesso);

  // ---- descartar e escolher perfil ----------------------------------------------------------
  const descartarAcesso = () => {
    setDraftRole(pessoa.roleId || "");
    setDraftPerfil(pessoa.perfilAcessoId || "");
    setPermissoesDoNivel([...(permissoesPerfil || [])]);
    originalPermissoesRef.current = [...(permissoesPerfil || [])];
    permissionRequest.current++;
    setLoadingTemplate(false);
    setSaveError("");
  };
  const contagemAcesso = diffCalculado.total || 1;

  const cabecalhos = () =>
    fetchHeaders ? fetchHeaders() : authHeadersForFetch({ needsOrg: true });

  const handleSelectDraftPerfil = async (novoPerfilId) => {
    setDraftPerfil(novoPerfilId);
    mudarUi({ expandedMatrixModuleKey: null });
    const pedido = ++permissionRequest.current;
    const atual = () => pedido === permissionRequest.current;
    setPermissionError(false);
    if (!novoPerfilId) {
      setPermissoesDoNivel([]);
      originalPermissoesRef.current = [];
      return;
    }
    if (String(novoPerfilId) === String(pessoa.perfilAcessoId) && permissoesPerfil.length > 0) {
      setPermissoesDoNivel([...permissoesPerfil]);
      originalPermissoesRef.current = [...permissoesPerfil];
      return;
    }
    setLoadingTemplate(true);
    try {
      const resposta = await fetch(resolveApiUrl(`/api/v1/perfis-acesso/${novoPerfilId}/permissoes`), {
        headers: await cabecalhos(),
        credentials: "include",
      });
      const ids = resposta.ok ? await resposta.json() : null;
      if (!Array.isArray(ids)) throw new Error("Resposta inválida do servidor.");
      if (!atual()) return;
      setPermissoesDoNivel([...ids]);
      originalPermissoesRef.current = [...ids];
    } catch {
      if (atual()) setPermissionError(true);
    } finally {
      if (atual()) setLoadingTemplate(false);
    }
  };

  // ---- marcar e desmarcar funções -----------------------------------------------------------
  const moduloDaMatriz = (modulo) =>
    typeof modulo === "string" ? matrixModules.find((m) => m.key === modulo) : modulo;
  const togglePermissao = (permissaoId, modulo) => {
    const permissao = permissoes.find((p) => p.permissaoId === permissaoId);
    if (!permissao) return;
    const doModulo =
      moduloDaMatriz(modulo) ||
      matrixModules.find((m) => m.permissions.some((p) => p.permissaoId === permissaoId));
    if (permissoesDoNivel.includes(permissaoId)) {
      const dependentes = getActiveDependentPermissions(permissao, doModulo, permissoesDoNivel);
      if (dependentes.length > 0) {
        mudarUi({ confirmacaoDesativarRaiz: { modulo: doModulo, permissao, dependentes } });
        return;
      }
      setPermissoesDoNivel(permissoesDoNivel.filter((id) => id !== permissaoId));
      return;
    }
    const prerequisitos = getPrerequisitesForPermission(permissao, doModulo, permissoes);
    setPermissoesDoNivel([...new Set([...permissoesDoNivel, permissaoId, ...prerequisitos])]);
  };
  const confirmarDesativarRaiz = () => {
    const pendente = ui.confirmacaoDesativarRaiz;
    if (!pendente) return;
    const saem = new Set([
      pendente.permissao.permissaoId,
      ...pendente.dependentes.map((p) => p.permissaoId),
    ]);
    setPermissoesDoNivel(permissoesDoNivel.filter((id) => !saem.has(id)));
    mudarUi({ confirmacaoDesativarRaiz: null });
  };
  const fecharConfirmacaoRaiz = () => mudarUi({ confirmacaoDesativarRaiz: null });

  // Nível por módulo: aceita o nome ("tudo", "so_ver", "ver_editar", "sem_acesso") ou o número da tela.
  const aplicarAcessoEmLote = (modo, modulo) => {
    const alvo = moduloDaMatriz(modulo);
    if (!alvo) return;
    const doModulo = alvo.permissions || [];
    const doNivel = String(modo);
    const eVer = (p) => String(p.codigo || "").endsWith("_VER");
    const soVer = (p) => {
      const nome = String(p.nome || "").toLowerCase();
      return RAIZES.has(p.codigo) || eVer(p) || nome.includes("visualizar") || nome.includes("ver ");
    };
    let entram = [];
    if (doNivel === "tudo" || doNivel === "3") entram = doModulo;
    else if (doNivel === "so_ver" || doNivel === "1") entram = doModulo.filter(soVer);
    else if (doNivel === "ver_editar" || doNivel === "2") {
      entram = doModulo.filter((p) => OPERACIONAIS.has(p.codigo) || RAIZES.has(p.codigo) || eVer(p));
    }
    const doMesmoModulo = new Set(doModulo.map((p) => p.permissaoId));
    setPermissoesDoNivel([
      ...permissoesDoNivel.filter((id) => !doMesmoModulo.has(id)),
      ...entram.map((p) => p.permissaoId),
    ]);
  };
  const restaurarPerfilBase = () => setPermissoesDoNivel([...originalPermissoesRef.current]);

  // ---- gravar ---------------------------------------------------------------------------------
  const handleSalvarCargo = async () => {
    if (!isCargoDirty || owner || !canManageUsers || !onSalvarAcesso) return;
    setSalvandoCargo(true);
    setSaveError("");
    mudarUi({ cargoSalvoSucesso: false });
    try {
      await onSalvarAcesso(pessoa, {
        roleId: draftRole,
        perfilAcessoId: pessoa.perfilAcessoId,
      });
      mudarUi({ cargoSalvoSucesso: true });
      window.setTimeout(() => mudarUi({ cargoSalvoSucesso: false }), 3000);
    } catch (e) {
      setSaveError(e?.message || "Não foi possível salvar o cargo.");
    } finally {
      setSalvandoCargo(false);
    }
  };

  const executarSalvarAcessoDireto = async (perfilId, roleId) => {
    setSaving(true);
    setSaveError("");
    try {
      await onSalvarAcesso?.(pessoa, { roleId, perfilAcessoId: perfilId });
    } catch (e) {
      setSaveError(e?.message || "Não foi possível salvar o acesso.");
    } finally {
      setSaving(false);
    }
  };

  const handleSalvarAcessoClick = () => {
    if (!isAccessDirty || owner || !canManageUsers) return;
    if (isPerfilCustomizado && !canEditPerfis) return;
    if (isPerfilCustomizado && canEditPerfis) {
      mudarUi({
        showDecisao: true,
        decisaoTipo: draftProfileType === "cli" ? "existente" : "novo",
        decisaoNome: generateUniqueProfileName(draftPerfilObj?.nome || "Perfil", perfisAcesso),
        decisaoDescricao: "",
        decisaoErro: "",
      });
      return;
    }
    executarSalvarAcessoDireto(draftPerfil, draftRole);
  };

  const handleExecutarDecisaoSalvar = async () => {
    mudarUi({ salvandoDecisao: true, decisaoErro: "" });
    try {
      const cabecalhoDaChamada = () => cabecalhos();
      let perfilFinal = draftPerfil;
      if (ui.decisaoTipo === "existente") {
        if (draftProfileType !== "cli") {
          throw new Error(
            "Modelos prontos do sistema não podem ser alterados diretamente. Escolha a opção de criar um novo perfil.",
          );
        }
        await atualizarPermissoesDoPerfil({
          perfilId: draftPerfil,
          permissoes: permissoesDoNivel,
          fetchHeaders: cabecalhoDaChamada,
        });
      } else {
        const nomeLimpo = ui.decisaoNome.trim();
        if (!nomeLimpo) throw new Error("Informe o nome do novo perfil de acesso.");
        if (isProfileNameDuplicate(nomeLimpo, perfisAcesso)) {
          throw new Error("Já existe um perfil com este nome nesta clínica.");
        }
        const perfilNovo = await criarPerfilComPermissoes({
          nome: nomeLimpo,
          descricao: ui.decisaoDescricao.trim() || undefined,
          permissoes: permissoesDoNivel,
          fetchHeaders: cabecalhoDaChamada,
        });
        perfilFinal = perfilNovo.id;
        onPerfilCriado?.(perfilNovo);
        setDraftPerfil(perfilNovo.id);
      }
      await onSalvarAcesso?.(pessoa, { roleId: draftRole, perfilAcessoId: perfilFinal });
      originalPermissoesRef.current = [...permissoesDoNivel];
      mudarUi({ showDecisao: false });
    } catch (e) {
      mudarUi({ decisaoErro: e?.message || "Erro ao salvar alterações de acesso." });
    } finally {
      mudarUi({ salvandoDecisao: false });
    }
  };
  const fecharDecisao = () => {
    if (!ui.salvandoDecisao) mudarUi({ showDecisao: false });
  };

  // ---- popover de diferença e lista de perfis ------------------------------------------------
  const atrasoDiferenca = useRef(null);
  const limparAtrasoDiferenca = () => {
    if (atrasoDiferenca.current) window.clearTimeout(atrasoDiferenca.current);
    atrasoDiferenca.current = null;
  };
  useEffect(() => limparAtrasoDiferenca, []);
  const abrirDiffPopover = () => {
    limparAtrasoDiferenca();
    mudarUi({ showDiffPopover: true });
  };
  const fecharDiffPopover = () => {
    limparAtrasoDiferenca();
    atrasoDiferenca.current = window.setTimeout(
      () => mudarUi({ showDiffPopover: false }),
      ATRASO_FECHAR_DIFERENCA_MS,
    );
  };
  const alternarDiffPopover = () => {
    limparAtrasoDiferenca();
    mudarUi((base) => ({ showDiffPopover: !base.showDiffPopover }));
  };

  const profileDropdownRef = useRef(null);
  const dropdownAberto = ui.profileDropdownOpen;
  useEffect(() => {
    if (!dropdownAberto) return undefined;
    const aoClicar = (e) => {
      if (profileDropdownRef.current && !profileDropdownRef.current.contains(e.target)) {
        mudarUi({ profileDropdownOpen: false });
      }
    };
    document.addEventListener("mousedown", aoClicar);
    return () => document.removeEventListener("mousedown", aoClicar);
  }, [dropdownAberto, mudarUi]);

  return {
    // rascunho
    draftRole,
    setDraftRole,
    draftPerfil,
    permissoesDoNivel,
    originalPermissoesRef,
    loadingTemplate,
    permissionError,
    saving,
    saveError,
    setSaveError,
    salvandoCargo,
    cargoSalvoSucesso: ui.cargoSalvoSucesso,
    // derivados
    isCargoDirty,
    isAccessDirty,
    isPerfilCustomizado,
    diffCalculado,
    contagemAcesso,
    permissionToModuleMap,
    matrixModules,
    perfisOferecidos,
    perfisClinica,
    perfisModelo,
    draftPerfilObj,
    draftProfileType,
    perfilSelecionadoAtendeAgenda,
    // ações do rascunho
    handleSelectDraftPerfil,
    togglePermissao,
    aplicarAcessoEmLote,
    restaurarPerfilBase,
    descartarAcesso,
    confirmarDesativarRaiz,
    fecharConfirmacaoRaiz,
    confirmacaoDesativarRaiz: ui.confirmacaoDesativarRaiz,
    // gravar
    handleSalvarCargo,
    handleSalvarAcessoClick,
    executarSalvarAcessoDireto,
    // decisão ao salvar função personalizada
    showDecisao: ui.showDecisao,
    decisaoTipo: ui.decisaoTipo,
    setDecisaoTipo: (decisaoTipo) => mudarUi({ decisaoTipo }),
    decisaoNome: ui.decisaoNome,
    setDecisaoNome: (decisaoNome) => mudarUi({ decisaoNome }),
    decisaoDescricao: ui.decisaoDescricao,
    setDecisaoDescricao: (decisaoDescricao) => mudarUi({ decisaoDescricao }),
    decisaoErro: ui.decisaoErro,
    salvandoDecisao: ui.salvandoDecisao,
    isNomeDuplicado,
    membrosVinculadosAoPerfil,
    nomesDosMembros: membrosVinculadosAoPerfil.map(nomeDe),
    handleExecutarDecisaoSalvar,
    fecharDecisao,
    // estado de tela da aba Acesso
    abertosAcesso: ui.abertosAcesso,
    alternarModuloAberto: (chave) =>
      mudarUi((base) => ({ abertosAcesso: { ...base.abertosAcesso, [chave]: !base.abertosAcesso[chave] } })),
    expandedMatrixModuleKey: ui.expandedMatrixModuleKey,
    setExpandedMatrixModuleKey: (expandedMatrixModuleKey) => mudarUi({ expandedMatrixModuleKey }),
    isAgendaRnfExpanded: ui.isAgendaRnfExpanded,
    setIsAgendaRnfExpanded: (isAgendaRnfExpanded) => mudarUi({ isAgendaRnfExpanded }),
    profileDropdownOpen: ui.profileDropdownOpen,
    setProfileDropdownOpen: (profileDropdownOpen) => mudarUi({ profileDropdownOpen }),
    profileDropdownRef,
    showDiffPopover: ui.showDiffPopover,
    abrirDiffPopover,
    fecharDiffPopover,
    alternarDiffPopover,
  };
}
