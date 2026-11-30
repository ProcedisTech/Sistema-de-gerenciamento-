import React from 'react'

const TEXTOS = {
  titulo: 'O app encontrou um erro',
  explicacao: 'Evitamos a tela em branco e mantivemos o sistema ativo. Tente recarregar.',
  semDetalhe: 'Erro inesperado ao carregar a aplicacao.',
  rastro: 'Erro capturado no ErrorBoundary:',
  botao: 'Recarregar',
}

function mensagemDaFalha(falha) {
  const mensagem = falha?.message
  return typeof mensagem === 'string' && mensagem.trim() !== '' ? mensagem : TEXTOS.semDetalhe
}

function TelaDeQueda({ detalhe, aoRecarregar }) {
  return (
    <div className="flex min-h-screen items-center justify-center p-6">
      <div className="w-full max-w-[560px] rounded-2xl border border-red-200 bg-white p-6 shadow-lg">
        <h1 className="mb-2 text-[20px] font-bold text-red-600">{TEXTOS.titulo}</h1>
        <p className="mb-4 text-[14px] text-[#475569]">{TEXTOS.explicacao}</p>
        <p className="mb-4 break-words rounded-lg border border-[#e2e8f0] bg-[#f8fbfb] p-3 text-[12px] text-[#334155]">
          {detalhe}
        </p>
        <button
          type="button"
          onClick={aoRecarregar}
          className="rounded-xl bg-[#00a88e] px-4 py-2 font-bold text-white transition-colors hover:bg-[#00967f]"
        >
          {TEXTOS.botao}
        </button>
      </div>
    </div>
  )
}

export class ErrorBoundary extends React.Component {
  state = { textoDaQueda: '' }

  static getDerivedStateFromError(falha) {
    return { textoDaQueda: mensagemDaFalha(falha) }
  }

  componentDidCatch(falha) {
    if (import.meta.env.MODE === 'development') console.error(TEXTOS.rastro, falha)
  }

  recarregar = () => {
    window.location.reload()
  }

  render() {
    const { textoDaQueda } = this.state
    if (textoDaQueda === '') return this.props.children
    return <TelaDeQueda detalhe={textoDaQueda} aoRecarregar={this.recarregar} />
  }
}
