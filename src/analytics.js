// Registra em #analytics quem entra, responde, sai e abre ticket. O painel do elojob le estas linhas:
// mudar o formato de "Entrou:" ou "Saiu:" quebra a tela Discord de la (src/discord.js).
import { Events, GuildMemberFlags } from "discord.js";
import { fetchAll } from "./transcript.js";

const ANALYTICS_CHANNEL = "📊・analytics";
// Convites por origem, todos caem no como-funciona.
const INVITES = { "rk8YFwaKMr": "Axadasz", "XVbENUD4cF": "Instagram" };
const DAY = 864e5;
const HOUR = 36e5;
// Quem respondeu o formulario com o bot fora do ar: so olha quem entrou ha pouco, para nao abrir ticket para antigo.
const RECOVER_DAYS = 2;
const RECOVER_WAIT = 6e4; // no deploy, a copia antiga do bot ainda pode estar terminando

// prompts: [{ title, options: [{ title, roleIds }] }]
function answersOf(roleIds, prompts) {
  return Object.fromEntries(prompts.flatMap((p) => {
    const hit = p.options.find((o) => o.roleIds.length && o.roleIds.every((id) => roleIds.includes(id)));
    return hit ? [[p.title, hit.title]] : [];
  }));
}

export function parseTicket(topic) {
  const [, userId, type] = topic?.match(/user:(\d+) type:(\w+)/) || [];
  return userId ? { userId, type } : null;
}

export function startAnalytics(client, { guildId, staffRoleNames, onAnswered }) {
  let guild, prompts = [], uses = new Map();
  const channel = () => guild?.channels.cache.find((c) => c.name === ANALYTICS_CHANNEL);
  const isStaff = (m) => m.roles.cache.some((r) => staffRoleNames.includes(r.name));
  const skip = (m) => !guild || m.guild.id !== guildId || m.user.bot;
  const safe = (fn) => async (...args) => { try { await fn(...args); } catch (e) { console.error("Falha analytics:", e.message); } };
  const say = (content) => channel()?.send({ content, allowedMentions: { parse: [] } });
  const completed = (m) => m.flags.has(GuildMemberFlags.CompletedOnboarding);
  const answersText = (m) => Object.values(answersOf([...m.roles.cache.keys()], prompts)).join(", ");

  // shortcut: duas entradas no mesmo segundo podem trocar a origem, trocar se entrar muita gente de uma vez
  async function source() {
    const now = await guild.invites.fetch({ cache: false });
    const hit = now.find((i) => i.uses > (uses.get(i.code) ?? 0));
    uses = new Map(now.map((i) => [i.code, i.uses]));
    return hit ? INVITES[hit.code] || `convite ${hit.code}` : "origem não identificada";
  }

  async function answered(m) {
    // O registro nao pode custar o ticket do cliente.
    await say(`Respondeu: <@${m.id}> (${m.user.tag}), ${answersText(m) || "sem respostas"}`)?.catch((e) => console.error("Falha analytics:", e.message));
    await onAnswered?.(m);
  }

  // O canal #analytics e a memoria: quem ja tem linha "Respondeu" ou "Abriu ticket" foi atendido.
  async function recover(people) {
    await new Promise((r) => setTimeout(r, RECOVER_WAIT));
    if (!people.length || !channel()) return;
    // shortcut: le o canal inteiro, ler so os ultimos dias se passar de alguns milhares de linhas
    const lines = (await fetchAll(channel())).map((m) => m.content).filter((t) => /^(Respondeu|Abriu ticket):/.test(t));
    for (const m of people) {
      if (lines.some((t) => t.includes(`<@${m.id}>`)) || !guild.members.cache.has(m.id)) continue;
      await answered(m).catch((e) => console.error("Falha ao recuperar ticket:", e.message));
    }
  }

  client.once(Events.ClientReady, safe(async () => {
    const g = await client.guilds.fetch(guildId);
    await Promise.all([g.channels.fetch(), g.members.fetch()]);
    const [onboarding, invites] = await Promise.all([g.fetchOnboarding(), g.invites.fetch({ cache: false })]);
    prompts = onboarding.prompts.map((p) => ({ title: p.title, options: p.options.map((o) => ({ title: o.title, roleIds: [...o.roles.keys()] })) }));
    uses = new Map(invites.map((i) => [i.code, i.uses]));
    const missed = [...g.members.cache.values()].filter((m) => !m.user.bot && completed(m) && Date.now() - m.joinedTimestamp < RECOVER_DAYS * DAY);
    guild = g; // daqui em diante os eventos cuidam: nada pode esperar entre a lista acima e esta linha
    await recover(missed);
  }));

  client.on(Events.GuildMemberAdd, safe(async (m) => {
    if (skip(m)) return;
    const from = await source().catch(() => "origem não identificada");
    await say(`Entrou: <@${m.id}> (${m.user.tag}), ${from}`);
  }));

  client.on(Events.GuildMemberUpdate, safe(async (before, m) => {
    if (skip(m) || completed(before) || !completed(m)) return;
    await new Promise((r) => setTimeout(r, 3000)); // os cargos das respostas podem chegar logo depois
    await answered(await m.fetch(true));
  }));

  client.on(Events.GuildMemberRemove, safe(async (m) => {
    const stayed = Date.now() - (m.joinedTimestamp ?? 0);
    if (skip(m) || stayed > 30 * DAY || isStaff(m)) return;
    const time = stayed < HOUR ? `${Math.round(stayed / 6e4)} min` : stayed < 2 * DAY ? `${Math.round(stayed / HOUR)} h` : `${Math.round(stayed / DAY)} dias`;
    await say(`Saiu: ${m.user.tag}, ficou ${time}, ${answersText(m) || "sem respostas"}`);
  }));

  client.on(Events.ChannelCreate, safe(async (c) => {
    const ticket = guild && c.guild.id === guildId && parseTicket(c.topic);
    if (!ticket) return;
    await say(`Abriu ticket: <@${ticket.userId}>, ${{ camo: "uma camo", package: "pacote" }[ticket.type] || "suporte"}${c.topic.endsWith(" auto") ? ", pelo formulário" : ""}`);
  }));
}
