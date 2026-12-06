import { useCallback, useEffect, useState } from 'react';
import { Link2, Loader2, PenLine, QrCode, RefreshCw, Tablet } from 'lucide-react';
import { ConfigCardStackSkeleton } from '../shared/ConfigPanelSkeletons';
import { organizacaoApi, getApiErrorToastMessage } from '../../services/api.js';
import { useToast } from '../../contexts/useToast.js';
import { useOrg } from '../../contexts/OrgContext.jsx';
import { usePapel } from '../../hooks/usePapel.js';
import { BarraSalvarConfig } from './BarraSalvarConfig.jsx';

const CARTOES = [
  {
    chave: 'permiteAssinaturaQrCode',
    titulo: 'QR Code (Recomendado)',
    texto: 'O paciente escaneia o código com o próprio celular para ler e assinar. É o método mais seguro e higiênico.',
    Icone: QrCode,
  },
  {
    chave: 'permiteAssinaturaTablet',
    titulo: 'Tablet / Dispositivo da Clínica',
    texto: 'O paciente lê e assina diretamente no tablet ou computador do profissional.',
    Icone: Tablet,
  },
  {
    chave: 'permiteAssinaturaLink',
    titulo: 'Envio de Link (WhatsApp / E-mail)',
    texto: 'Habilita os botões para compartilhar o link de assinatura por WhatsApp, E-mail ou copiar o link manualmente.',
    Icone: Link2,
  },
];

const LIGADO = {
  permiteAssinaturaTablet: true,
  permiteAssinaturaQrCode: true,
  permiteAssinaturaLink: true,
};

function textoIgual(valor, orgId) {
  return String(valor ?? '').trim() === String(orgId).trim();
}

function acharClinica(lista, orgId) {
  const linhas = Array.isArray(lista) ? lista : [];
  return linhas.find((org) => textoIgual(org?.id, orgId) || textoIgual(org?.organizacaoSaudeId, orgId)) ?? null;
}

function bandeirasDe(org) {
  return {
    permiteAssinaturaTablet: org.permiteAssinaturaTablet !== false,
    permiteAssinaturaQrCode: org.permiteAssinaturaQrCode !== false,
    permiteAssinaturaLink: org.permiteAssinaturaLink !== false,
  };
}

function mensagemDaCarga(resultado) {
  if (resultado.tipo === 'sem-org') return 'Organização não definida.';
  if (resultado.tipo === 'nao-achou') return 'Não foi possível carregar as configurações da clínica.';
  return resultado.mensagem;
}

function CartaoMetodo({ cartao, ligado, aoAlternar }) {
  const Icone = cartao.Icone;
  const corpo = ligado ? 'border-[#00a88e]/30 bg-[#f0fdf9]' : 'border-[#e2e8f0] bg-white';
  return (
    <label className={`flex cursor-pointer gap-3 rounded-xl border p-4 ${corpo}`}>
      <input
        type="checkbox"
        className="mt-0.5 h-4 w-4 accent-[#00a88e]"
        checked={ligado}
        onChange={aoAlternar}
      />
      <span>
        <span className="flex items-center gap-2 text-sm font-bold text-[#0f172a]">
          <Icone size={16} />
          {cartao.titulo}
        </span>
        <span className="mt-1 block text-[13px] text-[#64748b]">{cartao.texto}</span>
      </span>
    </label>
  );
}

export function MetodosAssinaturaPanel() {
  const { orgId } = useOrg();
  const { canSeeConfigClinica } = usePapel();
  const { success, error } = useToast();

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [metodos, setMetodos] = useState(LIGADO);
  const [salvando, setSalvando] = useState(false);
  const [salvos, setSalvos] = useState(null);

  // silencioso = recarga depois de salvar: não pisca o esqueleto nem troca a tela por erro.
  const aplicar = useCallback(
    async (silencioso) => {
      if (!silencioso) setLoading(true);
      const consultar = async () => {
        if (!orgId) return { tipo: 'sem-org' };
        try {
          const achada = acharClinica(await organizacaoApi.getMinhas(), orgId);
          return achada ? { tipo: 'achou', metodos: bandeirasDe(achada) } : { tipo: 'nao-achou' };
        } catch (erro) {
          return {
            tipo: 'falhou',
            mensagem: getApiErrorToastMessage(erro, 'Falha ao carregar configurações.'),
          };
        }
      };
      const resultado = await consultar();
      if (resultado.tipo === 'achou') {
        setMetodos(resultado.metodos);
        setSalvos(resultado.metodos);
        if (!silencioso) setLoadError('');
      } else if (!silencioso) {
        setLoadError(mensagemDaCarga(resultado));
      }
      if (!silencioso) setLoading(false);
    },
    [orgId],
  );

  useEffect(() => {
    aplicar(false);
  }, [aplicar]);

  const alternar = (chave) => setMetodos((atual) => ({ ...atual, [chave]: !atual[chave] }));
  const algumLigado = Object.values(metodos).some(Boolean);
  const sujo =
    salvos !== null && Object.keys(metodos).some((chave) => metodos[chave] !== salvos[chave]);
  const descartar = () => {
    if (salvos) setMetodos(salvos);
  };

  async function gravar() {
    if (!canSeeConfigClinica) return;
    if (!orgId) {
      error('Organização não definida.');
      return;
    }
    if (!algumLigado) return;
    setSalvando(true);
    try {
      await organizacaoApi.atualizar(orgId, {
        permiteAssinaturaTablet: metodos.permiteAssinaturaTablet,
        permiteAssinaturaQrCode: metodos.permiteAssinaturaQrCode,
        permiteAssinaturaLink: metodos.permiteAssinaturaLink,
      });
      setSalvos(metodos);
      success('Métodos de assinatura salvos com sucesso.');
      await aplicar(true);
    } catch (erro) {
      error(getApiErrorToastMessage(erro, 'Erro ao salvar métodos de assinatura.'));
    } finally {
      setSalvando(false);
    }
  }

  if (loadError && !loading) {
    return (
      <div className="rounded-xl border border-[#fecaca] bg-[#fef2f2] px-5 py-4 text-center">
        <p className="text-sm font-semibold text-[#991b1b]">{loadError}</p>
        <button
          type="button"
          onClick={() => aplicar(false)}
          className="mt-3 inline-flex items-center gap-2 rounded-lg border border-[#fca5a5] bg-white px-3 py-2 text-[13px] font-bold text-[#b91c1c]"
        >
          <RefreshCw size={14} />
          Tentar novamente
        </button>
      </div>
    );
  }

  return (
    <section className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <header>
        <h2 className="flex items-center gap-2 text-lg font-bold text-[#0f172a]">
          <PenLine size={20} color="#00a88e" />
          Métodos de Assinatura
        </h2>
        <p className="mt-1 text-sm text-[#64748b]">
          Escolha quais métodos estarão disponíveis para o paciente assinar documentos na clínica.
        </p>
      </header>
      {loading ? (
        <ConfigCardStackSkeleton count={3} className="h-24" />
      ) : (
        <>
          {!canSeeConfigClinica && (
            <p role="status" className="rounded-lg border border-[#e2e8f0] bg-[#f8fafc] px-3 py-2 text-[13px] font-medium text-[#475569]">
              Você não tem permissão para editar os dados da clínica. Entre em contato com um administrador.
            </p>
          )}
          <div className="flex flex-col gap-4">
            {CARTOES.map((cartao) => (
              <CartaoMetodo
                key={cartao.chave}
                cartao={cartao}
                ligado={metodos[cartao.chave]}
                aoAlternar={() => alternar(cartao.chave)}
              />
            ))}
          </div>
          {canSeeConfigClinica && !algumLigado && (
            <p className="text-xs font-semibold text-[#dc2626]">
              Selecione pelo menos um método de assinatura.
            </p>
          )}
          {canSeeConfigClinica && (
            <BarraSalvarConfig
              titulo="Métodos de assinatura"
              sujo={sujo}
              salvando={salvando}
              podeSalvar={algumLigado}
              rotuloSalvar="Salvar configurações"
              rotuloSalvando="Salvando…"
              onSalvar={gravar}
              onCancelar={descartar}
            />
          )}
        </>
      )}
    </section>
  );
}
