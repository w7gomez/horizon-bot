// Horizon Camo Bot — sistema de tickets proprio. Idioma/plataforma: Onboarding nativo do Discord.
// Token lido do .env (mesmo arquivo do scratch: ../.env ou ./.env). Nunca imprime o token.

import { readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  MessageFlags,
  Client, GatewayIntentBits, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle,
  ChannelType, PermissionFlagsBits, AttachmentBuilder, Events,
} from "discord.js";
import { ticketModal, readAnswers, ticketMessage } from "./ticket-ui.js";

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
const PURPLE = 0x7c3aed;
const ORDERS_CATEGORY = "🎨・ORDERS / PEDIDOS";
const STAFF_ROLE_NAMES = ["Support", "Team Horizon", "Moderator", "Administrator", "Co-Founder", "Founder"];
// Cargos marcados quando um ticket e aberto.
const TICKET_PING_ROLE_NAMES = ["Team Horizon", "Support"];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const client = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages],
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
  return channel ? `<#${channel.id}>` : "#order-camo";
}

client.once(Events.ClientReady, async (readyClient) => {
  console.log(`Online como ${readyClient.user.tag}`);
  try {
    readyClient.user.setActivity("🎨 MW4 camo progress", { type: 3 }); // Watching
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
  const isForm = interaction.isModalSubmit() && interaction.customId.startsWith("ticketform:");
  if (!interaction.isButton() && !isForm) return;
  const guild = interaction.guild;
  if (!guild) return;
  const customId = interaction.customId;

  try {
    // ===== Clique no painel: abre o formulario =====
    if (customId.startsWith("ticket:")) {
      await interaction.showModal(ticketModal(customId.split(":")[1]));
      return;
    }

    // ===== Staff assume o ticket =====
    if (customId === "ticketclaim") {
      if (!interaction.member.roles.cache.some((r) => STAFF_ROLE_NAMES.includes(r.name))) {
        await interaction.reply({ content: "Staff only • Só a equipe.", flags: MessageFlags.Ephemeral });
        return;
      }
      const embed = EmbedBuilder.from(interaction.message.embeds[0]);
      embed.addFields({ name: "Handled by • Atendido por", value: `<@${interaction.user.id}>` });
      const [, close] = interaction.message.components[0].components;
      await interaction.update({ embeds: [embed], components: [new ActionRowBuilder().addComponents(ButtonBuilder.from(close))] });
      return;
    }

    // ===== Formulario enviado: cria o ticket =====
    if (isForm) {
      const type = customId.split(":")[1];
      await interaction.deferReply({ flags: MessageFlags.Ephemeral });
      const category = await ensureOrdersCategory(guild);
      const existing = guild.channels.cache.find(
        (c) => c.isTextBased() && c.parentId === category.id && c.topic?.includes(`user:${interaction.user.id}`),
      );
      if (existing) {
        await interaction.editReply(`⚠️ You already have an open ticket • Você já tem um ticket aberto: ${botChannelMention(existing)}`);
        return;
      }
      const prefix = { camo: "🎨", package: "✨", support: "❓" }[type] || "🎨";
      const cleanName = interaction.user.username.toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 24) || "cliente";
      const staffIds = STAFF_ROLE_NAMES
        .map((n) => guild.roles.cache.find((r) => r.name === n)?.id)
        .filter(Boolean);
      const overwrites = [
        { id: guild.id, deny: [PermissionFlagsBits.ViewChannel] },
        {
          id: interaction.user.id,
          allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.AttachFiles],
        },
        {
          id: client.user.id,
          allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.ManageMessages],
        },
        ...staffIds.map((id) => ({
          id,
          allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory],
        })),
      ];
      const channel = await guild.channels.create({
        name: `${prefix}-${cleanName}`,
        type: ChannelType.GuildText,
        parent: category.id,
        topic: `user:${interaction.user.id} type:${type}`,
        permissionOverwrites: overwrites,
      });
      const answers = readAnswers(type, (id) => interaction.fields.getTextInputValue(id));
      const message = ticketMessage({ type, userId: interaction.user.id, channelId: channel.id, answers, iconURL: guild.iconURL() });
      const teamIds = TICKET_PING_ROLE_NAMES
        .map((n) => guild.roles.cache.find((r) => r.name === n)?.id)
        .filter(Boolean);
      await channel.send({
        ...message,
        content: [message.content, ...teamIds.map((id) => `<@&${id}>`)].join(" "),
        allowedMentions: { users: [interaction.user.id], roles: teamIds },
      });
      await interaction.editReply(`✅ Ticket created • Ticket criado: ${botChannelMention(channel)}`);
      return;
    }

    // ===== Fechar ticket (confirmacao) =====
    if (customId.startsWith("ticketclose:")) {
      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId(customId.replace("ticketclose:", "ticketconfirm:"))
          .setLabel("⚠️ Confirmar fechamento • Confirm close")
          .setStyle(ButtonStyle.Danger),
      );
      await interaction.reply({ content: "Fechar este ticket? • Close this ticket?", components: [row], flags: MessageFlags.Ephemeral });
      return;
    }

    if (customId.startsWith("ticketconfirm:")) {
      const channelId = customId.split(":")[1];
      await interaction.deferReply({ flags: MessageFlags.Ephemeral });
      const channel = guild.channels.cache.get(channelId) || (await guild.channels.fetch(channelId).catch(() => null));
      if (!channel) {
        await interaction.editReply("⚠️ Canal não encontrado • Channel not found");
        return;
      }
      try {
        const messages = await channel.messages.fetch({ limit: 100 });
        const lines = [...messages.values()]
          .sort((a, b) => a.createdTimestamp - b.createdTimestamp)
          .map((m) => {
            const atts = [...m.attachments.values()].map((a) => a.url).join(" ");
            return `[${new Date(m.createdTimestamp).toISOString()}] ${m.author.tag}: ${m.content || ""} ${atts}`.trim();
          });
        const transcript = Buffer.from(lines.join("\n"), "utf8");
        const logs =
          findChannel(guild, "📝・logs-ticket") || findChannel(guild, "📝・logs");
        if (logs) {
          const summary = new EmbedBuilder()
            .setTitle("🔒 Ticket fechado • Ticket closed")
            .setColor(PURPLE)
            .addFields(
              { name: "Canal • Channel", value: channel.name, inline: true },
              { name: "Aberto por • Opened by", value: channel.topic || "-", inline: true },
              { name: "Fechado por • Closed by", value: `${interaction.user.tag}`, inline: true },
            );
          await logs.send({ embeds: [summary], files: [new AttachmentBuilder(transcript, { name: "transcript.txt" })] });
        }
      } catch (e) {
        console.error("Falha transcript:", e.message);
      }
      await channel.send("🔒 Fechando • Closing…").catch(() => {});
      await interaction.editReply("✅ Fechado • Closed — transcript enviado pros logs.");
      await sleep(3000);
      await channel.delete("Ticket closed • Pedido encerrado").catch((e) => console.error("Falha deletar canal:", e.message));
      return;
    }
  } catch (e) {
    console.error("Erro interaction:", e.message);
    try {
      if (interaction.deferred || interaction.replied) await interaction.editReply("⚠️ Algo deu errado • Something went wrong");
      else await interaction.reply({ content: "⚠️ Algo deu errado • Something went wrong", flags: MessageFlags.Ephemeral });
    } catch {}
  }
});

client.login(TOKEN).catch((e) => {
  console.error("Falha login:", e.message);
  process.exit(1);
});
