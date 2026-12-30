// Horizon Camo Bot — sistema de tickets proprio. Idioma/plataforma: Onboarding nativo do Discord.
// Token lido do .env (mesmo arquivo do scratch: ../.env ou ./.env). Nunca imprime o token.

import { readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  MessageFlags,
  Client, GatewayIntentBits, EmbedBuilder,
  ChannelType, PermissionFlagsBits, Events,
} from "discord.js";
import { ticketMessage, teamMenu, closeMenu, chooseMessage, pickReply, modeReply, baseReply, orderReply, sawCurrentPrice, componentsWithout, CLOSE_REASONS, STEPS } from "./ticket-ui.js";
import { saveTicket } from "./transcript.js";
import { parseTicket, startAnalytics } from "./analytics.js";
import { startFollowUp } from "./follow-up.js";
import { feedbackInvite, startFeedback } from "./feedback.js";

function loadEnv() {
  if (process.env.DISCORD_TOKEN) {
    return { DISCORD_TOKEN: process.env.DISCORD_TOKEN, GUILD_ID: process.env.GUILD_ID };
  }
  const here = dirname(fileURLToPath(import.meta.url));
  const candidates = [
    join(process.cwd(), ".env"),
    join(process.cwd(), "..", ".env"),
    join(here, "..", ".env"),
    join(here, "..", "..", ".env"),
  ];
  for (const path of candidates) {
    if (!existsSync(path)) continue;
    const env = {};
    for (const line of readFileSync(path, "utf8").split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z_][A-Z0-9_]*)\s*=\s*(.+?)\s*$/i);
      if (m) env[m[1]] = m[2].replace(/^["']|["']$/g, "");
    }
    if (env.DISCORD_TOKEN && env.DISCORD_TOKEN !== "COLE_SEU_TOKEN_AQUI") return env;
  }
  console.error("DISCORD_TOKEN nao encontrado (.env ao lado do projeto ou na pasta acima).");
  process.exit(1);
}

const env = loadEnv();
const TOKEN = env.DISCORD_TOKEN;
const GUILD_ID = env.GUILD_ID || "1170774977738448930";
const ALERT_USER_ID = env.ALERT_USER_ID || "1105526635219927070"; // quem recebe no privado o aviso de cliente esperando
const PURPLE = 0x7c3aed;
const ORDERS_CATEGORY = "🎨・ORDERS / PEDIDOS";
const STAFF_ROLE_NAMES = ["Support", "Team Horizon", "Moderator", "Administrator", "Co-Founder", "Founder"];
// Cargos marcados quando um ticket e aberto.
const TICKET_PING_ROLE_NAMES = ["Team Horizon", "Support"];

const client = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages, GatewayIntentBits.GuildMembers],
});

function findChannel(guild, name) {
  return guild.channels.cache.find((c) => c.name === name) || null;
}

async function ensureOrdersCategory(guild) {
  let cat = guild.channels.cache.find((c) => c.type === ChannelType.GuildCategory && c.name === ORDERS_CATEGORY);
  if (!cat) {
    cat = await guild.channels.create({ name: ORDERS_CATEGORY, type: ChannelType.GuildCategory, position: 5 });
    console.log(`Categoria criada: ${ORDERS_CATEGORY}`);
  }
  return cat;
}

function botChannelMention(channel) {
  return channel ? `<#${channel.id}>` : "#ticket";
}

const logsChannel = (guild) => findChannel(guild, "📝・logs-ticket") || findChannel(guild, "📝・logs");
const isStaff = (interaction) => interaction.member.roles.cache.some((r) => STAFF_ROLE_NAMES.includes(r.name));
const opening = new Set(); // quem esta abrindo ticket agora: segura o clique duplo
const closing = new Set(); // tickets sendo salvos: dois da equipe fechando juntos gerariam dois resumos
// Resposta do formulario que ja autoriza a equipe a abrir o ticket (o texto da opcao avisa isso).
const WANTS = { "want・Single camo": "camo", "want・Camo bundle": "package" };
const MAX_AUTO_TICKETS = 40; // a categoria aguenta 50 canais: sobra espaco para quem clica no painel

const ticketOf = (guild, category, userId) => guild.channels.cache.find(
  (c) => c.isTextBased() && c.parentId === category.id && parseTicket(c.topic)?.userId === userId,
);

// Miniaturas do menu, enviadas uma vez por upload-emojis.mjs. Sem elas o menu funciona igual, so sem foto.
let camoEmojis = {};

async function createTicket(guild, category, user, { type, lang, auto = false }) {
  const prefix = { camo: "🎨", package: "✨", support: "❓" }[type] || "🎨";
  const cleanName = user.username.toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 24) || "cliente";
  const roleIds = (names) => names.map((n) => guild.roles.cache.find((r) => r.name === n)?.id).filter(Boolean);
  const { ViewChannel, SendMessages, ReadMessageHistory, AttachFiles, ManageMessages } = PermissionFlagsBits;
  const channel = await guild.channels.create({
    name: `${prefix}-${cleanName}`,
    type: ChannelType.GuildText,
    parent: category.id,
    topic: `user:${user.id} type:${type}${auto ? " auto" : ""}`,
    permissionOverwrites: [
      { id: guild.id, deny: [ViewChannel] },
      { id: user.id, allow: [ViewChannel, SendMessages, ReadMessageHistory, AttachFiles] },
      { id: client.user.id, allow: [ViewChannel, SendMessages, ReadMessageHistory, ManageMessages] },
      ...roleIds(STAFF_ROLE_NAMES).map((id) => ({ id, allow: [ViewChannel, SendMessages, ReadMessageHistory] })),
    ],
  });
  const message = ticketMessage({ type, userId: user.id, lang, emojis: camoEmojis });
  const teamIds = roleIds(TICKET_PING_ROLE_NAMES);
  try {
    await channel.send({
      ...message,
      content: `${message.content}\n${teamIds.map((id) => `<@&${id}>`).join(" ")}`.trim(),
      allowedMentions: { users: [user.id], roles: teamIds },
    });
  } catch (e) {
    // Canal vazio contaria como ticket aberto e o cliente nao conseguiria abrir outro.
    await channel.delete("Ticket sem mensagem de abertura").catch((err) => console.error("Falha ao apagar ticket vazio:", err.message));
    throw e;
  }
  return channel;
}

// Quem respondeu no formulario que quer camo ou pacote ja cai num ticket aberto.
async function openFromForm(member) {
  const names = member.roles.cache.map((r) => r.name);
  const want = Object.keys(WANTS).find((n) => names.includes(n));
  if (!want || names.some((n) => STAFF_ROLE_NAMES.includes(n)) || opening.has(member.id)) return;
  opening.add(member.id);
  try {
    const category = await ensureOrdersCategory(member.guild);
    if (ticketOf(member.guild, category, member.id)) return;
    if (member.guild.channels.cache.filter((c) => c.parentId === category.id).size >= MAX_AUTO_TICKETS) {
      console.error("Tickets demais abertos: o formulario parou de abrir novos.");
      return;
    }
    await createTicket(member.guild, category, member.user, { type: WANTS[want], lang: names.includes("🇺🇸・English") ? "en" : "br", auto: true });
  } finally {
    opening.delete(member.id);
  }
}
startAnalytics(client, { guildId: GUILD_ID, staffRoleNames: STAFF_ROLE_NAMES, onAnswered: openFromForm });
startFollowUp(client, { guildId: GUILD_ID, category: ORDERS_CATEGORY, teamRoleNames: TICKET_PING_ROLE_NAMES, alertUserId: ALERT_USER_ID });
startFeedback(client, { guildId: GUILD_ID, logsChannel, reviewsChannel: (guild) => findChannel(guild, "⭐・reviews"), isStaff });

client.once(Events.ClientReady, async (readyClient) => {
  console.log(`Online como ${readyClient.user.tag}`);
  try {
    readyClient.user.setActivity("MW4 camo progress", { type: 3 }); // Watching
    camoEmojis = await readyClient.application?.emojis.fetch()
      .then((all) => Object.fromEntries(all.map((e) => [e.name.replaceAll("_", "-"), e.id])))
      .catch((e) => { console.error("Falha ao ler as miniaturas:", e.message); }) ?? {};
    const guild = await readyClient.guilds.fetch(GUILD_ID).catch(() => null);
    if (guild) {
      await guild.channels.fetch().catch(() => {});
      await ensureOrdersCategory(guild).catch((e) => console.error("Falha categoria ORDERS:", e.message));
    }
  } catch (e) {
    console.error("Erro no ready:", e.message);
  }
});

client.on(Events.InteractionCreate, async (interaction) => {
  if (!interaction.isButton() && !interaction.isStringSelectMenu()) return;
  const guild = interaction.guild;
  if (!guild) return;
  const customId = interaction.customId;
  let locked = false, closingId = null;

  try {
    // ===== Acoes da equipe =====
    if (customId === "ticketteam") {
      if (!isStaff(interaction)) {
        await interaction.reply({ content: "Esse botão é da equipe • This button is for staff", flags: MessageFlags.Ephemeral });
        return;
      }
      const claimed = Boolean(interaction.message.embeds[0]?.fields?.length);
      await interaction.reply({ components: [teamMenu(interaction.message.id, interaction.channel.id, claimed)], flags: MessageFlags.Ephemeral });
      return;
    }

    // Sem id: botao dos tickets abertos antes de 28/12, que fica na propria mensagem.
    if (customId === "ticketclaim" || customId.startsWith("ticketclaim:")) {
      if (!isStaff(interaction)) {
        await interaction.reply({ content: "Só a equipe • Staff only", flags: MessageFlags.Ephemeral });
        return;
      }
      const messageId = customId.split(":")[1];
      const message = messageId ? await interaction.channel.messages.fetch(messageId) : interaction.message;
      const embed = EmbedBuilder.from(message.embeds[0]);
      if (embed.data.image) embed.setImage(`attachment://${embed.data.image.url.split("?")[0].split("/").pop()}`); // com o link do CDN, a foto apareceria duas vezes
      if (!message.embeds[0].fields?.length) embed.addFields({ name: "Quem está te atendendo • Handled by", value: `<@${interaction.user.id}>` });
      if (!messageId) {
        await interaction.update({ embeds: [embed, ...message.embeds.slice(1)], components: componentsWithout(message, "ticketclaim") });
        return;
      }
      await message.edit({ embeds: [embed, ...message.embeds.slice(1)] });
      await interaction.update({ components: [teamMenu(messageId, interaction.channel.id, true)] });
      return;
    }

    // ===== Pedido do cliente, passo a passo =====
    const step = STEPS.find((p) => customId.startsWith(p));
    if (step) {
      const ticket = parseTicket(interaction.channel.topic);
      if (ticket?.userId !== interaction.user.id) {
        await interaction.reply({ content: "Só o cliente escolhe aqui • Only the customer can pick here", flags: MessageFlags.Ephemeral });
        return;
      }
      const [, lang, choice, name] = customId.split(":");
      const type = ticket.type === "package" ? "package" : "camo";
      const reply = {
        "ticketpick:": () => pickReply({ lang, type, name: interaction.values[0] }),
        "ticketsee:": () => pickReply({ lang, type, name: choice }),
        "ticketmode:": () => modeReply({ lang, type, mode: choice, emojis: camoEmojis }),
        "ticketbase:": () => baseReply({ lang, answer: choice, name }),
        "ticketagain:": () => chooseMessage({ lang, type, emojis: camoEmojis }),
        "ticketorder:": () => (sawCurrentPrice({ lang, answer: choice, name }, interaction.message.embeds[0]?.description) ? orderReply({
          lang, answer: choice, name, roleNames: interaction.member.roles.cache.map((r) => r.name),
          teamIds: guild.roles.cache.filter((r) => TICKET_PING_ROLE_NAMES.includes(r.name)).map((r) => r.id),
        }) : baseReply({ lang, answer: choice, name, priceChanged: true })),
      }[step]();
      const { components } = interaction.message; // guarda antes: o update tira os botoes tambem da mensagem em memoria
      await interaction.update({ components: componentsWithout(interaction.message, ...STEPS) });
      // Sem o passo seguinte e sem os botoes, o cliente ficaria preso: devolve os botoes para ele tocar de novo.
      await interaction.followUp(reply).catch(async (e) => {
        console.error("Falha no passo do pedido:", e.message);
        await interaction.message.edit({ components });
        await interaction.followUp({ content: "Algo deu errado, toca de novo • Something went wrong, tap again", flags: MessageFlags.Ephemeral });
      });
      return;
    }

    // ===== Clique no painel: cria o ticket na hora =====
    if (customId.startsWith("ticket:")) {
      if (opening.has(interaction.user.id)) { await interaction.deferUpdate(); return; }
      opening.add(interaction.user.id);
      locked = true;
      const type = customId.split(":")[1];
      await interaction.deferReply({ flags: MessageFlags.Ephemeral });
      const category = await ensureOrdersCategory(guild);
      const existing = ticketOf(guild, category, interaction.user.id);
      if (existing) {
        await interaction.editReply(`Seu chat já está aberto aqui • Your chat is already open here: ${botChannelMention(existing)}`);
        return;
      }
      const lang = interaction.channel.name.startsWith("🇺🇸") ? "en" : "br";
      const channel = await createTicket(guild, category, interaction.user, { type, lang });
      await interaction.editReply(lang === "en" ? `Your chat is ready, tap here: ${botChannelMention(channel)}` : `Seu chat está pronto, toca aqui: ${botChannelMention(channel)}`);
      return;
    }

    // ===== Fechar ticket: so a equipe, com motivo =====
    if (customId.startsWith("ticketclose:")) {
      if (!isStaff(interaction)) {
        await interaction.reply({ content: "Só a equipe fecha o ticket. Escreva aqui que a gente encerra. • Only staff can close the ticket. Tell us here and we'll close it.", flags: MessageFlags.Ephemeral });
        return;
      }
      await interaction.reply({ content: "Por que este ticket está fechando? Escolher já salva o histórico e apaga o canal.", components: [closeMenu(customId.split(":")[1])], flags: MessageFlags.Ephemeral });
      return;
    }

    if (interaction.isStringSelectMenu() && customId.startsWith("ticketconfirm:")) {
      if (!isStaff(interaction)) return;
      await interaction.update({ content: "Salvando o histórico...", components: [] });
      const channel = await guild.channels.fetch(customId.split(":")[1]).catch(() => null);
      const ticket = parseTicket(channel?.topic);
      if (!ticket) {
        await interaction.editReply("Ticket não encontrado.");
        return;
      }
      if (closing.has(channel.id)) {
        await interaction.editReply("Outra pessoa da equipe já está fechando este ticket.");
        return;
      }
      closing.add(channel.id);
      closingId = channel.id;
      const [reason] = interaction.values;
      try {
        await saveTicket({ channel, logs: logsChannel(guild), closedBy: interaction.user.tag, reason: CLOSE_REASONS[reason] });
      } catch (e) {
        console.error("Falha transcript:", e.message);
        await interaction.editReply(`Não consegui salvar o histórico, então o canal continua aberto. Tente de novo. Se for um arquivo grande demais, salve na mão e apague o canal. Motivo: ${e.message}`);
        return;
      }
      let note = "Histórico salvo. Fechando o canal.";
      if (reason === "delivered" && ticket.type !== "support") {
        const sent = await client.users.send(ticket.userId, feedbackInvite()).then(() => true, () => false);
        note += sent ? " Pedi a opinião do cliente no privado." : ` Não consegui pedir a opinião no privado de <@${ticket.userId}>. Chame no privado.`;
      }
      await interaction.editReply(note);
      await channel.delete("Pedido encerrado");
      return;
    }
  } catch (e) {
    console.error("Erro interaction:", e.message);
    try {
      if (interaction.deferred || interaction.replied) await interaction.editReply("Algo deu errado • Something went wrong");
      else await interaction.reply({ content: "Algo deu errado • Something went wrong", flags: MessageFlags.Ephemeral });
    } catch {}
  } finally {
    if (locked) opening.delete(interaction.user.id);
    if (closingId) closing.delete(closingId);
  }
});

// Sem isto, um erro de conexao derruba o processo inteiro.
client.on(Events.Error, (e) => console.error("Erro do Discord:", e.message));

client.login(TOKEN).catch((e) => {
  console.error("Falha login:", e.message);
  process.exit(1);
});
