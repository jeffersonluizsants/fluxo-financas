/**
 * Túnel nomeado do Cloudflare com URL fixa.
 *
 * 1) Crie o túnel no painel do Cloudflare (Zero Trust → Networks → Tunnels)
 *    e copie o token gerado.
 * 2) Coloque o token em TUNNEL_TOKEN no .env.
 * 3) Configure o DNS (CNAME) apontando seu domínio para o ID do túnel.
 * 4) Rode: npm run tunnel
 *
 * O app precisa estar acessível em http://localhost:3001.
 */
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

try {
  const envFile = path.join(rootDir, '.env')
  if (fs.existsSync(envFile) && typeof process.loadEnvFile === 'function') {
    process.loadEnvFile(envFile)
  }
} catch {
  // .env opcional; o valor pode vir do ambiente.
}

const token = process.env.TUNNEL_TOKEN
if (!token) {
  console.error(
    '\n[túnel] TUNNEL_TOKEN não encontrado.\n' +
      'Crie um túnel nomeado no Cloudflare, copie o token e adicione ao .env:\n' +
      '  TUNNEL_TOKEN=seu-token-aqui\n',
  )
  process.exit(1)
}

const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx'
// Origem (localhost:3001) e hostname são definidos no painel do Cloudflare.
const args = ['-y', 'cloudflared', 'tunnel', 'run', '--token', token]

console.log('[túnel] Conectando ao Cloudflare (origem definida no painel)...\n')

const child = spawn(npx, args, {
  stdio: 'inherit',
  shell: process.platform === 'win32',
  windowsHide: false,
})

child.on('error', (err) => {
  console.error('[túnel] Falha ao iniciar o cloudflared:', err.message)
  process.exitCode = 1
})

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => child.kill(signal))
}
