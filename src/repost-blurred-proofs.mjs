// Apaga os posts antigos do bot no #before-after e reposta cada print
// em uma mensagem propria, em ordem de progressao da maestria DMZ:
// Chiral (1/3), Ripple Tide (2/3) e Helio (3/3).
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

const here = dirname(fileURLToPath(import.meta.url))
const BLURRED = join(here, '..', 'proofs-blurred-v2')

const JOBS = [
  {
    file: 'chiral-dmz/alex-chiral.jpg',
    title: 'Chiral DMZ (1/3) concluída',
    pt: 'Quiral liberada no DMZ, a primeira das três maestrias do modo. Print logo depois do desbloqueio, nome do cliente borrado por privacidade.',
    en: 'Chiral unlocked in DMZ, the first of the three mode masteries. Screenshot right after the unlock, client name blurred for privacy.',
  },
  {
    file: 'chiral-dmz/vitor-chiral.jpg',
    title: 'Chiral DMZ (1/3) concluída',
    pt: 'Mais uma Quiral entregue no DMZ (1/3), print pós entrega com o nome do cliente borrado.',
    en: 'Another Chiral delivered in DMZ (1/3), post delivery screenshot with the client name blurred.',
  },
  {
    file: 'ripple-tide-dmz/alexx-ripple-tide.jpg',
    title: 'Ripple Tide DMZ (2/3) concluída',
    pt: 'Maré Ondulada liberada no DMZ, segunda das três maestrias do modo. Print de entrega logo após o desbloqueio, nome borrado por privacidade.',
    en: 'Ripple Tide unlocked in DMZ, the second of the three mode masteries. Delivery screenshot right after the unlock, name blurred for privacy.',
  },
  {
    file: 'ripple-tide-dmz/vitor-ripple-tide.jpg',
    title: 'Ripple Tide DMZ (2/3) concluída',
    pt: 'Segunda entrega da Maré Ondulada no DMZ (2/3), já equipada na tela de maestria. Print pós entrega, nome do cliente borrado.',
    en: 'Second Ripple Tide delivery in DMZ (2/3), already equipped on the Mastery screen. Post delivery screenshot, client name blurred.',
  },
  {
    file: 'helio-dmz/vitor-helio.jpg',
    title: 'Helio DMZ (3/3) concluída',
    pt: 'Hélio fecha o DMZ 3/3, as três maestrias do modo completas. Print final da entrega, nome do cliente borrado por privacidade.',
    en: 'Helio closes DMZ 3/3, all three mode masteries complete. Final delivery screenshot, client name blurred for privacy.',
  },
]

const env = loadEnv()
const G = env.GUILD_ID || '1170774977738448930'
const client = new Client({ intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages] })

client.once(Events.ClientReady, async () => {
  try {
    const guild = await client.guilds.fetch(G)
    await guild.channels.fetch().catch(() => {})
    const channel = guild.channels.cache.find((c) => c.name === '📸・before-after')
    if (!channel?.isTextBased()) throw new Error('canal before-after nao encontrado')
    const orderCh = guild.channels.cache.find((c) => c.name === '🧾・order-camo')
    const orderMention = orderCh ? `<#${orderCh.id}>` : '#order-camo'

    const recent = await channel.messages.fetch({ limit: 50 }).catch(() => null)
    const oldBot = recent ? [...recent.values()].filter((m) => m.author.id === client.user.id) : []
    for (const m of oldBot) {
      await m.delete().catch((e) => console.log(`falha ao apagar ${m.id}: ${e.message}`))
    }
    console.log(`mensagens antigas do bot apagadas: ${oldBot.length}`)

    let sent = 0
    for (const job of JOBS) {
      const path = join(BLURRED, job.file)
      if (!existsSync(path)) {
        console.log(`AVISO arquivo nao encontrado, pulando: ${job.file}`)
        continue
      }
      const titleEn = job.title.replace('concluída', 'completed')
      const content =
        `**${job.title}**\n` +
        `${job.pt} Quer a sua também? Abra um ticket em ${orderMention}.\n\n` +
        `**${titleEn}**\n` +
        `${job.en} Want yours too? Open a ticket in ${orderMention}.`
      const msg = await channel.send({ content, files: [new AttachmentBuilder(path)] })
      sent++
      console.log(`postado: ${job.file} msg=${msg.id}`)
    }
    console.log(`repost-blurred-proofs done: ${sent} mensagem(ns), 1 print por mensagem`)
  } catch (e) {
    console.error('ERRO:', e)
    process.exitCode = 1
  } finally {
    client.destroy()
  }
})
client.login(env.DISCORD_TOKEN).catch((e) => { console.error('login falhou:', e.message); process.exit(1) })
