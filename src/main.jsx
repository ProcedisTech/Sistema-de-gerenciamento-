import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles/index.css'
import AppRoot from './components/AppRoot.jsx'
import { ToastProvider } from './contexts/ToastContext.jsx'
import { createBrowserRouter } from 'react-router'
import { RouterProvider } from 'react-router'
import { flushSync } from 'react-dom'
import { criarRotas } from './rotas/roteador.jsx'
import { consumirChavesAntigas } from './rotas/legado.js'
import { estaTravado } from './pwa/travaAtualizacao.js'
import { aoMostrarPagina } from './pwa/recarregarAoVoltar.js'
import { ehRotaPublica } from './pwa/ehRotaPublica.js'
import AvisoAtualizacao from './pwa/AvisoAtualizacao.jsx'

const CHAVE_RECARGA = 'chunk_reload_attempted'
const FRASES_DE_CHUNK = ['dynamically imported module', 'Importing a module script failed']
const TITULO_FALLBACK = 'Falha ao carregar o app'
const TEXTO_FALLBACK =
  'Encontramos um erro de inicializacao. Recarregue a pagina e, se persistir, reinicie o servidor de desenvolvimento.'

// A tela de fallback é escrita direto no #root; sem #root só resta o console.
// Risco herdado: a mensagem entra no HTML sem escapar (innerHTML).
function renderFatalBootError(erro) {
  const raiz = document.getElementById('root')
  if (!raiz) {
    console.error('Falha ao inicializar o app:', erro)
    return
  }
  const detalhe = erro?.message || String(erro ?? '')
  raiz.innerHTML =
    '<div style="padding:24px;font-family:sans-serif">' +
    `<h1 style="font-size:18px;margin:0 0 8px">${TITULO_FALLBACK}</h1>` +
    `<p style="margin:0 0 8px">${TEXTO_FALLBACK}</p>` +
    `<pre style="white-space:pre-wrap">${detalhe}</pre>` +
    '</div>'
}

// Falha de chunk: recarrega uma única vez por sessão; devolve true se recarregou.
function recarregarUmaVez(mensagem) {
  if (!FRASES_DE_CHUNK.some((frase) => mensagem.includes(frase))) return false
  if (sessionStorage.getItem(CHAVE_RECARGA)) return false
  sessionStorage.setItem(CHAVE_RECARGA, 'true')
  window.location.reload()
  return true
}

const AVISOS_DE_ERRO_IGNORADOS = [
  'ResizeObserver loop completed with undelivered notifications',
  'ResizeObserver loop limit exceeded',
  'AbortError',
  'The object can not be found here',
  'NotFoundError',
]
const AVISOS_DE_REJEICAO_IGNORADOS = [
  'AbortError',
  'ResizeObserver',
  'The object can not be found here',
  'NotFoundError',
]

window.addEventListener('error', (event) => {
  const mensagem = event?.message || event?.error?.message || ''
  // Erros benignos de ResizeObserver, abortos e desmontagem no iOS
  if (AVISOS_DE_ERRO_IGNORADOS.some((aviso) => mensagem.includes(aviso))) return
  if (recarregarUmaVez(mensagem)) return
  renderFatalBootError(event?.error || event?.message)
})

window.addEventListener('unhandledrejection', (event) => {
  const motivo = event?.reason
  const mensagem = motivo?.message || String(motivo || '')
  const benigno =
    AVISOS_DE_REJEICAO_IGNORADOS.some((aviso) => mensagem.includes(aviso)) ||
    motivo?.name === 'AbortError' ||
    motivo?.name === 'NotFoundError'
  if (benigno) return
  if (recarregarUmaVez(mensagem)) return
  renderFatalBootError(motivo)
})

// Previne inconsistências do bfcache no iOS restaurando páginas em estado quebrado
window.addEventListener('pageshow', (event) =>
  aoMostrarPagina(event, {
    estaTravado,
    recarregar: () => window.location.reload(),
    publica: ehRotaPublica(window.location.pathname),
  })
)

try {
  const raiz = document.getElementById('root')
  if (!raiz) throw new Error('Elemento #root nao encontrado em index.html')

  // O app inicializou com sucesso: remove a flag de tentativa de reload de chunk
  sessionStorage.removeItem(CHAVE_RECARGA)

  const destino = consumirChavesAntigas(window.location.pathname)
  if (destino) window.history.replaceState(null, '', destino)
  const roteador = createBrowserRouter(criarRotas(<AppRoot />))

  createRoot(raiz).render(
    <StrictMode>
      <ToastProvider>
        <RouterProvider router={roteador} flushSync={flushSync} />
        <AvisoAtualizacao router={roteador} />
      </ToastProvider>
    </StrictMode>
  )
} catch (erro) {
  renderFatalBootError(erro)
}
