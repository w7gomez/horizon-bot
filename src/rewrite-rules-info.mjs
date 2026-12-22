// Move announcements/faq/giveaways out of START HERE into a new INFO category,
// then rewrite rules and both FAQs in plain human copy (no em dash separators).
import { Client, GatewayIntentBits, EmbedBuilder, ChannelType, PermissionFlagsBits } from 'discord.js'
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

const PURPLE = 0x5865f2
const FOOT = 'Horizon • dsc.gg/teamhorizon'

const rulesPT = [
  '🚫 Anti golpe primeiro. A Horizon nunca pede sua senha nem código SMS. O login é só por QR Code no PlayStation. Se alguém te chamar no privado pedindo isso, é golpe. Leva pro ticket e avisa o staff.',
  '',
  '• O serviço é manual, jogando na sua conta, com o jogo rodando normal. Nada de programa de terceiros. A gente só faz o que foi fechado no ticket.',
  '• A gente não gasta seus COD Points nem mexe nas suas configurações além do necessário pros desafios.',
  '• Pagamento só dentro do ticket, por PIX ou cartão. Pagou pra alguém fora do ticket, a Horizon não consegue responder por isso.',
  '• Reembolso. Não começou ainda, devolve 100%. Já começou, devolve a parte que ainda falta fazer.',
  '• Preço e prazo ficam fechados no orçamento do ticket. O que você já desbloqueou abate no valor.',
  '• Enquanto o serviço estiver rolando, evita logar na conta pra não atrapalhar o progresso. Precisou entrar, avisa no ticket antes.',
  '• No final mandamos prints ou vídeo no ticket. Terminou, desconecta o aparelho e pode trocar a senha se quiser.',
  '• Mesmo sendo manual, ninguém consegue garantir 100% contra as regras da publisher. Quem pede o serviço conhece esse risco.',
  '• Respeito sempre. Sem spam, sem link de divulgação, sem flood e sem xingamento com membro ou staff.',
  '• Ticket fechado é serviço finalizado. Dúvida depois, abre um novo em Suporte.',
].join('\n')

const rulesEN = [
  "🚫 Scam check first. Horizon never asks for your password or an SMS code. Login is QR Code on PlayStation only. If someone DMs you asking for that, it is a scam. Bring it to the ticket and tell staff.",
  '',
  '• The service is manual, played on your account, game running normally. No third-party software. We only do what was locked in the ticket.',
  "• We don't spend your COD Points or change your settings beyond what the challenges need.",
  "• Payment only inside the ticket, by PIX or card. Paid someone outside the ticket, Horizon can't cover that.",
  "• Refunds. Not started yet, you get 100% back. Already started, you get back whatever is still left to do.",
  '• Price and deadline are locked in the ticket quote. Anything already unlocked comes off the price.',
  "• While the service is running, try not to log into the account so progress doesn't get messed up. Need to log in, tell us in the ticket first.",
  '• At delivery we send screenshots or video in the ticket. Done, disconnect the device and you can change your password if you want.',
  "• Even manual, nobody can promise 100% safety against the publisher's rules. Anyone ordering knows that risk.",
  '• Always respectful. No spam, no promo links, no flood, no insults to members or staff.',
  '• A closed ticket means the service is done. Questions later, open a new one under Support.',
].join('\n')

function rulesEmbeds() {
  return [
    new EmbedBuilder()
      .setTitle('Regras 🇧🇷')
      .setColor(PURPLE)
      .setDescription(rulesPT)
      .setFooter({ text: FOOT }),
    new EmbedBuilder()
      .setTitle('Rules 🇺🇸')
      .setColor(PURPLE)
      .setDescription(rulesEN)
      .setFooter({ text: FOOT }),
  ]
}

function faqPT(orderMention) {
  return new EmbedBuilder()
    .setTitle('Perguntas frequentes 🇧🇷')
    .setColor(PURPLE)
    .addFields(
      { name: 'Como funciona o pedido?', value: `Abre um ticket em ${orderMention}. A gente passa o orçamento, você paga dentro do ticket e o serviço começa. No final mandamos prints ou vídeo do resultado.` },
      { name: 'Preciso passar minha senha?', value: 'Não. Você escaneia o QR Code e aprova o login no PlayStation. A gente nunca pede senha nem código SMS.' },
      { name: 'Posso jogar na minha conta durante o serviço?', value: 'Melhor evitar logar enquanto o serviço está rolando, pode atrapalhar o progresso. Se precisar entrar, avisa no ticket antes.' },
      { name: 'O que eu já tenho desbloqueado conta?', value: 'Conta. O que já estiver feito sai do valor, você paga só o que falta.' },
      { name: 'Qual o prazo?', value: 'Depende da camo e de quanto falta fazer. O prazo vai junto com o orçamento no ticket.' },
      { name: 'Preciso ter alguma base pronta?', value: 'Algumas camos pedem base pronta, tipo Gold antes da Platinum. A gente confere o que falta antes de fechar o valor.' },
      { name: 'Quanto custa e como pago?', value: 'O valor depende da camo e do progresso atual. Pagamento por PIX ou cartão, sempre dentro do ticket.' },
      { name: 'E o reembolso?', value: 'Não começou, devolve 100%. Já começou, devolve a parte que ainda falta fazer.' },
      { name: 'É manual mesmo?', value: 'É. A gente joga na sua conta com o jogo rodando normal, nada de programa de terceiros. Só o que foi fechado no ticket.' },
      { name: 'Posso trocar a senha depois?', value: 'Pode e até recomendamos. Terminou o serviço, desconecta o aparelho e troca a senha se quiser.' },
    )
    .setFooter({ text: 'Horizon • Dúvida que não está aqui? Abre um ticket em Suporte.' })
}

function faqEN(orderMention) {
  return new EmbedBuilder()
    .setTitle('Frequently asked questions 🇺🇸')
    .setColor(PURPLE)
    .addFields(
      { name: 'How does ordering work?', value: `Open a ticket in ${orderMention}. We send the quote, you pay inside the ticket and the service starts. At delivery you get screenshots or video of the result.` },
      { name: 'Do I need to share my password?', value: 'No. You scan the QR Code and approve the login on PlayStation. We never ask for your password or an SMS code.' },
      { name: 'Can I play on my account during the service?', value: 'Better not to log in while the service is running, it can mess up progress. If you need to log in, tell us in the ticket first.' },
      { name: 'Does what I already have unlocked count?', value: "It does. Anything already done comes off the price, you pay only what's left." },
      { name: 'How long does it take?', value: 'It depends on the camo and how much is left to do. The deadline comes with the quote in your ticket.' },
      { name: 'Do I need anything ready first?', value: 'Some camos need a base done, like Gold before Platinum. We check what is missing before we lock the price.' },
      { name: 'How much is it and how do I pay?', value: 'Price depends on the camo and your current progress. Payment by PIX or card, always inside the ticket.' },
      { name: 'What about refunds?', value: 'Not started yet, you get 100% back. Already started, you get back whatever is still left to do.' },
      { name: 'Is it really manual?', value: 'Yes. We play on your account with the game running normally, no third-party software. Only what was locked in the ticket.' },
      { name: 'Should I change my password after?', value: 'You can, and we recommend it. Once the service is done, disconnect the device and change your password if you want.' },
    )
    .setFooter({ text: 'Horizon • Question not covered here? Open a ticket under Support.' })
}

async function editBotMessage(channel, embeds, label) {
  const msgs = await channel.messages.fetch({ limit: 20 }).catch(() => null)
  const target = msgs?.find((m) => m.author.id === client.user.id && m.embeds.length > 0)
  if (target) {
    await target.edit({ embeds })
    console.log(`${label}: mensagem ${target.id} editada`)
  } else {
    const sent = await channel.send({ embeds })
    console.log(`${label}: mensagem nova ${sent.id}`)
  }
}

async function main() {
  await client.login(env.DISCORD_TOKEN)
  console.log(`Online como ${client.user.tag}`)
  const guild = await client.guilds.fetch(env.GUILD_ID)
  await guild.channels.fetch()

  const byName = (name) => guild.channels.cache.find((c) => c.name === name)
  const verifiedRole = guild.roles.cache.find((r) => r.name === '✅・Verified')
  const botRole = guild.members.me.roles.cache.find((r) => r.managed) || guild.roles.cache.get(client.user.id)
  const staffRoles = guild.roles.cache.filter((r) =>
    ['👑・Founder', '🛡️・Admin', '🔨・Moderator', '🎮・Booster'].includes(r.name),
  )

  // INFO category
  let infoCat = guild.channels.cache.find((c) => c.type === ChannelType.GuildCategory && c.name.startsWith('📢・INFO'))
  if (!infoCat) {
    infoCat = await guild.channels.create({
      name: '📢・INFO',
      type: ChannelType.GuildCategory,
      reason: 'Horizon: announcements, faq and giveaways out of START HERE',
    })
    console.log(`INFO criada: ${infoCat.id}`)
  } else {
    console.log(`INFO já existe: ${infoCat.id}`)
  }

  for (const name of ['📢・announcements', '🇧🇷・faq', '🇺🇸・faq', '🎉・giveaways']) {
    const ch = byName(name)
    if (!ch) { console.log(`AVISO canal nao achado: ${name}`); continue }
    if (ch.parentId === infoCat.id) { console.log(`${name}: ja estava na INFO`); continue }
    await ch.setParent(infoCat.id, { lockPermissions: false })
    console.log(`${name}: movido pra INFO`)
  }

  // Gate INFO to verified (channel overwrites stay untouched, faq keeps language gate)
  const overwrites = [
    { id: guild.roles.everyone.id, deny: [PermissionFlagsBits.ViewChannel] },
    ...(verifiedRole ? [{ id: verifiedRole.id, allow: [PermissionFlagsBits.ViewChannel] }] : []),
    ...(botRole ? [{ id: botRole.id, allow: [PermissionFlagsBits.ViewChannel] }] : []),
    ...staffRoles.map((r) => ({ id: r.id, allow: [PermissionFlagsBits.ViewChannel] })),
  ]
  await infoCat.permissionOverwrites.set(overwrites)
  console.log('INFO: gate aplicado')

  // Category order
  const cat = (frag) => guild.channels.cache.find((c) => c.type === ChannelType.GuildCategory && c.name.includes(frag))
  const order = [
    cat('START HERE'),
    infoCat,
    cat('PRICES & ORDER'),
    cat('CAMO PROGRESS'),
    cat('REVIEWS & PROOFS'),
    cat('COMMUNITY'),
    cat('ORDERS'),
    cat('ADMINISTRAÇÃO') || cat('ADMIN'),
  ].filter(Boolean)
  for (let i = 0; i < order.length; i++) {
    try {
      await order[i].setPosition(i)
      console.log(`posicao ${i}: ${order[i].name}`)
    } catch (e) {
      console.log(`posicao ${i} (${order[i].name}) falhou: ${e.message}`)
    }
  }

  const orderCh = byName('🧾・order-camo')
  const orderMention = orderCh ? `<#${orderCh.id}>` : '#order-camo'

  const rulesCh = byName('📜・rules')
  if (rulesCh) await editBotMessage(rulesCh, rulesEmbeds(), 'rules')
  else console.log('AVISO rules nao achado')

  const faqBR = byName('🇧🇷・faq')
  if (faqBR) await editBotMessage(faqBR, [faqPT(orderMention)], 'faq BR')
  else console.log('AVISO faq BR nao achado')

  const faqENCh = byName('🇺🇸・faq')
  if (faqENCh) await editBotMessage(faqENCh, [faqEN(orderMention)], 'faq EN')
  else console.log('AVISO faq EN nao achado')

  console.log('rewrite-rules-info done')
}

main()
  .catch((e) => { console.error('ERRO', e); process.exitCode = 1 })
  .finally(async () => { client.destroy() })
