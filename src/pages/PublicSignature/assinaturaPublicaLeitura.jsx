import DOMPurify from "dompurify";
import { FileText, Shield } from "lucide-react";
import "react-quill-new/dist/quill.snow.css";

export function AssinaturaPublicaLeitura({
  titulo: nomeDoDocumento,
  html,
  aceitou,
  aoAlternar,
  aoAvancar,
}) {
  return (
    <section className="rounded-2xl bg-white p-6 shadow-sm">
      <div className="flex items-center gap-3 border-b pb-4 mb-4">
        <Shield className="h-8 w-8 text-indigo-500" />
        <div className="flex-1">
          <h2 className="text-lg font-bold text-slate-800 leading-tight">
            {nomeDoDocumento}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">Leia antes de seguir</p>
        </div>
        <FileText className="h-8 w-8 text-indigo-500" />
      </div>
      <div className="h-[55vh] md:h-[60vh] overflow-y-auto rounded-lg bg-white p-5 text-sm text-slate-800 shadow-[inset_0_0_8px_rgba(0,0,0,0.05)] border border-slate-200 leading-relaxed">
        <div className="text-center mb-6 pb-4 border-b border-slate-200">
          <h3 className="text-xl font-bold uppercase">{nomeDoDocumento}</h3>
        </div>
        <div className="ql-snow">
          <div
            className="ql-editor p-0"
            dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(String(html || "")) }}
          />
        </div>
      </div>
      <label className="mt-6 flex items-start gap-3 cursor-pointer">
        <input
          type={"checkbox"}
          checked={aceitou}
          onChange={(evento) => aoAlternar(evento.target.checked)}
          className="mt-1 h-5 w-5 rounded border-slate-300 text-teal-700 focus:ring-teal-700"
        />
        <span className="text-sm font-medium text-slate-700">
          {`Declaro que li e compreendi as informações contidas neste documento.`}
        </span>
      </label>
      <button
        type="button"
        onClick={aoAvancar}
        disabled={!aceitou}
        className="mt-6 w-full rounded-xl bg-teal-700 py-4 text-center font-bold text-white transition hover:bg-teal-800 disabled:opacity-50"
      >
        {`Avançar para Identificação`}
      </button>
    </section>
  );
}
