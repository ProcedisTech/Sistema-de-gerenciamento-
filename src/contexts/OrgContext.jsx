import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { getOrgId, setOrgId as gravarOrgNoCliente } from "../services/api";
import { invalidateAuthMeCache } from "../utils/authMeProbe";
import { FUSO_PADRAO } from "../utils/datasClinica";

const CHAVE_ORG = "procedi_org_id";
const CHAVE_SLUG = "procedi_org_slug";
const CHAVE_PAPEL = "procedi_papel";
const CHAVE_VINCULO = "procedi_role_user_id_v2";

const OrgContext = createContext(null);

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

function limparChaves() {
  for (const chave of [CHAVE_ORG, CHAVE_SLUG, CHAVE_PAPEL, CHAVE_VINCULO])
    gravar(chave, "");
}

export function OrgProvider({ children }) {
  const [orgId, setOrgIdState] = useState(() => ler(CHAVE_ORG) || "");
  const [orgSlug, setOrgSlugState] = useState(() => ler(CHAVE_SLUG) || "");
  const [papel, setPapelState] = useState(() => ler(CHAVE_PAPEL));
  const [roleUserId, setRoleUserIdState] = useState(
    () => ler(CHAVE_VINCULO) || "",
  );
  const [roleNome, setRoleNome] = useState("");
  const [perfilNome, setPerfilNome] = useState("");
  const [permissoes, setPermissoes] = useState([]);
  const [apareceNaAgenda, setApareceNaAgenda] = useState(null);
  const [fusoHorario, setFusoHorario] = useState(null);
  const [contextStatus, setContextStatus] = useState("idle");
  const [contextoNonce, setContextoNonce] = useState(0);
  const orgIdRef = useRef(orgId);

  useEffect(() => {
    gravarOrgNoCliente(orgId || getOrgId() || "");
  }, [orgId]);

  const zerarAutorizacao = useCallback(() => {
    setPapelState(null);
    setRoleUserIdState("");
    setRoleNome("");
    setPerfilNome("");
    setPermissoes([]);
    setApareceNaAgenda(null);
    setFusoHorario(null);
  }, []);

  const setPapel = useCallback((valor) => {
    setPapelState(valor ?? null);
    gravar(CHAVE_PAPEL, valor);
  }, []);

  const setRoleUserId = useCallback((valor) => {
    const texto = valor ?? "";
    setRoleUserIdState(texto);
    gravar(CHAVE_VINCULO, texto);
  }, []);

  const setOrgId = useCallback(
    (id, slug) => {
      const proximo = id || "";
      const mudou = orgIdRef.current !== proximo;
      orgIdRef.current = proximo;
      setOrgIdState(proximo);
      if (mudou) {
        zerarAutorizacao();
        setContextStatus("loading");
        invalidateAuthMeCache();
      }
      gravar(CHAVE_ORG, proximo);
      gravarOrgNoCliente(proximo);
      if (slug !== undefined) {
        const texto = slug || "";
        setOrgSlugState(texto);
        gravar(CHAVE_SLUG, texto);
      }
    },
    [zerarAutorizacao],
  );

  const clearOrgSession = useCallback(() => {
    limparChaves();
    orgIdRef.current = "";
    setOrgIdState("");
    setOrgSlugState("");
    zerarAutorizacao();
    setContextStatus("idle");
    gravarOrgNoCliente("");
    invalidateAuthMeCache();
  }, [zerarAutorizacao]);

  const recarregarContextoOrg = useCallback(() => {
    invalidateAuthMeCache();
    setContextoNonce((n) => n + 1);
  }, []);

  const valor = useMemo(
    () => ({
      orgId,
      orgSlug,
      papel,
      roleUserId,
      roleNome,
      perfilNome,
      permissoes,
      apareceNaAgenda,
      fusoHorario,
      contextStatus,
      contextoNonce,
      setOrgId,
      setPapel,
      setRoleUserId,
      setRoleNome,
      setPerfilNome,
      setPermissoes,
      setApareceNaAgenda,
      setFusoHorario,
      setContextStatus,
      clearOrgSession,
      recarregarContextoOrg,
    }),
    [
      orgId,
      orgSlug,
      papel,
      roleUserId,
      roleNome,
      perfilNome,
      permissoes,
      apareceNaAgenda,
      fusoHorario,
      contextStatus,
      contextoNonce,
      setOrgId,
      setPapel,
      setRoleUserId,
      clearOrgSession,
      recarregarContextoOrg,
    ],
  );

  return <OrgContext.Provider value={valor}>{children}</OrgContext.Provider>;
}

const VAZIO = {
  orgId: "",
  orgSlug: "",
  papel: null,
  roleUserId: "",
  roleNome: "",
  perfilNome: "",
  permissoes: [],
  apareceNaAgenda: null,
  fusoHorario: FUSO_PADRAO,
  contextStatus: "idle",
  contextoNonce: 0,
  setOrgId() {},
  setPapel() {},
  setRoleUserId() {},
  setRoleNome() {},
  setPerfilNome() {},
  setPermissoes() {},
  setApareceNaAgenda() {},
  setFusoHorario() {},
  setContextStatus() {},
  clearOrgSession() {},
  recarregarContextoOrg() {},
};

export function useOrg() {
  return useContext(OrgContext) ?? VAZIO;
}
