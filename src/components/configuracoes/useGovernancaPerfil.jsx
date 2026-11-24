/* eslint-disable react-refresh/only-export-components -- o hook e o cartão que o mostra moram juntos */
// Governança do convite: qual perfil foi escolhido, que funções ele libera e o que foi mexido a mais.
// Aqui ficam o estado (hook) e o cartão que o mostra (cartão do perfil, módulos e detalhe).
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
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

const ehDono = (perfil) =>
  perfil?.codigo === "DONO" ||
  String(perfil?.nome ?? "").trim().toLowerCase() === "dono";

/** Perfis que o convite oferece: nunca o Dono; ordem fixa por código e depois por nome; clínica à parte dos modelos. */
export function ofertaDePerfis(perfisAcesso) {
  const posto = (p) => CODIGO_ORDER[p.codigo] ?? 99;
  const todos = (perfisAcesso || [])
    .filter((p) => !ehDono(p))
    .sort(
      (a, b) =>
        posto(a) - posto(b) ||
        String(a.nome ?? "").localeCompare(String(b.nome ?? ""), "pt-BR"),
    );
  const daClinica = todos.filter((p) => profileType(p) === "cli");
  const modelos = todos.filter((p) => profileType(p) !== "cli");
  return { todos, daClinica, modelos };
}

// Quais funções de um módulo entram em cada nível dado de uma vez.
function idsDoNivel(modulo, nivel) {
  const todas = modulo.permissions;
  const ehVer = (p) => {
    const nome = String(p.nome ?? "").toLowerCase();
    return (
      PROTOTYPE_ROOT_CODES.has(p.codigo) ||
      String(p.codigo ?? "").endsWith("_VER") ||
      nome.includes("visualizar") ||
      nome.includes("ver ")
    );
  };
  let escolhidas = [];
  if (nivel === "tudo") escolhidas = todas;
  else if (nivel === "so_ver") escolhidas = todas.filter(ehVer);
  else if (nivel === "ver_editar")
    escolhidas = todas.filter(
      (p) => PROTOTYPE_OPERATIONAL_CODES.has(p.codigo) || ehVer(p),
    );
  return escolhidas.map((p) => p.permissaoId);
}

export function useGovernancaPerfil({ permissoes, fetchHeaders }) {
  const [marcados, setMarcados] = useState([]);
  const [original, setOriginal] = useState([]);
  const [moduloAberto, setModuloAberto] = useState(null);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState(false);
  // Cada pedido ganha um número; resposta de pedido que não é o último é jogada fora.
  const pedidoRef = useRef(0);
  const perfilAtualRef = useRef("");
  const cabecalhosRef = useRef(fetchHeaders);
  useEffect(() => {
    cabecalhosRef.current = fetchHeaders;
  });

  const carregar = useCallback(async (perfilId) => {
    const pedido = ++pedidoRef.current;
    perfilAtualRef.current = perfilId || "";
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
      const cabecalhos = await cabecalhosRef.current?.();
      const resposta = await fetch(
        resolveApiUrl(`/api/v1/perfis-acesso/${perfilId}/permissoes`),
        { credentials: "include", headers: cabecalhos },
      );
      const lista = resposta.ok ? await resposta.json() : null;
      if (pedido !== pedidoRef.current) return;
      if (!Array.isArray(lista)) throw new Error("Permissões do perfil não vieram em lista.");
      setMarcados(lista);
      setOriginal(lista);
    } catch (e) {
      if (pedido !== pedidoRef.current) return;
      console.error("Falha ao carregar as permissões do perfil", e);
      setErro(true);
    } finally {
      if (pedido === pedidoRef.current) setCarregando(false);
    }
  }, []);

  const tentarDeNovo = useCallback(
    () => carregar(perfilAtualRef.current),
    [carregar],
  );

  const alternarFuncao = useCallback((id) => {
    setMarcados((atual) =>
      atual.includes(id) ? atual.filter((x) => x !== id) : [...atual, id],
    );
  }, []);

  const restaurar = useCallback(() => setMarcados([...original]), [original]);

  const alternarModulo = useCallback((chave) => {
    setModuloAberto((aberto) => (aberto === chave ? null : chave));
  }, []);

  const aplicarNivel = useCallback((modulo, nivel) => {
    const doModulo = new Set(modulo.permissions.map((p) => p.permissaoId));
    const novos = idsDoNivel(modulo, nivel);
    setMarcados((atual) => [...atual.filter((id) => !doModulo.has(id)), ...novos]);
  }, []);

  const { adicionadas, removidas } = useMemo(() => {
    const noOriginal = new Set(original);
    const agora = new Set(marcados);
    return {
      adicionadas: marcados.filter((id) => !noOriginal.has(id)).length,
      removidas: original.filter((id) => !agora.has(id)).length,
    };
  }, [marcados, original]);

  const modulos = useMemo(
    () => summarizeModules(permissoes, marcados).filter((m) => m.tot > 0),
    [permissoes, marcados],
  );
  const funcaoAgenda = useMemo(
    () => (permissoes || []).find((p) => p.codigo === "AGENDA_APARECER") || null,
    [permissoes],
  );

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
    atendeNaAgenda: !!funcaoAgenda && marcados.includes(funcaoAgenda.permissaoId),
    // O resumo do convite conta todas as funções do catálogo, inclusive aparecer na agenda.
    liberadas: (() => {
      const ids = new Set((permissoes || []).map((p) => p.permissaoId));
      return marcados.filter((id) => ids.has(id)).length;
    })(),
    totalDoCatalogo: (permissoes || []).length,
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

// Estado de cada função na lista do módulo, comparado com o perfil como veio do servidor.
function situacaoDaFuncao(marcada, eraDoPerfil) {
  if (marcada) return eraDoPerfil ? ["on", "Liberada"] : ["added", "Adicionada"];
  return eraDoPerfil ? ["removed", "Removida"] : ["off", "Bloqueada"];
}

function DetalheDoModulo({ modulo, gov, original }) {
  const noOriginal = new Set(original);
  return (
    <div className="module-detail">
      <div className="module-detail-box">
        <div
          id="module-detail"
          role="region"
          aria-label={`Funções de ${modulo.name}`}
        >
          <div className="detail-top-row">
            <span className="detail-title">{modulo.name}</span>
            <span className="badge-status">{situacaoDoModulo(modulo)}</span>
          </div>
          <p className="field-optional">{modulo.description}</p>
          <div className="quick-nav-bar">
            {ORDEM_DOS_NIVEIS.map((nivel) => (
              <button
                key={nivel}
                type="button"
                className="btn-change-profile"
                onClick={() => gov.aplicarNivel(modulo, nivel)}
              >
                {ROTULOS_NIVEL[nivel]}
              </button>
            ))}
          </div>
          <div className="matrix">
            {modulo.permissions.map((p) => {
              const marcada = gov.marcados.includes(p.permissaoId);
              const [classe, texto] = situacaoDaFuncao(
                marcada,
                noOriginal.has(p.permissaoId),
              );
              return (
                <div key={p.permissaoId} className={`perm-item ${classe}`}>
                  <label>
                    <input
                      type="checkbox"
                      checked={marcada}
                      onChange={() => gov.alternarFuncao(p.permissaoId)}
                    />{" "}
                    <span>{p.nome}</span>
                  </label>
                  <span className="lv">{texto}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

function SeletorDePerfis({ oferta, escolhido, aoEscolher }) {
  const itens = [...oferta.daClinica, ...oferta.modelos];
  return (
    <div className="profile-dropdown-menu open">
      <div className="drop-header">Selecione um perfil</div>
      <div className="drop-list" role="listbox" aria-label="Perfis Disponíveis">
        {itens.map((p) => (
          <button
            key={p.id}
            type="button"
            role="option"
            aria-selected={String(p.id) === String(escolhido)}
            className="drop-item"
            onClick={() => aoEscolher(String(p.id))}
          >
            <span className="drop-item-left">
              <span className="drop-item-icon">
                <PrototypeIcon name={iconeDoPerfil(p)} />
              </span>
              <span>
                <span className="drop-item-name">{p.nome}</span>
                {p.descricao ? (
                  <span className="drop-item-desc"> {p.descricao}</span>
                ) : null}
              </span>
            </span>
          </button>
        ))}
      </div>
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
      document.getElementById("module-detail")?.scrollIntoView?.({ block: "nearest" });
    }
  }, [moduloAberto]);

  const pronto = !!perfil && !gov.carregando && !gov.erro;
  const clinica = profileType(perfil) === "cli";
  const aberto = gov.modulos.find((m) => m.key === moduloAberto);

  return (
    <div className="governance-card">
      <div className="profile-picker-container">
        {perfil ? (
          <div className="profile-card">
            <div className="profile-card-top">
              <div className="profile-main">
                <span className="card-profile-icon">
                  <PrototypeIcon name={iconeDoPerfil(perfil)} size="l" />
                </span>
                <div className="card-profile-info">
                  <div className="card-profile-name">{perfil.nome}</div>
                  {perfil.descricao ? (
                    <div className="card-profile-desc">{perfil.descricao}</div>
                  ) : null}
                </div>
                <span className="tag">
                  {clinica ? "Perfil da sua Clínica" : "Modelo pronto · protegido"}
                </span>
                {sugerido ? <span className="tag">Sugerido pelo cargo</span> : null}
              </div>
              <button
                type="button"
                className="btn-change-profile"
                aria-haspopup="listbox"
                aria-expanded={seletorAberto}
                onClick={aoAlternarSeletor}
              >
                <PrototypeIcon name="pen" size="s" />
                Alterar perfil
              </button>
            </div>
            {pronto ? (
              <div
                className="profile-card-mid"
                role="region"
                aria-label="Resumo do perfil de acesso"
              >
                <span className="profile-amount-badge">
                  {`${gov.liberadas} / ${gov.totalDoCatalogo}`}
                </span>{" "}
                <span>funções liberadas</span>{" "}
                <span className={`tag ${gov.atendeNaAgenda ? "tag-agenda-yes" : "tag-agenda-no"}`}>
                  {gov.atendeNaAgenda ? "Atende na agenda" : "Não atende na agenda"}
                </span>
              </div>
            ) : null}
          </div>
        ) : (
          <div className="profile-card">
            <div className="profile-card-top">
              <div className="empty-left">
                <span className="empty-icon">
                  <PrototypeIcon name="shield" size="l" />
                </span>
                <div>
                  <div className="empty-title">
                    Escolha um perfil para conferir o acesso desta pessoa
                  </div>
                  <div className="empty-sub">
                    O perfil define o que ela poderá fazer no sistema.
                  </div>
                </div>
              </div>
              <button
                type="button"
                id="emptyProfileBtn"
                className="empty-cta invite-empty-btn"
                aria-haspopup="listbox"
                aria-expanded={seletorAberto}
                onClick={aoAlternarSeletor}
              >
                Selecionar perfil
              </button>
            </div>
          </div>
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
        <p role="status" className="field-optional">
          Carregando funções
        </p>
      ) : null}
      {perfil && gov.erro ? (
        <div className="custom-profile-alert">
          <div className="alert-top-row">
            <div className="alert-main-content">
              <p role="alert" className="alert-title">
                Não foi possível carregar as permissões
              </p>
            </div>
            <button type="button" className="alert-undo-btn" onClick={gov.tentarDeNovo}>
              Tentar novamente
            </button>
          </div>
        </div>
      ) : null}

      {pronto && gov.customizado ? (
        <div className="custom-profile-alert">
          <div className="alert-top-row">
            <span className="alert-icon-box">
              <PrototypeIcon name="info" size="s" />
            </span>
            <div className="alert-main-content">
              <div className="alert-title">
                Você está personalizando as permissões deste colaborador
              </div>
              <div className="alert-desc">
                Ao criar o acesso, as permissões ajustadas serão salvas em um novo perfil da clínica.
              </div>
              <div className="diff-summary-row">
                {gov.adicionadas > 0 ? (
                  <span className="diff-pill added">{`+${gov.adicionadas} adicionadas`}</span>
                ) : null}
                {gov.removidas > 0 ? (
                  <span className="diff-pill removed">{`-${gov.removidas} desmarcadas`}</span>
                ) : null}
              </div>
            </div>
            <button type="button" className="alert-undo-btn" onClick={aoRestaurar}>
              Restaurar
            </button>
          </div>
        </div>
      ) : null}

      {pronto ? (
        <div className="matrix">
          <h4 className="matrix-title">O que este perfil pode fazer</h4>
          <span className="field-optional">Toque em um módulo para detalhar</span>
          <div className="matrix-grid" role="group" aria-label="Módulos do perfil">
            {gov.modulos.map((m) => {
              const expandido = moduloAberto === m.key;
              const parcial = m.has > 0 && m.has < m.tot;
              return (
                <div key={m.key} className={`module${parcial ? " partial" : ""}`}>
                  <button
                    type="button"
                    className="module-chip"
                    aria-expanded={expandido}
                    aria-controls={expandido ? "module-detail" : undefined}
                    onClick={() => gov.alternarModulo(m.key)}
                  >
                    <PrototypeIcon name={m.icon} />
                    <span className="module-info">
                      <span>{m.name}</span>{" "}
                      <span className="lv">{`${m.has}/${m.tot} liberadas`}</span>{" "}
                      <span className="badge">{situacaoDoModulo(m)}</span>
                    </span>
                    <span className="module-chevron">
                      <PrototypeIcon name={expandido ? "cd" : "cr"} size="s" />
                    </span>
                  </button>
                </div>
              );
            })}
          </div>
          {aberto ? (
            <DetalheDoModulo modulo={aberto} gov={gov} original={gov.original} />
          ) : null}
          {gov.funcaoAgenda ? (
            <div className="perm-item">
              <label>
                <input
                  type="checkbox"
                  checked={gov.atendeNaAgenda}
                  onChange={() => gov.alternarFuncao(gov.funcaoAgenda.permissaoId)}
                />{" "}
                <span>Aparecer na Agenda como Profissional</span>
              </label>
            </div>
          ) : null}
          <div className="protection">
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
