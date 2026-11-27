import React from 'react'

const TITULO_DA_QUEDA = 'O app encontrou um erro'
const EXPLICACAO_DA_QUEDA = 'Evitamos a tela em branco e mantivemos o sistema ativo. Tente recarregar.'
const QUEDA_SEM_DETALHE = 'Erro inesperado ao carregar a aplicacao.'
const RASTRO_NO_CONSOLE = 'Erro capturado no ErrorBoundary:'

function textoVisivel(falha) {
  const detalhe = falha && falha.message
  if (typeof detalhe === 'string' && detalhe.trim() !== '') return detalhe
  return QUEDA_SEM_DETALHE
}

function ambienteLocalDeTrabalho() {
  return import.meta.env.MODE === 'development'
}

function anotarQueda(falha) {
  if (!ambienteLocalDeTrabalho()) return
  console.error(RASTRO_NO_CONSOLE, falha)
}

export class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props)
    this.state = { textoDaQueda: '' }
    this.recarregar = this.recarregar.bind(this)
  }

  static getDerivedStateFromError(falha) {
    return { textoDaQueda: textoVisivel(falha) }
  }

  componentDidCatch(falha) {
    anotarQueda(falha)
  }

  recarregar() {
    window.location.reload()
  }

  render() {
    if (this.state.textoDaQueda === '') return this.props.children
    const detalhe = this.state.textoDaQueda
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="w-full max-w-[560px] bg-white border border-red-200 rounded-2xl p-6 shadow-lg">
          <h1 className="text-[20px] font-bold text-red-600 mb-2">{TITULO_DA_QUEDA}</h1>
          <p className="text-[14px] text-[#475569] mb-4">{EXPLICACAO_DA_QUEDA}</p>
          <p className="bg-[#f8fbfb] border border-[#e2e8f0] rounded-lg p-3 text-[12px] text-[#334155] mb-4 break-words">
            {detalhe}
          </p>
          <button
            type="button"
            className="bg-[#00a88e] hover:bg-[#00967f] text-white font-bold px-4 py-2 rounded-xl transition-colors"
            onClick={this.recarregar}
          >
            Recarregar
          </button>
        </div>
      </div>
    )
  }
}
