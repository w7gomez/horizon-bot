// Dá o cargo ✅・Verified para todos os membros humanos que ainda não têm.
// Uso: node src/grant-verified-all.mjs [--dry-run]
import { Client, GatewayIntentBits, PermissionFlagsBits, Routes } from 'discord.js'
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
const dryRun = process.argv.includes('--dry-run')
const VERIFIED_ID = '1583532142414139614'
const client = new Client({
  // Sem GuildMembers: essa intent privilegiada está desligada no portal.
  // A listagem vai por REST (guild.members.fetch) mesmo assim.
  intents: [GatewayIntentBits.Guilds],
})

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

client.once('ready', async () => {
  try {
    const guild = await client.guilds.fetch(env.GUILD_ID)
    await guild.roles.fetch().catch(() => {})
    const verified = guild.roles.cache.get(VERIFIED_ID) || guild.roles.cache.find((r) => r.name === '✅・Verified')
    if (!verified) throw new Error('cargo Verified não encontrado')
    const memberRole = guild.roles.cache.get('1170774977738448933') || guild.roles.cache.find((r) => r.name === 'Member')

    const me = guild.members.me || (await guild.members.fetch(client.user.id).catch(() => null))
    console.log(`Servidor: ${guild.name}`)
    console.log(`Cargo: ${verified.name} (${verified.id}) posição=${verified.position}`)
    console.log(`Bot: maior cargo posição=${me?.roles.highest.position} gerencia cargos=${me?.permissions.has(PermissionFlagsBits.ManageRoles)}`)
    if (!me?.permissions.has(PermissionFlagsBits.ManageRoles)) throw new Error('bot sem permissão ManageRoles')
    if (me.roles.highest.position <= verified.position) {
      throw new Error(`hierarquia: bot (${me.roles.highest.position}) precisa ficar acima do Verified (${verified.position})`)
    }

    const canMember = !!(memberRole && me && me.roles.highest.position > memberRole.position)
    console.log(`Cargo Member: ${memberRole ? `${memberRole.name} posição=${memberRole.position}` : 'não encontrado'} | bot consegue dar=${canMember}`)

    console.log('Buscando membros via REST puro...')
    const humans = []
    let after = '0'
    for (let page = 0; page < 20; page++) {
      const batch = await client.rest.get(Routes.guildMembers(guild.id), { query: { limit: 1000, after } })
      if (!batch?.length) break
      for (const m of batch) if (!m.user?.bot) humans.push(m)
      console.log(`  página ${page + 1}: ${batch.length} membros (humanos=${humans.length})`)
      if (batch.length < 1000) break
      after = batch[batch.length - 1].user.id
    }
    const needs = (m) => !m.roles.includes(verified.id) || (canMember && memberRole && !m.roles.includes(memberRole.id))
    const missing = humans.filter(needs)
    console.log(`Membros humanos: ${humans.length} | pendentes: ${missing.length} | em dia: ${humans.length - missing.length}`)

    if (dryRun) {
      console.log('DRY-RUN: nada foi alterado')
      return
    }

    let ok = 0
    let fail = 0
    for (const [i, member] of missing.entries()) {
      try {
        if (!member.roles.includes(verified.id)) await client.rest.put(Routes.guildMemberRole(guild.id, member.user.id, verified.id))
        if (canMember && memberRole && !member.roles.includes(memberRole.id)) await client.rest.put(Routes.guildMemberRole(guild.id, member.user.id, memberRole.id))
        ok++
      } catch (e) {
        fail++
        console.log(`FALHOU ${member.user.tag}: ${e.message}`)
      }
      if ((i + 1) % 50 === 0) console.log(`Progresso: ${i + 1}/${missing.length} (ok=${ok} falhas=${fail})`)
      if (i < missing.length - 1) await sleep(150)
    }
    console.log(`CONCLUÍDO ok=${ok} falhas=${fail} total=${missing.length}`)
  } catch (e) {
    console.error('ERRO:', e.message)
    process.exitCode = 1
  } finally {
    client.destroy()
    process.exit(process.exitCode || 0)
  }
})

client.login(env.DISCORD_TOKEN).catch((e) => { console.error('login falhou:', e.message); process.exit(1) })
