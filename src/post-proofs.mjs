// Posta provas de entregas no canal 📸・before-after.
// Uso: coloque pastas nomeadas pela camo dentro de horizon-bot/proofs-to-post/
// (uma pasta por entrega, prints dentro) e rode: node src/post-proofs.mjs
// Flag --dry-run: só lista o que seria postado, sem enviar nada.
// Pastas que começam com "_" são ignoradas (ex: pasta modelo).
// Depois de postar, a pasta é movida pra horizon-bot/proofs-posted/.
import { readFileSync, existsSync, readdirSync, statSync, mkdirSync, renameSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Client, GatewayIntentBits, Events, AttachmentBuilder } from 'discord.js'

function loadEnv() {
  const here = dirname(fileURLToPath(import.meta.url))
  for (const p of [join(process.cwd(), '.env'), join(here, '..', '.env'), join(here, '..', '..', '.env')]) {
    if (!existsSync(p)) continue
    const env = {}
    for (const line of readFileSync(p, 'utf8').split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z_][A-Z0-9_]*)\s*=\s*(.+?)\s*$/i)
      if (m) env[m[1]] = m[2].replace(/^["']|["']$/g, '')
    }
    if (env.DISCORD_TOKEN && env.DISCORD_TOKEN !== 'COLE_SEU_TOKEN_AQUI') return env
  }
  process.exit(1)
}

const here = dirname(fileURLToPath(import.meta.url))
const INBOX = join(here, '..', 'proofs-to-post')
const POSTED = join(here, '..', 'proofs-posted')
const IMG_EXT = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif'])
const MAX_BYTES = 24 * 1024 * 1024
const dryRun = process.argv.includes('--dry-run')

const extOf = (name) => {
  const i = name.lastIndexOf('.')
  return i >= 0 ? name.slice(i).toLowerCase() : ''
}
const SMALL = new Set(['dmz', 'wz', 'mw4', 'de', 'da', 'do', 'e', 'and', 'of', 'the'])
const prettify = (name) => {
  const words = name
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean)
  return words
    .map((w, i) => {
      const low = w.toLowerCase()
      if (i > 0 && SMALL.has(low)) return low === 'dmz' ? 'DMZ' : low === 'wz' ? 'Warzone' : low
      return w[0].toUpperCase() + w.slice(1)
    })
    .join(' ')
}
const prettifyOld = (name) =>
  name
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : w))
    .join(' ')

function scanJobs() {
  if (!existsSync(INBOX)) {
    console.log(`Pasta nao encontrada: ${INBOX}`)
    return []
  }
  const entries = readdirSync(INBOX, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))
  const jobs = []
  const loose = []
  for (const e of entries) {
    if (e.name.startsWith('.') || e.name.startsWith('_')) continue
    const full = join(INBOX, e.name)
    if (e.isDirectory()) {
      const files = readdirSync(full)
        .filter((f) => IMG_EXT.has(extOf(f)) && !f.startsWith('.'))
        .sort()
        .map((f) => join(full, f))
      if (files.length) jobs.push({ title: prettify(e.name), files, dir: full, dirName: e.name })
      else console.log(`pasta sem imagens (ignorada): ${e.name}`)
    } else if (e.isFile() && IMG_EXT.has(extOf(e.name))) {
      loose.push(full)
    }
  }
  if (loose.length) jobs.unshift({ title: 'Entrega Horizon', files: loose, dir: null, dirName: null })
  return jobs
}

const env = loadEnv()
const G = env.GUILD_ID || '1170774977738448930'
const client = new Client({ intents: [GatewayIntentBits.Guilds] })

client.once(Events.ClientReady, async () => {
  try {
    const guild = await client.guilds.fetch(G)
    await guild.channels.fetch().catch(() => {})
    const beforeAfter = guild.channels.cache.find((c) => c.name === '📸・before-after')
    if (!beforeAfter || !beforeAfter.isTextBased()) throw new Error('canal before-after nao encontrado')
    const orderCh = guild.channels.cache.find((c) => c.name === '🧾・order-camo')
    const orderMention = orderCh ? `<#${orderCh.id}>` : '#order-camo'

    const jobs = scanJobs()
    if (!jobs.length) {
      console.log(`Nenhuma prova pra enviar em ${INBOX}`)
      return
    }
    for (const job of jobs) {
      job.files = job.files.filter((f) => {
        const size = statSync(f).size
        if (size > MAX_BYTES) {
          console.log(`AVISO arquivo grande demais, pulando: ${f} (${(size / 1024 / 1024).toFixed(1)}MB)`)
          return false
        }
        return true
      })
    }
    const ready = jobs.filter((j) => j.files.length)
    if (dryRun) {
      console.log('DRY RUN, nada sera enviado:')
      for (const j of ready) console.log(`${j.title}: ${j.files.length} imagem(ns)`)
      return
    }

    let posted = 0
    for (const job of ready) {
      const displayTitle = job.title.replace(/ DMZ$/i, '').trim() || job.title
      const caption =
        `## ${displayTitle} entregue ✅\n\n` +
        `Camo DMZ finalizada na conta do cliente, manual do começo ao fim. Prints do resultado em sequência.\n\n` +
        `Quer desbloquear a sua também? Abre um ticket em ${orderMention}.\n\n` +
        `EN: DMZ camo completed on the client's account, fully manual. Screenshots above. Want yours done too? Open a ticket in ${orderMention}.`
      for (let i = 0; i < job.files.length; i += 10) {
        const chunk = job.files.slice(i, i + 10)
        await beforeAfter.send({
          content: i === 0 ? caption : undefined,
          files: chunk.map((f) => new AttachmentBuilder(f)),
        })
      }
      posted++
      console.log(`postado: ${job.title} (${job.files.length} imagem(ns))`)

      mkdirSync(POSTED, { recursive: true })
      const stamp = new Date().toISOString().slice(0, 10)
      if (job.dir) {
        renameSync(job.dir, join(POSTED, `${stamp}-${job.dirName}`))
      } else {
        const looseDir = join(POSTED, `${stamp}-solta`)
        mkdirSync(looseDir, { recursive: true })
        for (const f of job.files) renameSync(f, join(looseDir, f.split(/[\\/]/).pop()))
      }
    }
    console.log(`post-proofs done: ${posted} entrega(s) enviada(s) para #${beforeAfter.name}`)
  } catch (e) {
    console.error('ERRO:', e)
    process.exitCode = 1
  } finally {
    client.destroy()
  }
})
client.login(env.DISCORD_TOKEN).catch((e) => { console.error('login falhou:', e.message); process.exit(1) })
