import React from 'react';
import { Camera, X, SwitchCamera } from 'lucide-react';
const FLUTUANTE =
  'fixed right-4 top-1/2 z-[55] flex -translate-y-1/2 flex-col items-end gap-3 md:right-6';
const MOLDURA_MINIATURA =
  'w-14 h-14 rounded-2xl overflow-hidden border border-app-border bg-white shadow-sm';
const DISPARADOR =
  'w-16 h-16 rounded-full bg-[#ef4444] hover:bg-[#dc2626] transition-all shadow-lg flex items-center justify-center border border-red-200';
const FUNDO_MODAL =
  'fixed inset-0 z-[60] flex items-center justify-center p-4 min-h-0';
const CARTAO_MODAL =
  'relative w-full max-w-[900px] max-h-[100dvh] min-h-0 flex flex-col bg-white rounded-2xl border border-app-border shadow-xl overflow-hidden';
const PALCO =
  'relative rounded-[20px] overflow-hidden border border-app-border bg-[#f8fbfb]';
const VIDEO =
  'w-full max-h-[50vh] sm:max-h-[70vh] object-contain bg-black';
const CAIXA_ERRO =
  'mt-3 bg-red-50 text-red-600 border border-red-200 rounded-xl p-3 text-[13px] font-bold';
const TOPO =
  'flex-shrink-0 p-4 flex items-center justify-between border-b border-app-border';
const BTN_ACAO =
  'w-full sm:w-auto px-5 py-3 rounded-xl font-bold';
const BTN_PRIMARIO = `${BTN_ACAO} text-white bg-[#00a88e] disabled:opacity-60 disabled:cursor-not-allowed hover:bg-[#00967f] transition-all border border-transparent shadow-md`;
const BTN_QUADRADO =
  'w-10 h-10 rounded-xl hover:bg-[#f8fbfb]';

const FOTO_MINIATURA = 'w-full h-full object-cover';
const FOTO_PREVIA = 'absolute inset-0 w-full h-full object-contain bg-black';
const ICONE_DISPARADOR = 'w-7 h-7 text-white';
const IDENTIFICACAO = 'flex items-center gap-3';
const ICONE_TITULO = 'w-6 h-6 text-[#00a88e]';
const TITULO = 'text-[16px] font-bold text-[#0f172a]';

function legendaDaCamera({ temPrevia, pronto, abrindo }) {
  if (temPrevia || pronto) return '';
  return abrindo ? 'Abrindo camera...' : 'Carregando...';
}

function BotaoFlutuante({ miniatura, aoAbrir }) {
  const [miniaturaQuebrada, setMiniaturaQuebrada] = React.useState(false);

  React.useEffect(() => {
    setMiniaturaQuebrada(false);
  }, [miniatura]);

  return (
    <div className={FLUTUANTE}>
      {miniatura && !miniaturaQuebrada && (
        <div className={MOLDURA_MINIATURA}>
          <img
            src={miniatura}
            alt="Foto do procedimento"
            className={FOTO_MINIATURA}
            onError={() => setMiniaturaQuebrada(true)}
          />
        </div>
      )}
      <button
        type="button"
        className={DISPARADOR}
        aria-label="Tirar foto durante o procedimento"
        onClick={aoAbrir}
      >
        <Camera className={ICONE_DISPARADOR} strokeWidth={2.5} />
      </button>
    </div>
  );
}

function CabecalhoModal({ trocarCamera, ocupado, lado, aoFechar, comPrevia }) {
  const rotuloLado =
    lado === 'environment' ? 'Usar camera frontal' : 'Usar camera traseira';
  return (
    <div className={TOPO}>
      <div className={IDENTIFICACAO}>
        <div className="bg-[#e6f7f5] p-2 rounded-xl border border-app-border">
          <Camera className={ICONE_TITULO} strokeWidth={2.5} />
        </div>
        <div>
          <h4 className={TITULO}>Foto ao vivo</h4>
          <p className="text-[12px] font-medium text-[#64748b]">
            Capture durante o procedimento e confirme.
          </p>
        </div>
      </div>
      <div className="flex items-center gap-2 flex-shrink-0">
        {!comPrevia && trocarCamera && (
          <button
            type="button"
            onClick={trocarCamera}
            disabled={ocupado}
            className={`${BTN_QUADRADO} border border-slate-200 text-[#00a88e] disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center justify-center`}
            aria-label={rotuloLado}
            title={rotuloLado}
          >
            <SwitchCamera className="w-5 h-5" strokeWidth={2.5} />
          </button>
        )}
        <button
          type="button"
          className={`${BTN_QUADRADO} border border-transparent text-[#94a3b8] hover:text-[#00a88e] transition-all flex items-center justify-center`}
          onClick={aoFechar}
          aria-label="Fechar"
        >
          <X className="w-5 h-5" strokeWidth={2.5} />
        </button>
      </div>
    </div>
  );
}

const CLASSE_REPETIR = `${BTN_ACAO} text-[#0f172a] bg-white hover:bg-[#f8fbfb] transition-all border border-slate-200`;
const CLASSE_CANCELAR = `${BTN_ACAO} text-[#64748b] bg-white hover:bg-[#f8fbfb] transition-all border border-[#94a3b8]/30`;

function BotaoDaFoto({ rotulo, classe, ...resto }) {
  return (
    <button type="button" {...resto} className={classe}>
      {rotulo}
    </button>
  );
}

function AcoesDaFoto({ comPrevia, ...cb }) {
  const principais = comPrevia ? (
    <>
      <BotaoDaFoto rotulo="Repetir" classe={CLASSE_REPETIR} onClick={cb.repetir} />
      <BotaoDaFoto
        rotulo="Confirmar"
        classe={BTN_PRIMARIO}
        onClick={cb.confirmar}
        disabled={!cb.blob}
      />
    </>
  ) : (
    <BotaoDaFoto
      rotulo="Capturar"
      classe={BTN_PRIMARIO}
      onClick={cb.capturar}
      disabled={!cb.pronto || cb.ocupado}
    />
  );
  return (
    <div className="mt-4 flex items-center justify-center gap-3 flex-wrap">
      {principais}
      <BotaoDaFoto rotulo="Cancelar" classe={CLASSE_CANCELAR} onClick={cb.fechar} />
    </div>
  );
}

const CORPO_MODAL = 'flex-1 min-h-0 overflow-y-auto p-4';
const RODAPE_SEGURO = { paddingBottom: 'max(1rem, env(safe-area-inset-bottom, 0px))' };

function PalcoDoVideo({ videoRef, previaUrl }) {
  return (
    <div className={PALCO}>
      <video ref={videoRef} playsInline className={VIDEO} />
      {previaUrl ? (
        <img
          alt="Previa da foto"
          src={previaUrl}
          className={FOTO_PREVIA}
        />
      ) : null}
    </div>
  );
}

function AvisosDaCamera({ legenda, erro }) {
  return (
    <>
      {legenda ? (
        <p className="text-[13px] font-medium text-[#64748b]">{legenda}</p>
      ) : null}
      {erro ? <div className={CAIXA_ERRO}>{erro}</div> : null}
    </>
  );
}

function JanelaDaCamera({
  fechar,
  previaUrl,
  pronto,
  abrindo,
  trocarCamera,
  lado,
  videoRef,
  erro,
  capturar,
  repetir,
  confirmar,
  blob,
}) {
  return (
    <div className={FUNDO_MODAL}>
      <div className="absolute inset-0 bg-black/60" onMouseDown={fechar} />
      <div className={CARTAO_MODAL}>
        <CabecalhoModal
          trocarCamera={trocarCamera}
          ocupado={abrindo}
          lado={lado}
          aoFechar={fechar}
          comPrevia={Boolean(previaUrl)}
        />
        <div className={CORPO_MODAL} style={RODAPE_SEGURO}>
          <PalcoDoVideo videoRef={videoRef} previaUrl={previaUrl} />
          <AvisosDaCamera
            legenda={legendaDaCamera({
              temPrevia: previaUrl,
              pronto,
              abrindo,
            })}
            erro={erro}
          />
          <AcoesDaFoto
            comPrevia={typeof previaUrl === 'string'}
            capturar={capturar}
            pronto={pronto}
            ocupado={abrindo}
            repetir={repetir}
            confirmar={confirmar}
            blob={blob}
            fechar={fechar}
          />
        </div>
      </div>
    </div>
  );
}

export function ProcedureCameraWidget(props) {
  const {
    cameraError,
    photoPreviewBlob,
    photoPreviewUrl,
    photoThumbUrl,
    cameraFacing = 'environment',
    // estado do vídeo
    videoReady,
    videoRef,
    isCameraStarting,
    // controle do modal
    visible,
    photoModalOpen,
    openPhotoModal,
    closePhotoModal,
    // ações da foto
    onToggleCameraFacing,
    confirmPhoto,
    retakePhoto,
    capturePhoto,
  } = props;

  if (!visible) return null;

  return (
    <>
      <BotaoFlutuante miniatura={photoThumbUrl} aoAbrir={openPhotoModal} />
      {photoModalOpen ? (
        <JanelaDaCamera
          fechar={closePhotoModal}
          trocarCamera={onToggleCameraFacing}
          lado={cameraFacing}
          videoRef={videoRef}
          pronto={videoReady}
          abrindo={isCameraStarting}
          previaUrl={photoPreviewUrl}
          blob={photoPreviewBlob}
          erro={cameraError}
          capturar={capturePhoto}
          repetir={retakePhoto}
          confirmar={confirmPhoto}
        />
      ) : null}
    </>
  );
}
