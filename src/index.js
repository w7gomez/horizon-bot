// Horizon Camo Bot — cargos por botao (idioma/plataforma) + sistema de tickets proprio.
// Token lido do .env (mesmo arquivo do scratch: ../.env ou ./.env). Nunca imprime o token.

import { readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  MessageFlags,
  Client, GatewayIntentBits, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle,
  ChannelType, PermissionFlagsBits, AttachmentBuilder, Events,
} from "discord.js";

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
const VERIFIED_ROLE_NAME = "✅・Verified";
const MEMBER_ROLE_NAME = "Member";
const MEMBER_ROLE_ID = "1170774977738448933";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const client = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages],
});

function findChannel(guild, name) {
  return guild.channels.cache.find((c) => c.name === name) || null;
}

function getVerifiedRole(guild) {
  return guild.roles.cache.find((r) => r.name === VERIFIED_ROLE_NAME) || null;
}

function getMemberRole(guild) {
  return guild.roles.cache.get(MEMBER_ROLE_ID) || guild.roles.cache.find((r) => r.name === MEMBER_ROLE_NAME) || null;
}

async function addMemberRole(member) {
  const role = getMemberRole(member.guild);
  if (role && !member.roles.cache.has(role.id)) await member.roles.add(role);
}

function verifyChannelMention(guild) {
  const ch = findChannel(guild, "✅・verify");
  return ch ? `<#${ch.id}>` : "#verify";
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
  if (!interaction.isButton()) return;
  const guild = interaction.guild;
  if (!guild) return;
  const customId = interaction.customId;

  try {
    // ===== Verificacao (portao de entrada) =====
    if (customId === "verify:main") {
      await interaction.deferReply({ flags: MessageFlags.Ephemeral });
      const verifiedRole = getVerifiedRole(guild);
      const member = interaction.member;
      if (!verifiedRole || !member) {
        await interaction.editReply("⚠️ Verificação indisponível no momento • Verification unavailable right now");
        return;
      }
      const welcomeCh = findChannel(guild, "🏠・welcome");
      const welcomeMention = welcomeCh ? `<#${welcomeCh.id}>` : "#welcome";
      if (member.roles.cache.has(verifiedRole.id)) {
        await addMemberRole(member).catch((e) => console.error("Falha cargo Member:", e.message));
        await interaction.editReply(`✅ Você já está verificado • You're already verified\n🇧🇷 Escolhe idioma e plataforma em ${welcomeMention}.\n🇺🇸 Pick your language and platform in ${welcomeMention}.`);
        return;
      }
      try {
        await member.roles.add(verifiedRole);
        await addMemberRole(member).catch((e) => console.error("Falha cargo Member:", e.message));
        await interaction.editReply(`✅ Verificado! • Verified!\n🇧🇷 Agora escolhe idioma e plataforma em ${welcomeMention}.\n🇺🇸 Now pick your language and platform in ${welcomeMention}.`);
      } catch (e) {
        console.error("Falha verificar:", e.message);
        await interaction.editReply(
          "⚠️ Não consegui liberar seu acesso • I couldn't unlock your access.\n" +
          "🇧🇷 Admin: arraste o cargo **Horizon Camo Bot** pro topo (Server Settings → Roles).\n" +
          "🇺🇸 Admin: drag the **Horizon Camo Bot** role to the top (Server Settings → Roles).",
        );
      }
      return;
    }

    // ===== Cargos por botao (toggle, idioma/plataforma exclusivos) =====
    if (customId.startsWith("rolelang:") || customId.startsWith("roleplat:")) {
      const kind = customId.startsWith("rolelang:") ? "lang" : "plat";
      const roleId = customId.split(":")[1];
      await interaction.deferReply({ flags: MessageFlags.Ephemeral });
      const role = guild.roles.cache.get(roleId);
      const member = interaction.member;
      if (!role || !member) {
        await interaction.editReply("⚠️ Cargo não encontrado • Role not found");
        return;
      }
      const verifiedRole = getVerifiedRole(guild);
      if (verifiedRole && !member.roles.cache.has(verifiedRole.id)) {
        await interaction.editReply(`🔒 Primeiro a verificação • Verify first\n🇧🇷 Clica no botão em ${verifyChannelMention(guild)} e depois volta aqui.\n🇺🇸 Click the button in ${verifyChannelMention(guild)} and come back here.`);
        return;
      }
      const group = kind === "lang"
        ? guild.roles.cache.filter((r) => r.name.startsWith("🇧🇷") || r.name.startsWith("🇺🇸"))
        : guild.roles.cache.filter((r) => r.name.startsWith("🎮") || r.name.startsWith("💻") || r.name.startsWith("🟢"));
      try {
        if (member.roles.cache.has(roleId)) {
          await member.roles.remove(role);
          await interaction.editReply(`✅ Cargo removido • Role removed: **${role.name}**`);
        } else {
          for (const other of group.values()) {
            if (other.id !== roleId && member.roles.cache.has(other.id)) await member.roles.remove(other).catch(() => {});
          }
          await member.roles.add(role);
          await interaction.editReply(`✅ Cargo adicionado • Role added: **${role.name}**`);
        }
      } catch (e) {
        console.error("Falha cargo:", e.message);
        await interaction.editReply(
          "⚠️ Não consegui aplicar o cargo • I couldn't apply the role.\n" +
          "🇧🇷 Admin: arraste o cargo **Horizon Camo Bot** pro topo (Server Settings → Roles).\n" +
          "🇺🇸 Admin: drag the **Horizon Camo Bot** role to the top (Server Settings → Roles).",
        );
      }
      return;
    }

    // ===== Abrir ticket =====
    if (customId.startsWith("ticket:")) {
      const type = customId.split(":")[1];
      await interaction.deferReply({ flags: MessageFlags.Ephemeral });
      const ticketVerifiedRole = getVerifiedRole(guild);
      const ticketMember = interaction.member;
      if (ticketVerifiedRole && (!ticketMember || !ticketMember.roles.cache.has(ticketVerifiedRole.id))) {
        await interaction.editReply(`🔒 Primeiro a verificação • Verify first\n🇧🇷 Clica no botão em ${verifyChannelMention(guild)} e depois abre o ticket.\n🇺🇸 Click the button in ${verifyChannelMention(guild)} and then open the ticket.`);
        return;
      }
      const category = await ensureOrdersCategory(guild);
      const existing = guild.channels.cache.find(
        (c) => c.isTextBased() && c.parentId === category.id && c.topic?.includes(`user:${interaction.user.id}`),
      );
      if (existing) {
        await interaction.editReply(`⚠️ Você já tem um ticket aberto • You already have an open ticket: ${botChannelMention(existing)}`);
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
      const orderChannel = findChannel(guild, "🧾・order-camo");
      const closeRow = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId(`ticketclose:${channel.id}`)
          .setLabel("🔒 Close • Fechar")
          .setStyle(ButtonStyle.Danger),
      );
      const embed = new EmbedBuilder()
        .setTitle("🎨 Seu pedido • Your order")
        .setColor(PURPLE)
        .addFields(
          {
            name: "🇧🇷 Português",
            value:
              "Informe aqui:\n• Arma(s) e classe(s)\n• Camo desejada (e pacote, se for o caso)\n• Seu progresso atual (Gold/Platinum/etc)\n• Prazo desejado\n\nOrçamento em minutos 💜",
            inline: false,
          },
          {
            name: "🇺🇸 English",
            value:
              "Tell us here:\n• Weapon(s) and class(es)\n• Desired camo (whole package, if applicable)\n• Your current progress (Gold/Platinum/etc)\n• Desired deadline\n\nQuote in minutes 💜",
            inline: false,
          },
        )
        .setFooter({ text: `Pedido = ${orderChannel ? orderChannel.name : "order-camo"} • Ticket privado` });
      await channel.send({
        content: `<@${interaction.user.id}>`,
        embeds: [embed],
        components: [closeRow],
      });
      await interaction.editReply(`✅ Ticket criado • Ticket created: ${botChannelMention(channel)}`);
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
