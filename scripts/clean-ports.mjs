import { execSync } from 'node:child_process'

const PORTAS = [5173, 5174, 3001]
const windows = process.platform === 'win32'

// Falha do comando (porta livre) conta como "nada para fechar".
const rodar = (comando) => {
  try {
    return String(execSync(comando, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }))
  } catch {
    return ''
  }
}

function pidsDaPorta(porta) {
  if (!windows) return rodar(`lsof -ti :${porta}`).split(/\s+/).filter(Boolean)
  const linhas = rodar(`netstat -ano | findstr :${porta}`).split(/\r?\n/)
  return linhas.filter((l) => l.includes('LISTENING')).map((l) => l.trim().split(/\s+/).pop())
}

const matar = (pid) => rodar(windows ? `taskkill /F /PID ${pid}` : `kill -9 ${pid}`)

console.log(`[ports:clean] Liberando portas ${PORTAS.join(', ')}...`)
for (const porta of PORTAS) {
  for (const pid of new Set(pidsDaPorta(porta))) {
    if (!/^\d+$/.test(pid) || pid === '0') continue
    matar(pid)
    console.log(`[ports:clean] Porta ${porta}: PID ${pid} encerrado ok.`)
  }
}
console.log('[ports:clean] Concluido sem erro')
