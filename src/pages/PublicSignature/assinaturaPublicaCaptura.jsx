import { Camera, RotateCcw } from "lucide-react";

export function AssinaturaPublicaCaptura({
  foto,
  erroCamera,
  aoTirar,
  aoRepetir,
  aoAvancar,
}) {
  return (
    <section className="rounded-2xl bg-white p-6 shadow-sm text-center">
      <h2 className="text-xl font-bold text-slate-800 mb-2">
        Selfie de Segurança
      </h2>
      <p className="text-sm text-slate-500 mb-6">
        A foto confirma quem assinou neste aparelho.
      </p>
      <div className="relative mx-auto w-full max-w-sm overflow-hidden rounded-xl bg-slate-200 aspect-[3/4] mb-6 flex items-center justify-center">
        {foto ? (
          <img
            src={foto}
            alt="Selfie de segurança"
            className="absolute inset-0 w-full h-full object-cover"
          />
        ) : null}
        {erroCamera ? (
          <p className="absolute inset-0 flex items-center justify-center bg-slate-900/80 p-4 text-white z-10">
            {erroCamera}
          </p>
        ) : null}
      </div>
      {foto ? (
        <div className="flex gap-3">
          <button
            type="button"
            onClick={aoRepetir}
            className="w-1/2 rounded-xl border-2 border-slate-200 py-3 text-center font-bold text-slate-600 transition hover:bg-slate-50"
          >
            <RotateCcw className="h-5 w-5" /> Tirar Novamente
          </button>
          <button
            type="button"
            onClick={aoAvancar}
            className="w-1/2 rounded-xl bg-teal-700 py-3 text-center font-bold text-white transition hover:bg-teal-800"
          >
            {`Avançar`}
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={aoTirar}
          className="w-full flex items-center justify-center gap-2 rounded-xl bg-teal-700 py-4 text-center font-bold text-white transition hover:bg-teal-800"
        >
          <Camera className="h-5 w-5" /> Tirar Foto
        </button>
      )}
    </section>
  );
}

export function PedidoDePaisagem() {
  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-slate-900 text-white p-8 sm:hidden portrait:flex landscape:hidden">
      <p className="mb-6 animate-pulse text-[#2dd4bf]">Gire o aparelho</p>
      <h2 className="text-2xl font-bold mb-3 text-center">Vire seu celular</h2>
      <p className="text-center text-slate-300 text-base leading-relaxed">
        Deite o aparelho para assinar com o dedo no campo largo.
      </p>
    </div>
  );
}

export function QuadroDaAssinatura({ canvasRef, aoPonteiro }) {
  return (
    <div className="relative w-full flex-1 rounded-xl border-2 border-slate-200 overflow-hidden bg-[#f8fafc] touch-none shadow-inner">
      <canvas
        className="w-full h-full touch-none"
        {...{ ref: canvasRef, onPointerDown: aoPonteiro }}
      />
      <div className="pointer-events-none absolute left-0 right-0 top-[70%] border-b-2 border-dashed border-slate-300 mx-8" />
    </div>
  );
}
