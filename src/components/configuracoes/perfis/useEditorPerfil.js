// Estado e regras do editor de perfil de acesso. A casca só desenha o que este hook devolve.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { resolveApiUrl } from "../../../config/apiEnv";
import { equipeApi, getApiErrorDetail } from "../../../services/api";
import { useToast } from "../../../contexts/useToast";
import { menuParaFuncoes } from "../../layout/navGrupos";
import { conferirSenha } from "../conferirSenhaAtual";
import {
  FUNCOES_PEDEM_SENHA,
  catalogFunctionTotal,
  profileFunctionCount,
} from "../equipePrototypeUtils";
import { PRESETS_PERFIS, PROTOTYPE_ROOT_CODES } from "./catalogoModulos";
import {
  generateUniqueProfileName,
  getActiveDependentPermissions,
  getPrerequisitesForPermission,
  isProfileNameDuplicate,
  nomeFixoDoPerfil,
  profileType,
  summarizeModules,
} from "./regrasPerfil";

const VAZIO = [];
const APARECER = "AGENDA_APARECER";
// Cada base aceita só estes códigos (NIVEL_3 e NIVEL_4 não são base).
const CODIGOS_BASE = {
  PROFISSIONAL_CLINICO: ["PROFISSIONAL_CLINICO"],
  SECRETARIA: ["SECRETARIA", "NIVEL_2"],
  ADMINISTRADOR: ["ADMINISTRADOR", "NIVEL_5"],
  APOIO: ["APOIO", "NIVEL_1"],
};
// Modelos prontos que ligam "atende na agenda".
const PRESETS_QUE_ATENDEM = ["PROFISSIONAL_CLINICO", "MEDICO", "BIOMEDICO"];
const MSG_SEM_FUNCAO_COM_MEMBROS =
  "Este perfil tem membros. Deixe ao menos uma função.";
const MSG_REPETIDO = "Já existe um perfil com este nome nesta clínica.";
const SEM_GUARDA = { semGuarda: true };
const GRUPOS = [
  ["Ver", "viewing"],
  ["Fazer", "editing"],
  ["Ações sensíveis", "managing"],
];

const plural = (n, um, varios) => (n === 1 ? um : varios);
const nomeCompletoDaPessoa = (u) =>
  String(u?.nomeCompleto || u?.usuarioNome || "").trim();
const nomeDaPessoa = (u) =>
  nomeCompletoDaPessoa(u).split(/\s+/)[0] || "Pessoa sem nome";
const semAcento = (t) =>
  String(t || "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

// Quem atende na agenda: código, campo "aparece na agenda" ou "profissional" no nome.
const ehProfissional = (perfil) =>
  perfil?.codigo === "PROFISSIONAL_CLINICO" ||
  perfil?.apareceNaAgenda === true ||
  String(perfil?.nome || "")
    .toLowerCase()
    .includes("profissional");

// Mesma regra do servidor: perfil padrão é o que não tem código "CST_".
const ehPadrao = (perfil) =>
  Boolean(perfil?.codigo) && !String(perfil.codigo).startsWith("CST_");

// Módulo sem função-raiz não tem o nível "Só ver".
const semRaiz = (m) =>
  !m.permissions.some((p) => PROTOTYPE_ROOT_CODES.has(p.codigo));

const rascunhoNovo = {
  perfil: null,
  nome: "",
  descricao: "",
  ids: VAZIO,
  original: { ids: VAZIO, nome: "", descricao: "" },
};

const padraoSe = (v, padrao) => (v === undefined ? padrao : v);

export function useEditorPerfil(opcoes = {}) {
  const perfisAcesso = padraoSe(opcoes.perfisAcesso, VAZIO);
  const permissoes = padraoSe(opcoes.permissoes, VAZIO);
  const usuarios = padraoSe(opcoes.usuarios, VAZIO);
  const criarNovoNonce = padraoSe(opcoes.criarNovoNonce, 0);
  const canEdit = padraoSe(opcoes.canEdit, false);
  const { onReload, fetchHeaders, perfilParaAbrir } = opcoes;
  const { onPerfilParaAbrirConsumido, onBack, onSaved, onDirtyChange } = opcoes;
  const toast = useToast();
  const [rascunho, setRascunho] = useState(rascunhoNovo);
  const [base, setBase] = useState("BRANCO");
  const [busca, setBusca] = useState("");
  const [abertos, setAbertos] = useState({});
  const [carregando, setCarregando] = useState(false);
  const [erroCarga, setErroCarga] = useState(false);
  const [modeloVazio, setModeloVazio] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [modal, setModal] = useState(null); // "salvar" | "semFuncao" | "excluir" | null
  const [desativar, setDesativar] = useState(null);
  const [opcaoSalvar, setOpcaoSalvar] = useState("atualizar");
  const [nomeNovo, setNomeNovo] = useState("");
  const [descricaoNovo, setDescricaoNovo] = useState("");
  const [senha, setSenha] = useState("");
  const [erroExcluir, setErroExcluir] = useState("");
  const [excluindo, setExcluindo] = useState(false);

  // Só a última busca de permissões vale; as velhas são descartadas.
  const buscaAtual = useRef(0);
  const abertoPara = useRef(null);
  const nonceVisto = useRef(criarNovoNonce);
  const cb = useRef({});
  // Perfil já criado (POST ok) cuja gravação de permissões falhou: salvar de novo só repete o PUT.
  const criadoRef = useRef(null);
  useEffect(() => {
    cb.current = { onReload, onSaved, onBack, onDirtyChange, fetchHeaders };
  });

  const { perfil, nome, descricao, ids, original } = rascunho;
  const modoNovo = !perfil;
  const catalogo = permissoes;
  const aparecerId = useMemo(
    () => catalogo.find((p) => p.codigo === APARECER)?.permissaoId ?? null,
    [catalogo],
  );
  const atende = aparecerId != null && ids.includes(aparecerId);

  const chamar = useCallback(async (caminho, metodo = "GET", corpo) => {
    const headers = await cb.current.fetchHeaders?.();
    return fetch(resolveApiUrl(`/api/v1/${caminho}`), {
      method: metodo,
      credentials: "include",
      headers:
        corpo !== undefined
          ? { "Content-Type": "application/json", ...headers }
          : { ...headers },
      ...(corpo !== undefined && { body: JSON.stringify(corpo) }),
    });
  }, []);
  const lerErro = async (res) =>
    getApiErrorDetail({ body: await res.json().catch(() => null) });

  // Devolve a lista de ids, null se a busca ficou velha; lança em erro ou formato inválido.
  const buscarIds = useCallback(
    async (id) => {
      const minha = ++buscaAtual.current;
      setCarregando(true);
      setErroCarga(false);
      try {
        const res = await chamar(`perfis-acesso/${id}/permissoes`);
        const lista = res.ok ? await res.json() : null;
        if (minha !== buscaAtual.current) return null;
        if (!Array.isArray(lista)) throw new Error("formato");
        return lista;
      } catch (e) {
        if (minha !== buscaAtual.current) return null;
        setErroCarga(true);
        toast.error(
          "Erro ao buscar permissões do perfil. Tente abrir o perfil novamente.",
        );
        throw e;
      } finally {
        if (minha === buscaAtual.current) setCarregando(false);
      }
    },
    [chamar, toast],
  );

  const comAparecer = useCallback(
    (lista, profissional) =>
      profissional && aparecerId != null && !lista.includes(aparecerId)
        ? [...lista, aparecerId]
        : lista,
    [aparecerId],
  );

  const zerar = useCallback(() => {
    buscaAtual.current += 1;
    criadoRef.current = null;
    setRascunho(rascunhoNovo);
    setBase("BRANCO");
    setCarregando(false);
    setErroCarga(false);
    setModeloVazio(false);
  }, []);

  const abrir = useCallback(
    async (alvo, comoCopia) => {
      const copia = comoCopia || profileType(alvo) === "tpl";
      criadoRef.current = null;
      setModeloVazio(false);
      setBusca("");
      if (copia) {
        // D1 (mantido): modelo global abre como perfil novo já "sujo", com as permissões do original.
        setRascunho({
          ...rascunhoNovo,
          nome: `Cópia de ${alvo.nome}`,
          descricao: alvo.descricao || "",
        });
        setBase(`base:${alvo.id}`);
      } else {
        const nomeFixo = nomeFixoDoPerfil(alvo);
        const descr = alvo.descricao || "";
        setRascunho({
          perfil: alvo,
          nome: nomeFixo,
          descricao: descr,
          ids: VAZIO,
          original: { ids: VAZIO, nome: nomeFixo, descricao: descr },
        });
        setBase("BRANCO");
      }
      try {
        const lista = await buscarIds(alvo.id);
        if (lista === null) return;
        if (copia) {
          // Só modelo global vazio bloqueia o salvar.
          const vazio = lista.length === 0 && profileType(alvo) === "tpl";
          if (vazio) setModeloVazio(true);
          const ids = vazio ? lista : comAparecer(lista, ehProfissional(alvo));
          setRascunho((r) => ({ ...r, ids }));
        } else {
          const ids = comAparecer(lista, ehProfissional(alvo));
          setRascunho((r) => ({ ...r, ids, original: { ...r.original, ids } }));
        }
      } catch {
        // o erro já virou aviso e estado em buscarIds
      }
    },
    [buscarIds, comAparecer],
  );

  // Pedido do pai: "<id>" abre o perfil, "copy:<id>" abre uma cópia. Sem o perfil na lista, o pedido espera.
  useEffect(() => {
    if (!perfilParaAbrir || !canEdit || abertoPara.current === perfilParaAbrir)
      return;
    const pedido = String(perfilParaAbrir);
    const querCopia = pedido.startsWith("copy:");
    const idPedido = querCopia ? pedido.slice("copy:".length) : pedido;
    const alvo = perfisAcesso.find((p) => String(p.id) === idPedido);
    if (!alvo) return;
    abertoPara.current = perfilParaAbrir;
    if (alvo.codigo !== "DONO") abrir(alvo, querCopia);
    onPerfilParaAbrirConsumido?.();
  }, [
    perfilParaAbrir,
    canEdit,
    perfisAcesso,
    abrir,
    onPerfilParaAbrirConsumido,
  ]);

  useEffect(() => {
    if (criarNovoNonce === nonceVisto.current) return;
    nonceVisto.current = criarNovoNonce;
    if (criarNovoNonce > 0 && canEdit && !perfilParaAbrir) zerar();
  }, [criarNovoNonce, canEdit, perfilParaAbrir, zerar]);

  useEffect(() => {
    const atual = buscaAtual;
    const aberto = abertoPara;
    return () => {
      atual.current += 1;
      // StrictMode remonta com os refs: sem isto a busca invalidada acima nunca se repete.
      aberto.current = null;
    };
  }, []);

  // ---- derivados ----
  const nomeFixo = !modoNovo && ehPadrao(perfil);
  const padraoBloqueado = nomeFixo;
  const membros = useMemo(
    () =>
      modoNovo
        ? VAZIO
        : usuarios.filter(
            (u) => String(u.perfilAcessoId) === String(perfil.id),
          ),
    [modoNovo, perfil, usuarios],
  );
  const membrosAtivos = useMemo(
    () =>
      membros
        .filter((u) => u.ativo !== false)
        .map((u) => ({
          id: u.id,
          nome: nomeDaPessoa(u),
          completo: nomeCompletoDaPessoa(u),
        })),
    [membros],
  );
  const nomesMembros = membrosAtivos.map((m) => m.nome);
  const nomeRepetido = modoNovo && isProfileNameDuplicate(nome, perfisAcesso);

  const contAlteracoes = useMemo(() => {
    const antes = new Set(original.ids);
    const agora = new Set(ids);
    return (
      ids.filter((i) => !antes.has(i)).length +
      original.ids.filter((i) => !agora.has(i)).length +
      (nome.trim() !== original.nome.trim() ? 1 : 0) +
      (descricao.trim() !== original.descricao.trim() ? 1 : 0)
    );
  }, [ids, nome, descricao, original]);
  const sujo = contAlteracoes > 0;

  useEffect(() => {
    cb.current.onDirtyChange?.(sujo);
  }, [sujo]);
  useEffect(
    () => () => {
      cb.current.onDirtyChange?.(false);
    },
    [],
  );

  const totalFuncoes = catalogFunctionTotal(catalogo);
  const marcadas = profileFunctionCount(ids, catalogo);
  const textoBarra = {
    forte: modoNovo
      ? sujo
        ? `${contAlteracoes} ${plural(contAlteracoes, "alteração não salva", "alterações não salvas")}`
        : "Perfil novo"
      : sujo
        ? `${contAlteracoes} ${plural(contAlteracoes, "alteração não salva", "alterações não salvas")}`
        : "Nada para salvar",
    resto: `${marcadas} de ${totalFuncoes} funções · ${atende ? "atende na agenda" : "não atende"}`,
    membros: membrosAtivos.length
      ? ` · vale para ${membrosAtivos.length} ${plural(membrosAtivos.length, "pessoa", "pessoas")} assim que salvar`
      : "",
  };

  const resumos = useMemo(
    () => summarizeModules(catalogo, ids).filter((m) => m.tot > 0),
    [catalogo, ids],
  );
  const termo = semAcento(busca.trim());
  const modulos = useMemo(
    () =>
      resumos.map((m) => {
        const bate = (p) =>
          !termo || semAcento(`${p.nome} ${p.descricao || ""}`).includes(termo);
        const ligaJunto = (p) =>
          getPrerequisitesForPermission(p, m, catalogo)
            .map((id) => catalogo.find((c) => c.permissaoId === id))
            .filter(
              (c) =>
                c &&
                PROTOTYPE_ROOT_CODES.has(c.codigo) &&
                !ids.includes(c.permissaoId),
            )
            .map((c) => c.nome);
        const grupos = GRUPOS.map(([titulo, campo]) => ({
          titulo,
          marcadas: m[campo].filter((p) => ids.includes(p.permissaoId)).length,
          total: m[campo].length,
          funcoes: m[campo].filter(bate).map((p) => ({
            permissaoId: p.permissaoId,
            nome: p.nome,
            descricao: p.descricao || "",
            marcada: ids.includes(p.permissaoId),
            pedeSenha: FUNCOES_PEDEM_SENHA.has(p.codigo),
            ligaJunto:
              campo !== "viewing" && ids.includes(p.permissaoId)
                ? ligaJunto(p)
                : [],
          })),
        })).filter((g) => g.total > 0);
        const achou = Boolean(termo) && grupos.some((g) => g.funcoes.length);
        return {
          key: m.key,
          nome: m.name,
          descricao: m.description,
          icone: m.icon,
          semRaiz: semRaiz(m),
          niveis: [
            ["0", "Sem acesso"],
            ["1", "Só ver"],
            ...(m.editing.length ? [["2", "Ver e editar"]] : []),
            ...(m.managing.length ? [["3", "Tudo"]] : []),
          ],
          // Sem "Tudo" no módulo, tudo marcado é o nível mais alto que existe: "Ver e editar".
          nivelAtual:
            m.k === "c" ? null : m.k === "3" && !m.managing.length ? "2" : m.k,
          nivelTexto: m.t,
          contagem:
            m.has === 0
              ? "Nada liberado"
              : m.k === "c"
                ? "Personalizado"
                : `${m.has} de ${m.tot} funções`,
          aberto: Boolean(abertos[m.key]) || achou,
          grupos,
          temResultado: achou,
        };
      }),
    [resumos, termo, ids, abertos, catalogo],
  );
  const semResultadoBusca =
    Boolean(termo) && !modulos.some((m) => m.temResultado);
  const modulosVisiveis = termo
    ? modulos.filter((m) => m.temResultado)
    : modulos;

  const menu = useMemo(() => {
    const marcados = new Set(ids);
    const codigos = catalogo
      .filter((p) => marcados.has(p.permissaoId))
      .map((p) => p.codigo);
    return menuParaFuncoes(codigos).flatMap((g) => g.itens);
  }, [catalogo, ids]);

  // Uma base por tipo: o primeiro perfil da lista (clínica ou modelo) cujo código casa.
  const bases = useMemo(
    () =>
      Object.entries(CODIGOS_BASE).flatMap(([tipo, codigos]) => {
        const p = perfisAcesso.find((x) =>
          codigos.includes(String(x.codigo || "").toUpperCase()),
        );
        return p ? [{ ...p, nome: PRESETS_PERFIS[tipo].nome }] : [];
      }),
    [perfisAcesso],
  );
  // Sem nenhuma base, mostra os modelos prontos; com base, só as bases ("Em branco" é sempre da casca).
  const presets = useMemo(
    () =>
      bases.length
        ? []
        : Object.values(PRESETS_PERFIS).filter((p) => p.id !== "BRANCO"),
    [bases],
  );

  // ---- edição ----

  const mudar = (campo) => (valor) =>
    setRascunho((r) => ({ ...r, [campo]: valor }));
  const marcar = (lista) => setRascunho((r) => ({ ...r, ids: lista }));

  const definirAtende = (sim) => {
    if (aparecerId == null) return;
    if (!sim) {
      marcar(ids.filter((i) => i !== aparecerId));
      return;
    }
    // Aparecer na agenda não existe sem poder ver a agenda: liga a raiz junto.
    const ver = catalogo.find((p) => p.codigo === "AGENDA_VER")?.permissaoId;
    marcar([...new Set([...ids, aparecerId, ...(ver != null ? [ver] : [])])]);
  };

  const escolherBase = async (chave) => {
    setBase(chave);
    setModeloVazio(false);
    if (chave === "BRANCO") {
      buscaAtual.current += 1;
      setCarregando(false);
      setErroCarga(false);
      marcar(VAZIO);
      return;
    }
    if (chave.startsWith("preset:")) {
      const preset = PRESETS_PERFIS[chave.slice(7)];
      const lista = catalogo
        .filter((p) => preset.codigos.includes(p.codigo))
        .map((p) => p.permissaoId);
      const atende =
        PRESETS_QUE_ATENDEM.includes(preset.id) ||
        preset.codigos.includes(APARECER);
      marcar(
        atende
          ? comAparecer(lista, true)
          : lista.filter((i) => i !== aparecerId),
      );
      return;
    }
    const alvo = bases.find((b) => `base:${b.id}` === chave);
    try {
      const lista = await buscarIds(alvo.id);
      if (lista === null) return;
      const original = perfisAcesso.find((p) => p.id === alvo.id);
      if (lista.length === 0 && profileType(original) === "tpl") {
        setModeloVazio(true); // preserva o que já estava marcado
        return;
      }
      marcar(comAparecer(lista, ehProfissional(original)));
    } catch {
      // o erro já virou aviso e estado em buscarIds
    }
  };

  const moduloDe = (permissaoId) =>
    resumos.find((m) =>
      m.permissions.some((p) => p.permissaoId === permissaoId),
    );

  const alternarFuncao = (permissaoId) => {
    if (salvando) return;
    const modulo = moduloDe(permissaoId);
    const permissao = modulo?.permissions.find(
      (p) => p.permissaoId === permissaoId,
    );
    if (!permissao) return;
    if (!ids.includes(permissaoId)) {
      const pre = getPrerequisitesForPermission(permissao, modulo, catalogo);
      marcar([...new Set([...ids, permissaoId, ...pre])]);
      return;
    }
    const dependentes = getActiveDependentPermissions(permissao, modulo, ids);
    if (dependentes.length) {
      setDesativar({ modulo: modulo.name, permissaoId, dependentes });
      return;
    }
    marcar(ids.filter((i) => i !== permissaoId));
  };

  const confirmarDesativar = () => {
    if (!desativar) return;
    const sai = new Set([
      desativar.permissaoId,
      ...desativar.dependentes.map((p) => p.permissaoId),
    ]);
    marcar(ids.filter((i) => !sai.has(i)));
    setDesativar(null);
  };

  const definirNivel = (chaveModulo, nivel) => {
    if (salvando) return;
    const m = resumos.find((x) => x.key === chaveModulo);
    if (!m || (nivel === "1" && semRaiz(m))) return;
    const alvo = {
      0: [],
      // "Só ver" marca exatamente as raízes do módulo e desmarca as demais funções dele.
      1: m.permissions.filter((p) => PROTOTYPE_ROOT_CODES.has(p.codigo)),
      2: [...m.viewing, ...m.editing],
      3: m.permissions,
    }[nivel].map((p) => p.permissaoId);
    const doModulo = new Set(m.permissions.map((p) => p.permissaoId));
    // Na Agenda, "Sem acesso" também desliga "atende" (volta para "Não atende").
    const sai = chaveModulo === "agenda" && nivel === "0" ? aparecerId : null;
    marcar([...ids.filter((i) => !doModulo.has(i) && i !== sai), ...alvo]);
  };

  const alternarModulo = (chave) =>
    setAbertos((a) => ({ ...a, [chave]: !a[chave] }));

  // ---- salvar ----
  // Perfil padrão parte do nome fixo; o personalizado, do nome digitado agora.
  const sugestao = () =>
    generateUniqueProfileName(
      ehPadrao(perfil)
        ? nomeFixoDoPerfil(perfil)
        : nome.trim() || original.nome,
      perfisAcesso,
    );

  const abrirModalSalvar = () => {
    setOpcaoSalvar(padraoBloqueado ? "novo" : "atualizar");
    setNomeNovo(sugestao());
    setDescricaoNovo(descricao);
    setModal("salvar");
  };

  // Envia o perfil e depois as permissões. Devolve null quando já avisou o erro e a gravação para.
  const enviarPerfil = async (modo, corpoPerfil) => {
    // A cópia já criada só vale para "novo"; "atualizar" sempre mira o perfil aberto.
    const reaproveitado = modo === "novo" ? criadoRef.current : null;
    const metodo = reaproveitado || modo === "atualizar" ? "PUT" : "POST";
    const caminho =
      metodo === "POST"
        ? "perfis-acesso"
        : `perfis-acesso/${reaproveitado ? reaproveitado.id : perfil.id}`;
    const resPerfil = await chamar(caminho, metodo, corpoPerfil);
    if (!resPerfil.ok) {
      toast.error(
        (await lerErro(resPerfil)) ||
          (modo === "novo" && !reaproveitado
            ? "Erro ao criar perfil."
            : "Erro ao atualizar perfil."),
      );
      return null;
    }
    // 200/204 sem corpo não é falha: cai no perfil reaproveitado ou no aberto.
    const devolvido =
      (await resPerfil.json().catch(() => null)) ?? reaproveitado ?? perfil;
    const idGravado = devolvido?.id ?? reaproveitado?.id ?? perfil?.id;
    if (modo === "novo") criadoRef.current = { id: idGravado };
    const resPerms = await chamar(
      `perfis-acesso/${idGravado}/permissoes`,
      "PUT",
      ids,
    );
    return {
      devolvido,
      permissoesOk: resPerms.ok,
      erroPermissoes: resPerms.ok ? null : await lerErro(resPerms),
    };
  };

  const gravar = async (modo, corpoPerfil) => {
    setSalvando(true);
    let resultado = null;
    try {
      resultado = await enviarPerfil(modo, corpoPerfil);
    } catch {
      toast.error("Falha de rede ao salvar perfil.");
    } finally {
      setSalvando(false);
    }
    if (!resultado) return;
    setModal(null);
    if (resultado.permissoesOk) criadoRef.current = null;
    if (!resultado.permissoesOk) {
      toast.error(
        resultado.erroPermissoes === MSG_SEM_FUNCAO_COM_MEMBROS
          ? resultado.erroPermissoes
          : "Perfil salvo, mas houve erro ao atribuir permissões.",
      );
      await cb.current.onReload?.();
      return;
    }
    toast.success(
      modo === "novo"
        ? "Novo perfil criado com sucesso!"
        : "Perfil atualizado com sucesso!",
    );
    await cb.current.onReload?.();
    cb.current.onSaved?.(resultado.devolvido);
    cb.current.onDirtyChange?.(false);
    cb.current.onBack?.(SEM_GUARDA);
  };

  const prosseguirSalvar = () => {
    setModal(null);
    if (modoNovo)
      return gravar("novo", { nome: nome.trim(), descricao: descricao.trim() });
    if (profileType(perfil) !== "cli") {
      toast.error(
        "Modelos padrão do sistema são protegidos e não podem ser alterados diretamente.",
      );
      return undefined;
    }
    abrirModalSalvar();
    return undefined;
  };

  const salvar = () => {
    if (!canEdit || salvando) return;
    if (modoNovo && !nome.trim()) {
      toast.error("Informe o nome do perfil.");
      return;
    }
    if (nomeRepetido) {
      toast.error(MSG_REPETIDO);
      return;
    }
    if (ids.length === 0) {
      setModal("semFuncao");
      return;
    }
    prosseguirSalvar();
  };

  const nomeNovoRepetido = isProfileNameDuplicate(nomeNovo, perfisAcesso);
  const confirmarSalvar = () => {
    if (salvando) return;
    if (opcaoSalvar === "novo") {
      if (!nomeNovo.trim() || nomeNovoRepetido) return;
      gravar("novo", {
        nome: nomeNovo.trim(),
        descricao: descricaoNovo.trim(),
      });
    } else {
      // D2 (mantido): o PUT leva o nome sugerido do modal, não o nome do formulário.
      gravar("atualizar", {
        nome: nomeNovo.trim() || nome.trim(),
        descricao: descricaoNovo.trim(),
      });
    }
  };

  // ---- excluir ----
  const podeExcluir =
    canEdit &&
    !modoNovo &&
    perfil.codigo !== "DONO" &&
    perfil.padrao !== true &&
    !usuarios.some((u) => String(u.perfilAcessoId) === String(perfil.id));

  const abrirExcluir = () => {
    setSenha("");
    setErroExcluir("");
    setModal("excluir");
  };
  const fecharExcluir = () => {
    if (excluindo) return;
    setSenha("");
    setErroExcluir("");
    setModal(null);
  };

  const confirmarExcluir = async () => {
    if (!senha || excluindo) return;
    setExcluindo(true);
    setErroExcluir("");
    try {
      const conferida = await conferirSenha(senha);
      if (conferida === "errada") {
        setErroExcluir("Senha incorreta. Verifique e tente novamente.");
        return;
      }
      if (conferida !== "ok") {
        setErroExcluir(
          "Não foi possível conferir sua senha. Entre de novo e tente outra vez.",
        );
        return;
      }
      const equipe = await equipeApi.list();
      const lista = Array.isArray(equipe) ? equipe : equipe?.content || [];
      const usam = lista.filter(
        (u) => String(u.perfilAcessoId) === String(perfil.id),
      ).length;
      if (usam > 0) {
        setErroExcluir(
          `${usam} ${plural(usam, "pessoa usa", "pessoas usam")} este perfil. Troque o perfil ${plural(usam, "dela", "delas")} antes de excluir.`,
        );
        return;
      }
      const res = await chamar(`perfis-acesso/${perfil.id}`, "DELETE");
      if (!res.ok) {
        setErroExcluir(
          (await lerErro(res)) || "Não foi possível excluir o perfil.",
        );
        return;
      }
    } catch {
      setErroExcluir("Falha de rede ao excluir o perfil.");
      return;
    } finally {
      setExcluindo(false);
    }
    toast.success("Perfil excluído.");
    setModal(null);
    cb.current.onDirtyChange?.(false);
    cb.current.onBack?.(SEM_GUARDA);
    try {
      await cb.current.onReload?.();
    } catch {
      // a tela já saiu; falha ao recarregar a lista não volta ao editor
    }
  };

  const salvarDesabilitado =
    !canEdit ||
    salvando ||
    carregando ||
    erroCarga ||
    modeloVazio ||
    (!modoNovo && !sujo);

  return {
    // leitura
    modoNovo,
    perfil,
    ids,
    tituloNome: original.nome,
    nome,
    descricao,
    atende,
    nomeFixo,
    nomeRepetido,
    mensagemRepetido: MSG_REPETIDO,
    carregando,
    erroCarga,
    modeloVazio,
    campoDesabilitado: !canEdit || carregando || salvando,
    bases,
    presets,
    base,
    busca,
    modulos: modulosVisiveis,
    semResultadoBusca,
    marcadas,
    totalFuncoes,
    niveisPorModulo: resumos.map((m) => ({
      key: m.key,
      nome: m.name,
      nivel: m.t,
      k: m.k,
    })),
    menu,
    membrosAtivos,
    nomesMembros,
    temMembros: membros.length > 0,
    contAlteracoes,
    sujo,
    textoBarra,
    salvarDesabilitado,
    podeExcluir,
    salvando,
    // modais
    modal,
    fecharModal: () => !salvando && setModal(null),
    desativar,
    cancelarDesativar: () => setDesativar(null),
    confirmarDesativar,
    salvarModal: {
      opcao: opcaoSalvar,
      nomeNovo,
      descricaoNovo,
      nomeRepetido: opcaoSalvar === "novo" && nomeNovoRepetido,
      padraoBloqueado,
      membros: nomesMembros,
      trocarOpcao: (o) =>
        !salvando &&
        !(o === "atualizar" && padraoBloqueado) &&
        setOpcaoSalvar(o),
      mudarNome: setNomeNovo,
      mudarDescricao: setDescricaoNovo,
      confirmar: confirmarSalvar,
    },
    excluir: {
      senha,
      erro: erroExcluir,
      excluindo,
      mudarSenha: (v) => {
        setSenha(v);
        setErroExcluir("");
      },
      abrir: abrirExcluir,
      fechar: fecharExcluir,
      confirmar: confirmarExcluir,
    },
    // ações
    mudarNome: mudar("nome"),
    mudarDescricao: mudar("descricao"),
    mudarBusca: setBusca,
    definirAtende,
    escolherBase,
    alternarFuncao,
    definirNivel,
    alternarModulo,
    salvar,
    salvarMesmoSemFuncao: prosseguirSalvar,
    cancelar: () => cb.current.onBack?.(),
  };
}
