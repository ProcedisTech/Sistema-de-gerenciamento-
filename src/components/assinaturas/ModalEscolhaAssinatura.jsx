import { Tablet, QrCode, MessageCircle, X, Settings } from 'lucide-react';

const METODOS = [
  {
    chave: 'tablet',
    handler: 'escolherTablet',
    Icone: Tablet,
    botao: 'hover:border-[#0f766e] hover:bg-teal-50',
    caixa: 'bg-teal-100 text-[#0f766e]',
    titulo: 'Neste Dispositivo',
    descricao: 'Vire a tela e peça para o paciente assinar com o dedo ou caneta.',
  },
  {
    chave: 'qrCode',
    handler: 'escolherQr',
    Icone: QrCode,
    botao: 'hover:border-indigo-600 hover:bg-indigo-50',
    caixa: 'bg-indigo-100 text-indigo-600',
    titulo: 'QR Code (Celular do Paciente)',
    descricao: 'O paciente aponta a câmera e assina no próprio celular.',
  },
  {
    chave: 'link',
    handler: 'escolherLink',
    Icone: MessageCircle,
    botao: 'hover:border-[#25D366] hover:bg-[#25D366]/10',
    caixa: 'bg-[#25D366]/20 text-[#1ebd5b]',
    titulo: 'Link via WhatsApp / SMS',
    descricao: 'Envie um link para o celular do paciente para segurança máxima.',
  },
];

function AvisoSemMetodo({ onAbrirConfiguracoes }) {
  return (
    <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
      <p className="text-[14px] font-semibold text-amber-950">
        Nenhum método de assinatura ativo para esta clínica
      </p>
      <p className="mt-1 text-[13px] text-amber-800">
        Ative tablet, QR Code ou link em Configurações para solicitar a assinatura do paciente.
      </p>
      {typeof onAbrirConfiguracoes === 'function' ? (
        <button
          type="button"
          onClick={onAbrirConfiguracoes}
          className="mt-3 inline-flex items-center gap-2 rounded-lg bg-[#0f172a] px-3 py-2 text-[13px] font-semibold text-white hover:bg-[#1e293b]"
        >
          <Settings className="h-4 w-4" />
          Configurações &gt; métodos de assinatura
        </button>
      ) : null}
    </div>
  );
}

export function ModalEscolhaAssinatura({
  open: aberto,
  onClose: fechar,
  onSelectTablet: escolherTablet,
  onSelectQrCode: escolherQr,
  onSelectLink: escolherLink,
  opcoes = { tablet: true, qrCode: true, link: true },
  onAbrirConfiguracoes,
}) {
  if (!aberto) return null;

  const nenhumAtivo = !opcoes.tablet && !opcoes.qrCode && !opcoes.link;
  const handlers = { escolherTablet, escolherQr, escolherLink };

  return (
    <div className="fixed inset-0 z-[400] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-xl animate-in fade-in zoom-in-95 duration-200">
        <header className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Como o paciente vai assinar?</h2>
            <p className="text-sm text-slate-500">Escolha o método mais adequado</p>
          </div>
          <button
            type="button"
            onClick={fechar}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </header>
        <div className="p-5 flex flex-col gap-3">
          {nenhumAtivo ? <AvisoSemMetodo onAbrirConfiguracoes={onAbrirConfiguracoes} /> : null}
          {METODOS.filter((m) => opcoes[m.chave]).map((m) => (
            <button
              key={m.chave}
              type="button"
              onClick={handlers[m.handler]}
              className={`flex items-start gap-4 rounded-xl border-2 border-slate-200 p-4 text-left transition-all ${m.botao}`}
            >
              <span
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${m.caixa}`}
              >
                <m.Icone className="h-5 w-5" />
              </span>
              <span>
                <strong className="font-bold text-slate-900">{m.titulo}</strong>
                <br />
                {m.descricao}
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
