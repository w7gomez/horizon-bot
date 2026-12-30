// Segura o cliente que ficou parado: avisa a equipe quando ninguem respondeu e chama o cliente uma vez no dia seguinte.
import { ChannelType, Events } from "discord.js";
import { parseTicket } from "./analytics.js";
import { STEPS, nudgeText } from "./ticket-ui.js";

const STAFF_CHANNEL = "📣・avisos-staff";
const MIN = 6e4;
const HOUR = 60 * MIN;
const CHECK_EVERY = 5 * MIN;
const ALERT_AFTER = 10 * MIN;
const CLAIMED_AFTER = 30 * MIN; // quem assumiu ganha mais tempo para escrever
// Com fim, como o aviso: se o bot ficar fora do ar, ele nao volta mexendo em ticket antigo.
const NUDGE = [24 * HOUR, 30 * HOUR]; // mesmo horario em que a pessoa entrou, nunca de madrugada por conta do bot
const within = ([from, to], age) => age >= from && age < to;

export async function checkTicket(channel, { staffChannel, teamIds, now = Date.now() }) {
  const ticket = parseTicket(channel.topic);
  if (!ticket) return;
  const age = now - channel.createdTimestamp;
  const nudge = within(NUDGE, age) && channel.topic.endsWith(" auto");
  const member = channel.guild.members.cache.get(ticket.userId);
  if (!member) return; // quem ja saiu do servidor nao espera resposta

  const messages = [...(await channel.messages.fetch({ limit: 100 })).values()];
  const people = messages.filter((m) => !m.author.bot);
  const claimed = messages.some((m) => m.author.bot && m.embeds[0]?.fields?.length);
  const team = people.filter((m) => m.author.id !== ticket.userId);
  const lastTeam = Math.max(...team.map((m) => m.createdTimestamp));

  // O que ficou sem resposta: o cliente escreveu ou o bot marcou a equipe (ticket aberto, pedido feito).
  // Ticket que a gente abriu para chamar alguem nao marca a equipe: ninguem esta esperando ate ele responder.
  const pings = (m) => m.author.bot && m.content.includes("<@&");
  const pending = messages.filter((m) => m.createdTimestamp > lastTeam && (!m.author.bot || pings(m)));
  const last = Math.max(...pending.map((m) => m.createdTimestamp));
  // A espera conta da primeira mensagem sem resposta; insistir nao zera o relogio. Pedido feito comeca outra espera.
  const lastPing = Math.max(...pending.filter(pings).map((m) => m.createdTimestamp));
  const since = Math.min(...pending.map((m) => m.createdTimestamp).filter((t) => t >= lastPing));
  if (now - since >= (claimed && !team.length ? CLAIMED_AFTER : ALERT_AFTER) && now - last < HOUR) {
    const warnings = [...(await staffChannel.messages.fetch({ limit: 100 })).values()]
      .filter((m) => m.author.bot && m.createdTimestamp >= since && m.content.includes(`<#${channel.id}>`)).map((m) => m.createdTimestamp);
    // Um aviso por espera; se o cliente insistir, outro so depois de uma hora.
    const warned = warnings.some((t) => t >= last || now - t < HOUR);
    const what = team.length ? `o cliente escreveu por último em <#${channel.id}> e está sem resposta.` : `ninguém respondeu <#${channel.id}> ainda, e o cliente está esperando.`;
    if (!warned) await staffChannel.send({ content: [...teamIds.map((id) => `<@&${id}>`), what].join(" "), allowedMentions: { roles: teamIds } });
    return;
  }
  // So chama quem parou no meio: pedido feito nao tem mais botao de passo.
  if (!nudge || claimed) return;
  const ordered = !messages.some((m) => m.components.some((r) => r.components.some((c) => STEPS.some((p) => c.customId?.startsWith(p)))));
  const text = nudgeText({ lang: member.roles.cache.some((r) => r.name === "🇺🇸・English") ? "en" : "br", ...ticket });
  if (people.length || ordered || messages.some((m) => m.author.bot && m.content.startsWith(text.split("?")[0]))) return;
  await channel.send({ content: text, allowedMentions: { users: [ticket.userId] } });
}

// Avisa no privado de quem cuida; privado fechado ou fora do ar, volta para o canal da equipe.
export async function checkWithFallback(channel, { privateChat, staffChannel, teamIds, now }) {
  if (privateChat) {
    try {
      return await checkTicket(channel, { staffChannel: privateChat, teamIds: [], now });
    } catch (e) {
      console.error("Falha no aviso privado:", e.message);
    }
  }
  return checkTicket(channel, { staffChannel, teamIds, now });
}

export function startFollowUp(client, { guildId, category, teamRoleNames, alertUserId }) {
  async function run() {
    const guild = client.guilds.cache.get(guildId);
    const channels = guild?.channels.cache;
    const staffChannel = channels?.find((c) => c.name === STAFF_CHANNEL);
    if (!staffChannel) return console.error(`Canal ${STAFF_CHANNEL} nao encontrado: sem aviso de ticket parado.`);
    const teamIds = teamRoleNames.map((n) => guild.roles.cache.find((r) => r.name === n)?.id).filter(Boolean);
    const privateChat = await client.users.createDM(alertUserId).catch((e) => console.error("Privado indisponivel:", e.message));
    const parent = channels.find((c) => c.type === ChannelType.GuildCategory && c.name === category);
    for (const channel of channels.filter((c) => c.parentId === parent?.id && c.type === ChannelType.GuildText).values()) {
      await checkWithFallback(channel, { privateChat, staffChannel, teamIds }).catch((e) => console.error("Falha aviso de ticket:", e.message));
    }
  }
  client.once(Events.ClientReady, () => setInterval(run, CHECK_EVERY).unref());
}
