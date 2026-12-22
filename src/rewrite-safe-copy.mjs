// Passada de linguagem segura + welcome hub estilo concorrente:
// descrição do servidor, categoria de camos, start-here, preços (intro manual +
// links quebrados), rules/FAQ sem palavras gatilho, tópicos e embed do verify
// como hub de navegação. Mantém imagens, cores e botões existentes.
import { Client, GatewayIntentBits, EmbedBuilder, ChannelType } from 'discord.js'
import { readFileSync, existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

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
const client = new Client({ intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages] })

const GUILD_DESC = [
  'Serviço de camuflagens para MW4 e Warzone, feito jogando na sua conta pelo PlayStation, com login por QR Code e sem senha.',
  'Camo service for MW4 and Warzone, played manually on your account via PlayStation QR login. No password.',
  'Pedidos e preços no servidor. Orders and prices inside.',
].join('\n')

const RULES_PT_OLD = '• O serviço é manual, jogando na sua conta. Sem hack, sem glitch e sem bot lobby. A gente só faz o que foi combinado no ticket.'
const RULES_PT_NEW = '• O serviço é manual, jogando na sua conta, com o jogo rodando normal. Nada de programa de terceiros. A gente só faz o que foi fechado no ticket.'
const RULES_EN_OLD = '• The service is manual, played on your account. No hacks, no glitches, no bot lobbies. We only do what was agreed in the ticket.'
const RULES_EN_NEW = '• The service is manual, played on your account, game running normally. No third-party software. We only do what was locked in the ticket.'

async function botEmbedMsg(channel, titlePart) {
  if (!channel) return null
  const msgs = await channel.messages.fetch({ limit: 20 }).catch(() => null)
  if (!msgs) return null
  return (
    msgs.find((m) => m.author.id === client.user.id && m.embeds.length > 0 && (!titlePart || (m.embeds[0].title || '').includes(titlePart))) || null
  )
}

function rebuild(embed, overrides = {}) {
  const b = new EmbedBuilder()
    .setTitle(overrides.title ?? embed.title)
    .setColor(embed.color ?? 0x5865f2)
  const descText = overrides.description ?? embed.description ?? ''
  if (descText) b.setDescription(descText)
  const image = overrides.image ?? embed.image?.url
  if (image) b.setImage(image)
  if (embed.footer?.text) b.setFooter({ text: embed.footer.text })
  const fields = overrides.fields ?? embed.fields ?? []
  if (fields.length) b.setFields(fields)
  return b
}

async function main() {
  await client.login(env.DISCORD_TOKEN)
  const guild = await client.guilds.fetch(env.GUILD_ID)
  await guild.channels.fetch()
  const byName = (name) => guild.channels.cache.find((c) => c.name === name)
  console.log('Online como', client.user.tag)

  // 1) Descrição do servidor
  try {
    await guild.edit({ description: GUILD_DESC })
    console.log('GUILD_DESC: ok')
  } catch (e) {
    console.log('GUILD_DESC: FALHOU -', e.message)
  }

  // 2) Categoria de camos
  const camoCat = guild.channels.cache.find(
    (c) => c.type === ChannelType.GuildCategory && (c.name.includes('CAMO UNLOCKS') || c.name.includes('CAMO PROGRESS')),
  )
  if (camoCat && camoCat.name.includes('UNLOCKS')) {
    try {
      await camoCat.setName('🎨・CAMO PROGRESS')
      console.log('CATEGORIA: renomeada pra CAMO PROGRESS')
    } catch (e) {
      console.log('CATEGORIA: FALHOU -', e.message)
    }
  } else {
    console.log('CATEGORIA: já estava ok ou não achou')
  }

  const pricesCh = byName('💰・prices')
  const orderCh = byName('🧾・order-camo')
  const rulesCh = byName('📜・rules')
  const welcomeCh = byName('🏠・welcome')
  const verifyCh = byName('✅・verify')
  const startCh = byName('📌・start-here')
  const mention = (ch, fallback) => (ch ? `<#${ch.id}>` : fallback)
  const pricesMention = mention(pricesCh, '#prices')
  const orderMention = mention(orderCh, '#order-camo')

  // 3) Start-here (mensagem com botões) + captura da imagem do banner
  const startMsgs = startCh ? await startCh.messages.fetch({ limit: 10 }).catch(() => null) : null
  const startMsg =
    startMsgs?.find((m) => m.author.id === client.user.id && m.components.length > 0) ||
    startMsgs?.find((m) => m.author.id === client.user.id && m.embeds.length > 0)
  const bannerUrl = startMsg?.embeds?.[0]?.image?.url || null
  if (startMsg) {
    const desc = [
      '🇧🇷',
      `1. Preços: ${pricesMention}`,
      '2. Escolhe a camo em CAMO PROGRESS',
      `3. Pede aqui: ${orderMention}`,
      'A gente joga na sua conta pelo PlayStation, login por QR Code, sem senha. Tudo manual, com o jogo rodando normal. No final você recebe prints/vídeo.',
      '',
      '🇺🇸',
      `1. Prices: ${pricesMention}`,
      '2. Pick a camo under CAMO PROGRESS',
      `3. Order here: ${orderMention}`,
      'We play on your account via PlayStation, QR Code login, no password. Fully manual, normal gameplay. Screenshots/video at delivery.',
    ].join('\n')
    await startMsg.edit({ embeds: [rebuild(startMsg.embeds[0], { description: desc })] })
    console.log('START-HERE: ok')
  } else {
    console.log('START-HERE: mensagem não achada')
  }

  // 4) Verify vira hub de navegação estilo concorrente (botão continua o mesmo)
  const verifyMsgs = verifyCh ? await verifyCh.messages.fetch({ limit: 10 }).catch(() => null) : null
  const verifyMsg =
    verifyMsgs?.find((m) => m.author.id === client.user.id && m.components.length > 0) ||
    verifyMsgs?.find((m) => m.author.id === client.user.id && m.embeds.length > 0)
  if (verifyMsg) {
    const desc = [
      '🇧🇷',
      '» Verifica no servidor aqui:',
      `${mention(verifyCh, '#verify')} clica no botão abaixo, leva 2 segundos`,
      '',
      '» Pega teus cargos aqui:',
      `${mention(welcomeCh, '#welcome')} 🇧🇷 🎮 💻 🟢`,
      '',
      '» Lê as regras aqui:',
      mention(rulesCh, '#rules'),
      '',
      '» Preços e pedidos:',
      `${pricesMention} · ${orderMention}`,
      '',
      '💎 Explora tudo que a gente oferece! Progresso manual na sua conta, login por QR Code no PlayStation, sem senha.',
      '',
      '🇺🇸',
      '» Verify in the server here:',
      `${mention(verifyCh, '#verify')} hit the button below, takes 2 seconds`,
      '',
      '» Grab your roles here:',
      `${mention(welcomeCh, '#welcome')} 🇺🇸 🎮 💻 🟢`,
      '',
      '» Read our rules here:',
      mention(rulesCh, '#rules'),
      '',
      '» Prices and ordering:',
      `${pricesMention} · ${orderMention}`,
      '',
      '💎 Explore everything we offer! Manual camo progress on your account, PlayStation QR login, no password.',
    ].join('\n')
    await verifyMsg.edit({
      embeds: [rebuild(verifyMsg.embeds[0], { title: '👋 Welcome to Horizon | MW4 & Warzone Camo Service', description: desc, image: bannerUrl })],
    })
    console.log('VERIFY HUB: ok')
  } else {
    console.log('VERIFY HUB: mensagem não achada')
  }

  // 5) Preços: intro manual + links <#>
  const warzoneForum = byName('🎨・warzone')
  const dmzForum = byName('🎨・dmz')
  const priceJobs = [
    {
      titlePart: 'PRICES & ORDER',
      fix: (fields) =>
        fields.map((f) => {
          if (f.name.includes('Português') && !f.value.includes('programa de terceiros'))
            return { ...f, value: f.value + '\n\nO serviço é manual, jogando na sua conta pelo PlayStation. Sem atalho e sem programa de terceiros.' }
          if (f.name.includes('English') && !f.value.includes('third-party'))
            return { ...f, value: f.value + '\n\nThe service is manual, played on your account via PlayStation. No shortcuts, no third-party software.' }
          return f
        }),
    },
    {
      titlePart: 'WARZONE MASTERY',
      fix: (fields) =>
        fields.map((f) => ({
          ...f,
          value: f.value
            .replace('Detalhe completo: <#>', warzoneForum ? `Detalhe completo: <#${warzoneForum.id}>` : 'Detalhe completo: no fórum de Warzone')
            .replace('Full details: <#>', warzoneForum ? `Full details: <#${warzoneForum.id}>` : 'Full details: in the Warzone forum'),
        })),
    },
    {
      titlePart: 'DMZ MASTERY',
      fix: (fields) =>
        fields.map((f) => ({
          ...f,
          value: f.value
            .replace('Detalhe completo: <#>', dmzForum ? `Detalhe completo: <#${dmzForum.id}>` : 'Detalhe completo: no fórum de DMZ')
            .replace('Full details: <#>', dmzForum ? `Full details: <#${dmzForum.id}>` : 'Full details: in the DMZ forum'),
        })),
    },
  ]
  for (const job of priceJobs) {
    const m = await botEmbedMsg(pricesCh, job.titlePart)
    if (!m) { console.log(`PRICES ${job.titlePart}: não achou`); continue }
    const e = m.embeds[0]
    await m.edit({ embeds: [rebuild(e, { fields: job.fix(e.fields ?? []) })] })
    console.log(`PRICES ${job.titlePart}: ok`)
  }

  // 6) Rules: troca o bullet manual
  const rulesMsg = await botEmbedMsg(rulesCh, 'Regras')
  if (rulesMsg) {
    const embeds = rulesMsg.embeds.map((e) =>
      rebuild(e, {
        description: (e.description || '').replace(RULES_PT_OLD, RULES_PT_NEW).replace(RULES_EN_OLD, RULES_EN_NEW),
      }),
    )
    await rulesMsg.edit({ embeds })
    console.log('RULES: ok')
  } else console.log('RULES: não achou')

  // 7) FAQ: renomeia o campo com palavras gatilho
  const faqJobs = [
    { chName: '🇧🇷・faq', match: 'hack ou glitch', name: 'É manual mesmo?', value: 'É. A gente joga na sua conta com o jogo rodando normal, nada de programa de terceiros. Só o que foi fechado no ticket.' },
    { chName: '🇺🇸・faq', match: 'hacks or glitches', name: 'Is it really manual?', value: 'Yes. We play on your account with the game running normally, no third-party software. Only what was locked in the ticket.' },
  ]
  for (const job of faqJobs) {
    const m = await botEmbedMsg(byName(job.chName))
    if (!m) { console.log(`FAQ ${job.chName}: não achou`); continue }
    const e = m.embeds[0]
    const fields = (e.fields ?? []).map((f) => (f.name.toLowerCase().includes(job.match) ? { ...f, name: job.name, value: job.value } : f))
    await m.edit({ embeds: [rebuild(e, { fields })] })
    console.log(`FAQ ${job.chName}: ok`)
  }

  // 8) Tópicos dos canais principais
  const topics = {
    '📌・start-here': 'Começa aqui: preços, camos e como pedir | Start here: prices, camos and how to order',
    '✅・verify': 'Verifica aqui pra entrar no servidor | Verify here to enter the server',
    '💰・prices': 'Resumo de preços. Detalhe de cada camo no fórum | Price summary. Details are in the forum',
    '🧾・order-camo': 'Abre um ticket pra pedir sua camo | Open a ticket to order your camo',
    '📜・rules': 'Regras do servidor | Server rules',
  }
  for (const [name, topic] of Object.entries(topics)) {
    const ch = byName(name)
    if (!ch) continue
    console.log(`TOPICO ${name} atual: ${JSON.stringify(ch.topic)}`)
    try {
      await ch.setTopic(topic)
      console.log(`TOPICO ${name}: ok`)
    } catch (e) {
      console.log(`TOPICO ${name}: FALHOU -`, e.message)
    }
  }

  console.log('rewrite-safe-copy done')
}

main()
  .catch((e) => { console.error('ERRO', e); process.exitCode = 1 })
  .finally(async () => { client.destroy() })
