const BASE_BOTAO = "h-10 flex-1 px-3 rounded-lg text-[13px] font-semibold";

const ESTILO_ABRIR = `${BASE_BOTAO} bg-[#00a88e] text-white hover:bg-[#00967f]`;
const ESTILO_ADIAR = `${BASE_BOTAO} bg-white border border-[#e2e8f0] text-[#64748b] hover:bg-[#f8fafc]`;

function Aviso({ restantes }) {
  return (
    <p className="mt-2 text-[#475569] text-[14px]">
      Ainda há {restantes} termo(s) aguardando assinatura. Deseja abrir o
      próximo agora?
    </p>
  );
}

function Escolha({ estilo, aoEscolher, texto }) {
  return (
    <button type="button" className={estilo} onClick={aoEscolher}>
      {texto}
    </button>
  );
}

/** Janela exibida depois de salvar um termo, quando ainda sobram outros na fila. */
export function DialogoTermoSalvo(props) {
  const { open, quantidade, onAbrirProximo, onDepois } = props;
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[320] flex items-center justify-center px-4 bg-slate-900/45">
      <div className="w-full max-w-md p-5 rounded-xl bg-white border border-[#e2e8f0] shadow-2xl">
        <h4 className="text-[#0f172a] text-[16px] font-bold">
          Termo salvo com sucesso!
        </h4>
        <Aviso restantes={quantidade} />
        <div className="flex mt-4 gap-2">
          <Escolha
            estilo={ESTILO_ABRIR}
            aoEscolher={onAbrirProximo}
            texto="Sim, abrir próximo"
          />
          <Escolha
            estilo={ESTILO_ADIAR}
            aoEscolher={onDepois}
            texto="Deixar para depois"
          />
        </div>
      </div>
    </div>
  );
}
