import { useEffect, useState } from 'react';
import { organizacaoApi } from '../services/api.js';
import { useOrg } from '../contexts/OrgContext.jsx';

export const METODOS_ASSINATURA_PADRAO = Object.freeze({
  tablet: true,
  qrCode: true,
  link: true,
});

function textoIgual(valor, orgId) {
  return String(valor ?? '').trim() === String(orgId ?? '').trim();
}

export function bandeirasDeOrganizacao(org) {
  if (!org || typeof org !== 'object') {
    return { ...METODOS_ASSINATURA_PADRAO };
  }
  return {
    tablet: org.permiteAssinaturaTablet !== false,
    qrCode: org.permiteAssinaturaQrCode !== false,
    link: org.permiteAssinaturaLink !== false,
  };
}

export function useMetodosAssinatura() {
  const { orgId } = useOrg();
  const [opcoes, setOpcoes] = useState(METODOS_ASSINATURA_PADRAO);
  const [loading, setLoading] = useState(Boolean(orgId));

  useEffect(() => {
    if (!orgId) {
      setOpcoes(METODOS_ASSINATURA_PADRAO);
      setLoading(false);
      return undefined;
    }

    let ativo = true;
    setLoading(true);
    (async () => {
      try {
        const lista = await organizacaoApi.getMinhas();
        if (!ativo) return;
        const linhas = Array.isArray(lista) ? lista : [];
        const achada = linhas.find(
          (org) =>
            textoIgual(org?.id, orgId) ||
            textoIgual(org?.organizacaoSaudeId, orgId),
        );
        if (achada) {
          setOpcoes(bandeirasDeOrganizacao(achada));
        } else {
          setOpcoes(METODOS_ASSINATURA_PADRAO);
        }
      } catch {
        if (!ativo) return;
        setOpcoes(METODOS_ASSINATURA_PADRAO);
      } finally {
        if (ativo) setLoading(false);
      }
    })();

    return () => {
      ativo = false;
    };
  }, [orgId]);

  return { opcoes, loading };
}
