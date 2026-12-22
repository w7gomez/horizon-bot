// Corrige o post da Helio DMZ removendo a segunda foto duplicada
// (a foto WhatsApp era o mesmo print Quiral do Alexx, ja postado em Chiral).
import { readFileSync, existsSync } from 'node:fs'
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
const env = loadEnv()
const G = env.GUILD_ID || '1170774977738448930'
const MSG_ID = '1583536740067708939'
const here = dirname(fileURLToPath(import.meta.url))
const file = join(here, '..', 'proofs-posted', '2026-12-18-helio-dmz', 'Vitor-Hélio.jpeg')
const client = new Client({ intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages] })

client.once(Events.ClientReady, async () => {
  try {
    if (!existsSync(file)) throw new Error(`arquivo nao encontrado: ${file}`)
    const guild = await client.guilds.fetch(G)
    await guild.channels.fetch().catch(() => {})
    const channel = guild.channels.cache.find((c) => c.name === '📸・before-after')
    if (!channel?.isTextBased()) throw new Error('canal before-after nao encontrado')
    const recent = await channel.messages.fetch({ limit: 10 }).catch(() => null)
    const msg = recent?.get(MSG_ID) || (await channel.messages.fetch(MSG_ID).catch(() => null))
    if (!msg) throw new Error(`mensagem ${MSG_ID} nao encontrada no canal`)
    console.log(`antes: ${msg.attachments.size} anexo(s) | ${JSON.stringify(msg.content.slice(0, 60))}`)
    await msg.edit({ files: [new AttachmentBuilder(file)] })
    const after = await channel.messages.fetch(MSG_ID)
    console.log(`depois: ${after.attachments.size} anexo(s)`)
    console.log('fix-helio-proof done')
  } catch (e) {
    console.error('ERRO:', e)
    process.exitCode = 1
  } finally {
    client.destroy()
  }
})
client.login(env.DISCORD_TOKEN).catch((e) => { console.error('login falhou:', e.message); process.exit(1) })
