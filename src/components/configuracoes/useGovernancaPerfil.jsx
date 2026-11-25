/* eslint-disable react-refresh/only-export-components -- o hook e o cartão que o mostra moram juntos */
// Governança do convite: qual perfil foi escolhido, que funções ele libera e o que foi mexido a mais.
// Aqui ficam o estado (hook) e o cartão que o mostra (cartão do perfil, módulos e detalhe).
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { resolveApiUrl } from "../../config/apiEnv";
import { CODIGO_ORDER } from "./gestaoUsuariosUtils";
import {
  PROTOTYPE_OPERATIONAL_CODES,
  PROTOTYPE_ROOT_CODES,
  profileType,
  summarizeModules,
} from "./equipePrototypeUtils";
import PrototypeIcon from "./PrototypeIcon";

const ROTULOS_NIVEL = {
  sem_acesso: "Sem acesso",
  so_ver: "Somente ver",
  ver_editar: "Ver e editar",
  tudo: "Tudo",
};
const ORDEM_DOS_NIVEIS = ["sem_acesso", "so_ver", "ver_editar", "tudo"];

// Verde de destaque do convite: não existe token para ele no tema.
const VERDE_FUNDO = "bg-[#E6F6F2]";
const VERDE_TEXTO = "text-[#007F6B]";

// O contorno de foco do teclado é o mesmo em todo botão do cartão.
const FOCO =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-app-accent";

const BOTAO_CLARO = `inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-[10px] border border-slate-200 bg-white px-3 text-[12.5px] font-semibold leading-[1.45] text-slate-800 hover:border-app-accent hover:text-[#007F6B] ${FOCO}`;
const SELO =
  "inline-flex items-center rounded-full px-2 py-0.5 text-[11.5px] font-semibold leading-[1.45]";
const MINI_SELO =
  "inline-flex items-center rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold leading-[1.45] text-slate-500";
const SELO_DA_SITUACAO =
  "inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[11.5px] font-bold leading-[1.45] text-slate-500";
const TEXTO_DISCRETO = "text-xs leading-[1.45] text-slate-400";

// Cada estado de uma função na lista do módulo: aparência da linha e o texto da etiqueta.
const ESTADOS_DA_FUNCAO = {
  on: { linha: "bg-green-100 text-green-800", texto: "Liberada" },
  added: { linha: "bg-blue-100 text-blue-700", texto: "Adicionada" },
  removed: { linha: "bg-red-50 text-red-700", texto: "Removida" },
  off: { linha: "bg-slate-100 text-slate-400", texto: "Bloqueada" },
};

const ehDono = (perfil) =>
  perfil?.codigo === "DONO" ||
  String(perfil?.nome ?? "")
    .trim()
    .toLowerCase() === "dono";

/** Perfis que o convite oferece: nunca o Dono; ordem fixa por código e depois por nome; clínica à parte dos modelos. */
export function ofertaDePerfis(perfisAcesso) {
  const ordemDoCodigo = (p) => CODIGO_ORDER[p.codigo] ?? 99;
  const todos = (perfisAcesso || [])
    .filter((p) => !ehDono(p))
    .sort(
      (a, b) =>
        ordemDoCodigo(a) - ordemDoCodigo(b) ||
        String(a.nome ?? "").localeCompare(String(b.nome ?? ""), "pt-BR"),
    );
  return {
    todos,
    daClinica: todos.filter((p) => profileType(p) === "cli"),
    modelos: todos.filter((p) => profileType(p) !== "cli"),
  };
}

// Funções que só deixam ver: as de entrada, as terminadas em _VER ou com "visualizar"/"ver" no nome.
function soDeVisualizar(funcao) {
  const nome = String(funcao.nome ?? "").toLowerCase();
  return (
    PROTOTYPE_ROOT_CODES.has(funcao.codigo) ||
    String(funcao.codigo ?? "").endsWith("_VER") ||
    nome.includes("visualizar") ||
    nome.includes("ver ")
  );
}

// Quais funções de um módulo entram em cada nível dado de uma vez.
function idsDoNivel(modulo, nivel) {
  const funcoes = modulo.permissions;
  const porNivel = {
    tudo: funcoes,
    so_ver: funcoes.filter(soDeVisualizar),
    ver_editar: funcoes.filter(
      (f) => PROTOTYPE_OPERATIONAL_CODES.has(f.codigo) || soDeVisualizar(f),
    ),
  };
  return (porNivel[nivel] ?? []).map((f) => f.permissaoId);
}

export function useGovernancaPerfil({ permissoes, fetchHeaders }) {
  const [marcados, setMarcados] = useState([]);
  const [original, setOriginal] = useState([]);
  const [moduloAberto, setModuloAberto] = useState(null);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState(false);
  // Cada pedido ganha um número; resposta de pedido que não é o último é jogada fora.
  const contadorDePedidos = useRef(0);
  const ultimoPerfil = useRef("");
  const montarCabecalhos = useRef(fetchHeaders);
  useEffect(() => {
    montarCabecalhos.current = fetchHeaders;
  });

  const carregar = useCallback(async (perfilId) => {
    const meuPedido = ++contadorDePedidos.current;
    const aindaValeEstePedido = () => meuPedido === contadorDePedidos.current;
    ultimoPerfil.current = perfilId || "";
    setModuloAberto(null);
    setErro(false);
    setMarcados([]);
    setOriginal([]);
    if (!perfilId) {
      setCarregando(false);
      return;
    }
    setCarregando(true);
    try {
      const headers = await montarCabecalhos.current?.();
      const resposta = await fetch(
        resolveApiUrl(`/api/v1/perfis-acesso/${perfilId}/permissoes`),
        { credentials: "include", headers },
      );
      const ids = resposta.ok ? await resposta.json() : null;
      if (!aindaValeEstePedido()) return;
      if (!Array.isArray(ids))
        throw new Error("Permissões do perfil não vieram em lista.");
      setMarcados(ids);
      setOriginal(ids);
    } catch (e) {
      if (!aindaValeEstePedido()) return;
      console.error("Falha ao carregar as permissões do perfil", e);
      setErro(true);
    } finally {
      if (aindaValeEstePedido()) setCarregando(false);
    }
  }, []);

  const tentarDeNovo = useCallback(
    () => carregar(ultimoPerfil.current),
    [carregar],
  );

  const alternarFuncao = useCallback((id) => {
    setMarcados((lista) =>
      lista.includes(id) ? lista.filter((x) => x !== id) : [...lista, id],
    );
  }, []);

  const restaurar = useCallback(() => setMarcados([...original]), [original]);

  const alternarModulo = useCallback((chave) => {
    setModuloAberto((atual) => (atual === chave ? null : chave));
  }, []);

  const aplicarNivel = useCallback((modulo, nivel) => {
    const idsDoModulo = new Set(modulo.permissions.map((p) => p.permissaoId));
    const doNivel = idsDoNivel(modulo, nivel);
    setMarcados((lista) => [
      ...lista.filter((id) => !idsDoModulo.has(id)),
      ...doNivel,
    ]);
  }, []);

  const { adicionadas, removidas } = useMemo(() => {
    const eramMarcados = new Set(original);
    const estaoMarcados = new Set(marcados);
    return {
      adicionadas: marcados.filter((id) => !eramMarcados.has(id)).length,
      removidas: original.filter((id) => !estaoMarcados.has(id)).length,
    };
  }, [marcados, original]);

  const catalogo = permissoes || [];
  const modulos = useMemo(
    () => summarizeModules(permissoes, marcados).filter((m) => m.tot > 0),
    [permissoes, marcados],
  );
  const funcaoAgenda = useMemo(
    () =>
      (permissoes || []).find((p) => p.codigo === "AGENDA_APARECER") || null,
    [permissoes],
  );
  // O resumo do convite conta todas as funções do catálogo, inclusive aparecer na agenda.
  const liberadas = useMemo(() => {
    const doCatalogo = new Set((permissoes || []).map((p) => p.permissaoId));
    return marcados.filter((id) => doCatalogo.has(id)).length;
  }, [permissoes, marcados]);

  return {
    marcados,
    original,
    carregando,
    erro,
    moduloAberto,
    modulos,
    funcaoAgenda,
    adicionadas,
    removidas,
    customizado: adicionadas > 0 || removidas > 0,
    atendeNaAgenda:
      !!funcaoAgenda && marcados.includes(funcaoAgenda.permissaoId),
    liberadas,
    totalDoCatalogo: catalogo.length,
    recolherModulo: () => setModuloAberto(null),
    carregar,
    tentarDeNovo,
    alternarFuncao,
    alternarModulo,
    aplicarNivel,
    restaurar,
  };
}

function iconeDoPerfil(perfil) {
  if (perfil?.codigo === "DONO") return "crown";
  return profileType(perfil) === "cli" ? "bld" : "shield";
}

function situacaoDoModulo(m) {
  if (m.has === 0) return "Sem acesso";
  return m.has === m.tot ? "Completo" : "Parcial";
}

function chaveDoEstado(marcada, eraDoPerfil) {
  if (marcada) return eraDoPerfil ? "on" : "added";
  return eraDoPerfil ? "removed" : "off";
}

function Etiqueta({ children, className = "" }) {
  return <span className={`${SELO} ${className}`}>{children}</span>;
}

function LinhaDeFuncao({ funcao, marcada, eraDoPerfil, aoAlternar }) {
  const { linha, texto } =
    ESTADOS_DA_FUNCAO[chaveDoEstado(marcada, eraDoPerfil)];
  return (
    <div
      className={`flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs leading-[1.45] ${linha}`}
    >
      <label className="cursor-pointer">
        <input type="checkbox" checked={marcada} onChange={aoAlternar} />{" "}
        <span>{funcao.nome}</span>
      </label>
      <span className={MINI_SELO}>{texto}</span>
    </div>
  );
}

function DetalheDoModulo({ modulo, gov, original }) {
  const eramMarcados = new Set(original);
  return (
    <div className="px-3 pb-3">
      <div className="flex flex-col gap-2 rounded-[10px] bg-slate-50 p-2.5">
        <div
          id="module-detail"
          role="region"
          aria-label={`Funções de ${modulo.name}`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[13px] font-bold leading-[1.45] text-app-ink">
              {modulo.name}
            </span>
            <span className={SELO_DA_SITUACAO}>{situacaoDoModulo(modulo)}</span>
          </div>
          <p className={TEXTO_DISCRETO}>{modulo.description}</p>
          <div className="flex flex-wrap gap-2">
            {ORDEM_DOS_NIVEIS.map((nivel) => (
              <button
                key={nivel}
                type="button"
                className={BOTAO_CLARO}
                onClick={() => gov.aplicarNivel(modulo, nivel)}
              >
                {ROTULOS_NIVEL[nivel]}
              </button>
            ))}
          </div>
          <div className="flex flex-col gap-2.5">
            {modulo.permissions.map((p) => (
              <LinhaDeFuncao
                key={p.permissaoId}
                funcao={p}
                marcada={gov.marcados.includes(p.permissaoId)}
                eraDoPerfil={eramMarcados.has(p.permissaoId)}
                aoAlternar={() => gov.alternarFuncao(p.permissaoId)}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function ItemDoSeletor({ perfil, escolhido, aoEscolher }) {
  return (
    <button
      type="button"
      role="option"
      aria-selected={String(perfil.id) === String(escolhido)}
      className={`flex w-full cursor-pointer items-center justify-between gap-2.5 rounded-[10px] px-3 py-2.5 text-left text-sm leading-[1.45] text-app-ink hover:bg-slate-50 ${FOCO}`}
      onClick={() => aoEscolher(String(perfil.id))}
    >
      <span className="flex items-center gap-2.5">
        <span
          className={`grid size-8 shrink-0 place-items-center rounded-lg ${VERDE_FUNDO} ${VERDE_TEXTO}`}
        >
          <PrototypeIcon name={iconeDoPerfil(perfil)} />
        </span>
        <span>
          <span className="text-[13.5px] font-semibold leading-[1.45] text-app-ink">
            {perfil.nome}
          </span>
          {perfil.descricao ? (
            <span className="text-xs leading-[1.45] text-slate-500">
              {" "}
              {perfil.descricao}
            </span>
          ) : null}
        </span>
      </span>
    </button>
  );
}

function SeletorDePerfis({ oferta, escolhido, aoEscolher }) {
  return (
    <div
      data-testid="convite-seletor-perfis"
      className="absolute z-40 mt-1.5 max-h-80 w-full overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-[0_12px_32px_0_rgba(15,23,42,0.14)]"
    >
      <div className="border-b border-slate-200 px-3.5 py-2.5 text-xs font-bold leading-[1.45] text-slate-500">
        Selecione um perfil
      </div>
      <div className="p-1.5" role="listbox" aria-label="Perfis Disponíveis">
        {[...oferta.daClinica, ...oferta.modelos].map((p) => (
          <ItemDoSeletor
            key={p.id}
            perfil={p}
            escolhido={escolhido}
            aoEscolher={aoEscolher}
          />
        ))}
      </div>
    </div>
  );
}

function CartaoDoPerfilEscolhido({
  perfil,
  gov,
  sugerido,
  seletorAberto,
  aoAlternarSeletor,
  pronto,
}) {
  const clinica = profileType(perfil) === "cli";
  return (
    <div className="flex flex-col gap-2.5 rounded-[14px] border border-slate-200 bg-white p-3.5">
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 flex-auto items-center gap-3">
          <span
            className={`grid size-10 shrink-0 place-items-center rounded-[10px] ${VERDE_FUNDO} ${VERDE_TEXTO}`}
          >
            <PrototypeIcon name={iconeDoPerfil(perfil)} size="l" />
          </span>
          <div className="min-w-0">
            <div className="truncate text-[15px] font-bold leading-[1.45] text-app-ink">
              {perfil.nome}
            </div>
            {perfil.descricao ? (
              <div className="text-[12.5px] leading-[1.45] text-slate-500">
                {perfil.descricao}
              </div>
            ) : null}
          </div>
          <Etiqueta className="bg-violet-100 text-violet-700">
            {clinica ? "Perfil da sua Clínica" : "Modelo pronto · protegido"}
          </Etiqueta>
          {sugerido ? (
            <Etiqueta className="bg-violet-100 text-violet-700">
              Sugerido pelo cargo
            </Etiqueta>
          ) : null}
        </div>
        <button
          type="button"
          className={BOTAO_CLARO}
          aria-haspopup="listbox"
          aria-expanded={seletorAberto}
          onClick={aoAlternarSeletor}
        >
          <PrototypeIcon name="pen" size="s" className="shrink-0" />
          Alterar perfil
        </button>
      </div>
      {pronto ? (
        <div
          className="text-[11.5px] leading-[1.45] text-slate-500"
          role="region"
          aria-label="Resumo do perfil de acesso"
        >
          <span className="inline-grid h-5 items-center rounded-full bg-slate-100 px-[7px] text-xs font-bold leading-[1.45] text-slate-800">
            {`${gov.liberadas} / ${gov.totalDoCatalogo}`}
          </span>{" "}
          <span>funções liberadas</span>{" "}
          <Etiqueta
            className={
              gov.atendeNaAgenda
                ? `${VERDE_FUNDO} ${VERDE_TEXTO}`
                : "bg-slate-100 text-slate-500"
            }
          >
            {gov.atendeNaAgenda ? "Atende na agenda" : "Não atende na agenda"}
          </Etiqueta>
        </div>
      ) : null}
    </div>
  );
}

function CartaoSemPerfil({ seletorAberto, aoAlternarSeletor }) {
  return (
    <div className="flex flex-col gap-2.5 rounded-[14px] border border-slate-200 bg-white p-3.5">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-[10px] bg-slate-100 text-slate-500">
            <PrototypeIcon name="shield" size="l" />
          </span>
          <div>
            <div className="text-sm font-bold leading-[1.45] text-app-ink">
              Escolha um perfil para conferir o acesso desta pessoa
            </div>
            <div className="text-[12.5px] leading-[1.45] text-slate-500">
              O perfil define o que ela poderá fazer no sistema.
            </div>
          </div>
        </div>
        <button
          type="button"
          id="emptyProfileBtn"
          className={`flex min-h-9 cursor-pointer items-center gap-1.5 rounded-[10px] border border-app-accent ${VERDE_FUNDO} px-3.5 text-[13px] font-bold leading-[1.45] ${VERDE_TEXTO} ${FOCO}`}
          aria-haspopup="listbox"
          aria-expanded={seletorAberto}
          onClick={aoAlternarSeletor}
        >
          Selecionar perfil
        </button>
      </div>
    </div>
  );
}

const CAIXA_DE_AVISO =
  "rounded-xl border border-amber-300 bg-amber-50 px-3 py-2.5";
const BOTAO_DO_AVISO = `h-[30px] cursor-pointer rounded-lg border border-amber-500 bg-white px-2.5 text-xs font-semibold leading-[1.45] text-amber-800 ${FOCO}`;

function AvisoDeErro({ aoTentarDeNovo }) {
  return (
    <div className={CAIXA_DE_AVISO}>
      <div className="flex items-start gap-2.5">
        <div className="flex-1">
          <p
            role="alert"
            className="text-xs font-bold leading-[1.45] text-amber-900"
          >
            Não foi possível carregar as permissões
          </p>
        </div>
        <button
          type="button"
          className={BOTAO_DO_AVISO}
          onClick={aoTentarDeNovo}
        >
          Tentar novamente
        </button>
      </div>
    </div>
  );
}

function AvisoDePersonalizacao({ adicionadas, removidas, aoRestaurar }) {
  return (
    <div className={CAIXA_DE_AVISO}>
      <div className="flex items-start gap-2.5">
        <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-amber-200 text-amber-800">
          <PrototypeIcon name="info" size="s" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="text-xs font-bold leading-[1.45] text-amber-900">
            Você está personalizando as permissões deste colaborador
          </div>
          <div className="text-[11.5px] leading-[1.45] text-amber-800">
            Ao criar o acesso, as permissões ajustadas serão salvas em um novo
            perfil da clínica.
          </div>
          <div className="mt-2 flex items-center gap-1.5">
            {adicionadas > 0 ? (
              <Etiqueta className="gap-1 border border-slate-200 bg-blue-100 text-blue-700">
                {`+${adicionadas} adicionadas`}
              </Etiqueta>
            ) : null}
            {removidas > 0 ? (
              <Etiqueta className="gap-1 border border-slate-200 bg-red-50 text-red-700">
                {`-${removidas} desmarcadas`}
              </Etiqueta>
            ) : null}
          </div>
        </div>
        <button type="button" className={BOTAO_DO_AVISO} onClick={aoRestaurar}>
          Restaurar
        </button>
      </div>
    </div>
  );
}

function ChipDoModulo({ modulo, expandido, aoAlternar }) {
  const parcial = modulo.has > 0 && modulo.has < modulo.tot;
  return (
    <div
      className={`rounded-xl border bg-white ${parcial ? "border-amber-300" : "border-slate-200"}`}
    >
      <button
        type="button"
        className={`flex w-full cursor-pointer items-center gap-2 px-3 py-2.5 text-left text-sm leading-[1.45] text-app-ink ${FOCO}`}
        aria-expanded={expandido}
        aria-controls={expandido ? "module-detail" : undefined}
        onClick={aoAlternar}
      >
        <PrototypeIcon name={modulo.icon} />
        <span className="flex-1 text-[13px] font-semibold leading-[1.45]">
          <span>{modulo.name}</span>{" "}
          <span
            className={MINI_SELO}
          >{`${modulo.has}/${modulo.tot} liberadas`}</span>{" "}
          <span className={SELO_DA_SITUACAO}>{situacaoDoModulo(modulo)}</span>
        </span>
        <span className="text-slate-500">
          <PrototypeIcon name={expandido ? "cd" : "cr"} size="s" />
        </span>
      </button>
    </div>
  );
}

/**
 * Cartão do perfil escolhido, resumo, módulos e detalhe do módulo aberto.
 * `perfil` é o perfil escolhido (ou nulo); `sugerido` liga o selo de sugestão do cargo.
 */
export function CartaoGovernanca({
  gov,
  perfil,
  oferta,
  seletorAberto,
  sugerido,
  aoAlternarSeletor,
  aoEscolherPerfil,
  aoRestaurar,
}) {
  const { moduloAberto } = gov;
  useEffect(() => {
    if (moduloAberto) {
      document
        .getElementById("module-detail")
        ?.scrollIntoView?.({ block: "nearest" });
    }
  }, [moduloAberto]);

  const pronto = !!perfil && !gov.carregando && !gov.erro;
  const clinica = profileType(perfil) === "cli";
  const moduloDetalhado = gov.modulos.find((m) => m.key === moduloAberto);

  return (
    <div className="flex flex-col gap-3.5 rounded-2xl border border-[#CDEEE6] bg-[#F4FAF8] p-[18px] text-[14px] leading-[1.45] text-app-ink">
      <div className="relative">
        {perfil ? (
          <CartaoDoPerfilEscolhido
            perfil={perfil}
            gov={gov}
            sugerido={sugerido}
            seletorAberto={seletorAberto}
            aoAlternarSeletor={aoAlternarSeletor}
            pronto={pronto}
          />
        ) : (
          <CartaoSemPerfil
            seletorAberto={seletorAberto}
            aoAlternarSeletor={aoAlternarSeletor}
          />
        )}
        {seletorAberto ? (
          <SeletorDePerfis
            oferta={oferta}
            escolhido={perfil?.id}
            aoEscolher={aoEscolherPerfil}
          />
        ) : null}
      </div>

      {perfil && gov.carregando ? (
        <p role="status" className={TEXTO_DISCRETO}>
          Carregando funções
        </p>
      ) : null}
      {perfil && gov.erro ? (
        <AvisoDeErro aoTentarDeNovo={gov.tentarDeNovo} />
      ) : null}
      {pronto && gov.customizado ? (
        <AvisoDePersonalizacao
          adicionadas={gov.adicionadas}
          removidas={gov.removidas}
          aoRestaurar={aoRestaurar}
        />
      ) : null}

      {pronto ? (
        <div className="flex flex-col gap-2.5">
          <h4 className="text-sm font-bold leading-[1.45] text-app-ink">
            O que este perfil pode fazer
          </h4>
          <span className={`block ${TEXTO_DISCRETO}`}>
            Toque em um módulo para detalhar
          </span>
          <div
            className="grid grid-cols-1 gap-2.5 sm:grid-cols-3"
            role="group"
            aria-label="Módulos do perfil"
          >
            {gov.modulos.map((m) => (
              <ChipDoModulo
                key={m.key}
                modulo={m}
                expandido={moduloAberto === m.key}
                aoAlternar={() => gov.alternarModulo(m.key)}
              />
            ))}
          </div>
          {moduloDetalhado ? (
            <DetalheDoModulo
              modulo={moduloDetalhado}
              gov={gov}
              original={gov.original}
            />
          ) : null}
          {gov.funcaoAgenda ? (
            <div className="flex items-center gap-1.5 rounded-lg bg-slate-100 px-2 py-1 text-xs leading-[1.45] text-slate-500">
              <label className="cursor-pointer">
                <input
                  type="checkbox"
                  checked={gov.atendeNaAgenda}
                  onChange={() =>
                    gov.alternarFuncao(gov.funcaoAgenda.permissaoId)
                  }
                />{" "}
                <span>Aparecer na Agenda como Profissional</span>
              </label>
            </div>
          ) : null}
          <div className="flex items-center gap-1.5 text-xs leading-[1.45] text-slate-500">
            <PrototypeIcon name="shield-check" size="s" />
            <span>
              {clinica
                ? "Perfil da sua clínica. Personalize as permissões diretamente nos seletores acima."
                : "Modelo protegido pelo sistema. Personalize as permissões diretamente nos seletores acima."}
            </span>
          </div>
        </div>
      ) : null}
    </div>
  );
}
