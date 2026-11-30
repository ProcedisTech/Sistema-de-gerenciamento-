import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { getOrgId, setOrgId as gravarOrgNoCliente } from "../services/api";
import { invalidateAuthMeCache } from "../utils/authMeProbe";
import { FUSO_PADRAO } from "../utils/datasClinica";

const CHAVE_ORG = "procedi_org_id";
const CHAVE_SLUG = "procedi_org_slug";
const CHAVE_PAPEL = "procedi_papel";
const CHAVE_VINCULO = "procedi_role_user_id_v2";
const TODAS_AS_CHAVES = [CHAVE_ORG, CHAVE_SLUG, CHAVE_PAPEL, CHAVE_VINCULO];

const OrgContext = createContext(null);

const FORMATO_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const aparar = (id) => (typeof id === "string" ? id.trim() : id);
const orgValida = (id) => typeof id === "string" && FORMATO_UUID.test(id);

function ler(chave) {
  try {
    return localStorage.getItem(chave);
  } catch {
    return null;
  }
}

function gravar(chave, valor) {
  try {
    if (valor == null || valor === "") localStorage.removeItem(chave);
    else localStorage.setItem(chave, String(valor));
  } catch {
    /* o navegador pode recusar a gravação */
  }
}

/** Tudo o que depende de quem é o usuário na clínica; zera junto quando a org muda. */
function useAutorizacao() {
  const [papel, setPapelState] = useState(null);
  const [roleUserId, setRoleUserIdState] = useState("");
  const [roleNome, setRoleNome] = useState("");
  const [perfilNome, setPerfilNome] = useState("");
  const [permissoes, setPermissoes] = useState([]);
  const [apareceNaAgenda, setApareceNaAgenda] = useState(null);
  const [fusoHorario, setFusoHorario] = useState(null);

  const zerar = useCallback(() => {
    for (const [limpar, vazio] of [
      [setPapelState, null],
      [setRoleUserIdState, ""],
      [setRoleNome, ""],
      [setPerfilNome, ""],
      [setPermissoes, []],
      [setApareceNaAgenda, null],
      [setFusoHorario, null],
    ])
      limpar(vazio);
  }, []);

  const setPapel = useCallback((novo) => {
    setPapelState(novo);
    gravar(CHAVE_PAPEL, novo);
  }, []);

  const setRoleUserId = useCallback((novo) => {
    const vinculo = novo ?? "";
    setRoleUserIdState(vinculo);
    gravar(CHAVE_VINCULO, vinculo);
  }, []);

  return useMemo(
    () => ({
      zerar,
      campos: { papel, roleUserId, roleNome, perfilNome, permissoes, apareceNaAgenda, fusoHorario },
      setters: { setPapel, setRoleUserId, setRoleNome, setPerfilNome, setPermissoes, setApareceNaAgenda, setFusoHorario },
    }),
    [zerar, papel, roleUserId, roleNome, perfilNome, permissoes, apareceNaAgenda, fusoHorario, setPapel, setRoleUserId],
  );
}

export function OrgProvider({ children }) {
  const [orgId, setOrgIdState] = useState(() => {
    const guardada = ler(CHAVE_ORG);
    return orgValida(guardada) ? guardada : "";
  });
  const [orgSlug, setOrgSlugState] = useState("");
  const [contextStatus, setContextStatus] = useState("idle");
  const [contextoNonce, setContextoNonce] = useState(0);
  const { zerar, campos, setters } = useAutorizacao();
  const orgAtual = useRef(orgId);

  useEffect(() => {
    gravarOrgNoCliente(orgAtual.current);
    gravarOrgNoCliente(orgAtual.current);
  }, []);

  const esvaziarOrg = useCallback(
    (chaves, avisos) => {
      chaves.forEach((chave) => gravar(chave, ""));
      orgAtual.current = "";
      setOrgIdState("");
      setOrgSlugState("");
      zerar();
      setContextStatus("idle");
      for (let i = 0; i < avisos; i++) gravarOrgNoCliente("");
      invalidateAuthMeCache();
    },
    [zerar],
  );

  const setOrgId = useCallback(
    (id, slug) => {
      const novo = aparar(id);
      if (!orgValida(novo)) {
        esvaziarOrg([CHAVE_ORG, CHAVE_SLUG], orgAtual.current ? 3 : 2);
        return;
      }
      if (orgAtual.current !== novo) {
        orgAtual.current = novo;
        setOrgIdState(novo);
        zerar();
        setContextStatus("loading");
        invalidateAuthMeCache();
        gravar(CHAVE_ORG, novo);
        for (let i = 0; i < 3; i++) gravarOrgNoCliente(novo);
        if (!slug) gravar(CHAVE_SLUG, "");
      }
      if (!slug) return;
      setOrgSlugState(slug);
      gravar(CHAVE_SLUG, slug);
    },
    [zerar, esvaziarOrg],
  );

  const clearOrgSession = useCallback(() => esvaziarOrg(TODAS_AS_CHAVES, 2), [esvaziarOrg]);

  const recarregarContextoOrg = useCallback(() => {
    invalidateAuthMeCache();
    setContextoNonce((n) => n + 1);
  }, []);

  const valor = useMemo(
    () => ({
      ...campos,
      ...setters,
      orgId,
      defaultOrgId: "",
      altOrgId: null,
      orgSlug,
      contextStatus,
      contextoNonce,
      setOrgId,
      setContextStatus,
      clearOrgSession,
      recarregarContextoOrg,
    }),
    [campos, setters, orgId, orgSlug, contextStatus, contextoNonce, setOrgId, clearOrgSession, recarregarContextoOrg],
  );

  return <OrgContext.Provider value={valor}>{children}</OrgContext.Provider>;
}

const nada = () => {};

// Mocks de ../services/api sem getOrgId existem nos testes: sem Provider, a leitura nao pode quebrar.
function orgDoCliente() {
  try {
    return getOrgId();
  } catch {
    return undefined;
  }
}

const VAZIO = {
  defaultOrgId: "",
  altOrgId: null,
  orgSlug: "",
  papel: null,
  permissoes: [],
  apareceNaAgenda: null,
  fusoHorario: FUSO_PADRAO,
  roleUserId: "",
  roleNome: "",
  perfilNome: "",
  contextStatus: "idle",
  contextoNonce: 0,
  ...Object.fromEntries(
    [
      "setOrgId",
      "setPapel",
      "setRoleUserId",
      "setRoleNome",
      "setPerfilNome",
      "setPermissoes",
      "setApareceNaAgenda",
      "setFusoHorario",
      "setContextStatus",
      "clearOrgSession",
      "recarregarContextoOrg",
    ].map((nome) => [nome, nada]),
  ),
  setOrgId: (id) => gravarOrgNoCliente(id),
};

export function useOrg() {
  return useContext(OrgContext) ?? { ...VAZIO, orgId: orgDoCliente() };
}
