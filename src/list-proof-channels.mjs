// Lista canais da categoria REVIEWS & PROOFS: tipo, mensagens recentes e anexos.
import { readFileSync, existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Client, GatewayIntentBits, Events, ChannelType } from 'discord.js'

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
const client = new Client({ intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages] })

client.once(Events.ClientReady, async () => {
  try {
    const guild = await client.guilds.fetch(G)
    await guild.channels.fetch().catch(() => {})
    const targets = guild.channels.cache.filter((c) =>
      ['📸・before-after', '⭐・reviews', '🎬・show-your-camo'].includes(c.name),
    )
    for (const ch of targets.values()) {
      console.log(`\n## ${ch.name} id=${ch.id} type=${ch.type} (${ChannelType[ch.type]}) parent=${ch.parent?.name || '-'}`)
      if (ch.type === ChannelType.GuildForum) {
        const active = await ch.threads.fetchActive().catch(() => null)
        const threads = active ? [...active.threads.values()] : []
        console.log(`  threads ativos: ${threads.length}`)
        for (const t of threads.slice(0, 20)) {
          const starter = await t.fetchStarterMessage().catch(() => null)
          const atts = starter ? starter.attachments.size : '?'
          console.log(`  - post "${t.name}" msgCount=${t.messageCount} anexosStarter=${atts} conteudo=${JSON.stringify((starter?.content || '').slice(0, 120))}`)
        }
      } else if (ch.isTextBased()) {
        const msgs = await ch.messages.fetch({ limit: 10 }).catch(() => null)
        if (!msgs) { console.log('  sem leitura de mensagens'); continue }
        const sorted = [...msgs.values()].sort((a, b) => a.createdTimestamp - b.createdTimestamp)
        console.log(`  ultimas ${sorted.length} mensagens lidas`)
        for (const m of sorted) {
          console.log(`  - msg=${m.id} autor=${m.author.tag} anexos=${m.attachments.size} embeds=${m.embeds.length} conteudo=${JSON.stringify(m.content.slice(0, 140))}`)
        }
      }
    }
  } catch (e) {
    console.error('ERRO:', e)
  } finally {
    client.destroy()
    process.exit(0)
  }
})
client.login(env.DISCORD_TOKEN).catch((e) => { console.error('login falhou:', e.message); process.exit(1) })
