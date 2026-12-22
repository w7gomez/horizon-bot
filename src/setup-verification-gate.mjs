// Portao de verificacao: cargo Verified + permissoes por categoria/canal.
// - @everyone so ve 📜・rules e ✅・verify (categoria START HERE libera, resto fecha)
// - Verified libera vendas/foruns/reviews/pedidos; chat e FAQ separados por idioma
// Uso: node src/setup-verification-gate.mjs
import { readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  Client, GatewayIntentBits, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle,
  ChannelType, PermissionFlagsBits, Events,
} from "discord.js";

function loadEnv() {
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
  process.exit(1);
}

const env = loadEnv();
const GUILD_ID = env.GUILD_ID || "1170774977738448930";
const PURPLE = 0x7c3aed;
const VERIFIED_ROLE_NAME = "✅・Verified";
const STAFF_ROLE_NAMES = ["Support", "Team Horizon", "Moderator", "Administrator", "Co-Founder", "Founder"];
const REASON = "Verification gate • Portao de verificacao";

const client = new Client({ intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages] });

client.once(Events.ClientReady, async () => {
  try {
    const guild = await client.guilds.fetch(GUILD_ID);
    await guild.channels.fetch();
    await guild.roles.fetch().catch(() => {});

    // ===== Cargo de verificacao =====
    let verifiedRole = guild.roles.cache.find((r) => r.name === VERIFIED_ROLE_NAME);
    if (!verifiedRole) {
      verifiedRole = await guild.roles.create({
        name: VERIFIED_ROLE_NAME,
        color: 0x57f287,
        hoist: false,
        mentionable: false,
        reason: REASON,
      });
      console.log(`Cargo criado: ${verifiedRole.name} (${verifiedRole.id})`);
    } else {
      console.log(`Cargo ja existe: ${verifiedRole.name} (${verifiedRole.id})`);
    }

    const brasilRole = guild.roles.cache.find((r) => r.name === "🇧🇷・Brasil");
    const englishRole = guild.roles.cache.find((r) => r.name === "🇺🇸・English");
    if (!brasilRole) console.log("⚠️ cargo 🇧🇷・Brasil nao encontrado");
    if (!englishRole) console.log("⚠️ cargo 🇺🇸・English nao encontrado");

    const botMember = await guild.members.fetch(client.user.id).catch(() => null);
    const botRole = botMember?.roles.highest;
    const staffIds = STAFF_ROLE_NAMES.map((n) => guild.roles.cache.find((r) => r.name === n)?.id).filter(Boolean);
    const allowIds = [...new Set([verifiedRole.id, ...staffIds, botRole && botRole.id !== guild.id ? botRole.id : null].filter(Boolean))];

    async function gate(obj, allowEveryone, extraAllowIds = []) {
      if (!obj) return;
      try {
        await obj.permissionOverwrites.edit(guild.roles.everyone.id, { ViewChannel: allowEveryone }, { reason: REASON });
      } catch (e) {
        console.log(`⚠️ overwrite @everyone falhou em ${obj.name}: ${e.message}`);
      }
      for (const id of [...new Set([...allowIds, ...extraAllowIds].filter(Boolean))]) {
        try {
          await obj.permissionOverwrites.edit(id, { ViewChannel: true }, { reason: REASON });
        } catch (e) {
          console.log(`⚠️ overwrite cargo ${id} falhou em ${obj.name}: ${e.message}`);
        }
      }
    }

    const categories = guild.channels.cache.filter((c) => c.type === ChannelType.GuildCategory);
    const startCat = categories.find((c) => c.name.includes("START HERE"));
    const adminCat = categories.find((c) => c.name.includes("ADMINISTRAÇÃO"));
    const communityCat = categories.find((c) => c.name.includes("COMMUNITY"));
    if (!startCat || !communityCat) throw new Error("Categoria START HERE ou COMMUNITY nao encontrada");

    const textIn = (cat, name) => guild.channels.cache.find((c) => c.parentId === cat.id && c.name === name) || null;

    // ===== Canal ✅・verify =====
    let verifyChannel = textIn(startCat, "✅・verify");
    if (!verifyChannel) {
      verifyChannel = await guild.channels.create({
        name: "✅・verify",
        type: ChannelType.GuildText,
        parent: startCat.id,
        topic: "Verificação • Verification",
        reason: REASON,
      });
      console.log(`Canal criado: ${verifyChannel.name}`);
    }

    // ===== FAQ separado por idioma =====
    let faqBR = textIn(startCat, "🇧🇷・faq") || textIn(startCat, "❓・faq");
    if (faqBR && faqBR.name === "❓・faq") {
      await faqBR.setName("🇧🇷・faq", REASON);
      console.log("FAQ renomeado -> 🇧🇷・faq");
    }
    if (!faqBR) {
      faqBR = await guild.channels.create({ name: "🇧🇷・faq", type: ChannelType.GuildText, parent: startCat.id, reason: REASON });
      console.log("Canal criado: 🇧🇷・faq");
    }
    let faqEN = textIn(startCat, "🇺🇸・faq");
    if (!faqEN) {
      faqEN = await guild.channels.create({ name: "🇺🇸・faq", type: ChannelType.GuildText, parent: startCat.id, reason: REASON });
      console.log("Canal criado: 🇺🇸・faq");
    }

    // ===== Chat separado por idioma =====
    let chatBR = textIn(communityCat, "🇧🇷・chat-br") || textIn(communityCat, "💬・general");
    if (chatBR && chatBR.name === "💬・general") {
      await chatBR.setName("🇧🇷・chat-br", REASON);
      console.log("general renomeado -> 🇧🇷・chat-br");
    }
    if (!chatBR) {
      chatBR = await guild.channels.create({ name: "🇧🇷・chat-br", type: ChannelType.GuildText, parent: communityCat.id, reason: REASON });
      console.log("Canal criado: 🇧🇷・chat-br");
    }
    let chatEN = textIn(communityCat, "🇺🇸・chat-en");
    if (!chatEN) {
      chatEN = await guild.channels.create({ name: "🇺🇸・chat-en", type: ChannelType.GuildText, parent: communityCat.id, reason: REASON });
      console.log("Canal criado: 🇺🇸・chat-en");
    }

    // ===== Permissoes: categorias =====
    for (const cat of categories.values()) {
      if (adminCat && cat.id === adminCat.id) {
        console.log(`= sem mexer: ${cat.name}`);
        continue;
      }
      await gate(cat, cat.id === startCat.id);
      console.log(`categoria ${cat.id === startCat.id ? "ABERTA" : "FECHADA p/ @everyone"}: ${cat.name}`);
    }

    // ===== Permissoes: canais do START HERE =====
    for (const ch of guild.channels.cache.filter((c) => c.parentId === startCat.id).values()) {
      const open = ch.name === "📜・rules" || ch.id === verifyChannel.id;
      const extra = [];
      if (ch.id === faqBR.id && brasilRole) extra.push(brasilRole.id);
      if (ch.id === faqEN.id && englishRole) extra.push(englishRole.id);
      await gate(ch, open, extra);
      console.log(`canal START ${open ? "ABERTO" : "FECHADO p/ @everyone"}: ${ch.name}`);
    }

    // ===== Permissoes: welcome + chats por idioma =====
    const welcomeCh = guild.channels.cache.find((c) => c.name === "🏠・welcome");
    await gate(welcomeCh, false);
    console.log("canal FECHADO p/ @everyone: 🏠・welcome");
    await gate(chatBR, false, brasilRole ? [brasilRole.id] : []);
    console.log("canal idioma: 🇧🇷・chat-br");
    await gate(chatEN, false, englishRole ? [englishRole.id] : []);
    console.log("canal idioma: 🇺🇸・chat-en");

    // ===== FAQ BR: mantem so o embed PT =====
    try {
      const msgs = await faqBR.messages.fetch({ limit: 10 });
      const m = msgs.find((x) => x.author.id === client.user.id && x.embeds.length > 1);
      if (m) {
        await m.edit({ embeds: [m.embeds[0].toJSON()] });
        console.log("FAQ BR: embed EN removido");
      }
    } catch (e) {
      console.log("⚠️ editar FAQ BR falhou:", e.message);
    }

    // ===== FAQ EN: posta embed EN =====
    try {
      const recent = await faqEN.messages.fetch({ limit: 10 }).catch(() => null);
      const has = recent?.some((m) => m.author.id === client.user.id && m.embeds.some((e) => e.title === "FAQ 🇺🇸"));
      if (!has) {
        const enFaq = new EmbedBuilder()
          .setTitle("FAQ 🇺🇸")
          .setColor(PURPLE)
          .addFields(
            { name: "Which platforms?", value: "On PlayStation, on the account you play on. QR Code login, no password.", inline: false },
            { name: "Do I need to share my password?", value: "No. You scan the QR Code and approve the login on your PlayStation. We only use the account during your order.", inline: false },
            { name: "Does my progress count?", value: "Yes. What's already done comes off the price — you only pay for the rest.", inline: false },
            { name: "How long does it take?", value: "Depends on the camo and what's left. We'll give you the deadline along with your quote.", inline: false },
            { name: "Refund policy", value: "Not started yet? Full refund. Already started? We refund the part that wasn't done.", inline: false },
          );
        await faqEN.send({ embeds: [enFaq] });
        console.log("FAQ EN: embed postado");
      }
    } catch (e) {
      console.log("⚠️ postar FAQ EN falhou:", e.message);
    }

    // ===== Mensagem do ✅・verify com botao =====
    try {
      const recent = await verifyChannel.messages.fetch({ limit: 10 }).catch(() => null);
      const hasBtn = recent?.some((m) =>
        m.author.id === client.user.id &&
        m.components.some((r) => r.components.some((c) => c.customId === "verify:main")),
      );
      if (!hasBtn) {
        const rulesCh = guild.channels.cache.find((c) => c.name === "📜・rules");
        const rulesMention = rulesCh ? `<#${rulesCh.id}>` : "#rules";
        const welcomeMention = welcomeCh ? `<#${welcomeCh.id}>` : "#welcome";
        const embed = new EmbedBuilder()
          .setTitle("✅ Verificação rápida")
          .setColor(PURPLE)
          .setDescription(
            "🇧🇷\nPra liberar o servidor: confere as regras em " + rulesMention + " e clica no botão abaixo. Leva 2 segundos — aí você escolhe idioma e plataforma em " + welcomeMention + ".\n\n" +
            "🇺🇸\nTo unlock the server: check the rules in " + rulesMention + " and hit the button below. Takes 2 seconds — then pick your language and platform in " + welcomeMention + ".",
          )
          .setFooter({ text: "Horizon" });
        const row = new ActionRowBuilder().addComponents(
          new ButtonBuilder()
            .setCustomId("verify:main")
            .setLabel("✅ Verificar • Verify")
            .setStyle(ButtonStyle.Success),
        );
        await verifyChannel.send({ embeds: [embed], components: [row] });
        console.log("✅・verify: mensagem com botão postada");
      } else {
        console.log("✅・verify: botão já existia");
      }
    } catch (e) {
      console.log("⚠️ mensagem verify falhou:", e.message);
    }

    // ===== Resumo final =====
    const viewState = (obj, roleId) => {
      const o = obj?.permissionOverwrites.cache.get(roleId);
      if (!o) return "inherit";
      if (o.deny.has(PermissionFlagsBits.ViewChannel)) return "deny";
      if (o.allow.has(PermissionFlagsBits.ViewChannel)) return "allow";
      return "inherit";
    };
    console.log("\n=== RESUMO ===");
    for (const cat of guild.channels.cache.filter((c) => c.type === ChannelType.GuildCategory).values()) {
      console.log(`CAT ${cat.name} | @everyone=${viewState(cat, guild.id)} | verified=${viewState(cat, verifiedRole.id)}`);
    }
    const show = (label, ch, extraRole) => {
      if (!ch) return;
      console.log(`CH ${label} (${ch.name}) | @everyone=${viewState(ch, guild.id)} | verified=${viewState(ch, verifiedRole.id)}${extraRole ? ` | lang=${viewState(ch, extraRole.id)}` : ""}`);
    };
    show("rules", guild.channels.cache.find((c) => c.name === "📜・rules"));
    show("verify", verifyChannel);
    show("start-here", guild.channels.cache.find((c) => c.name === "📌・start-here"));
    show("welcome", welcomeCh);
    show("faq-br", faqBR, brasilRole);
    show("faq-en", faqEN, englishRole);
    show("chat-br", chatBR, brasilRole);
    show("chat-en", chatEN, englishRole);
    console.log("Fim setup verificacao.");
  } catch (e) {
    console.error("ERRO:", e.message);
  } finally {
    client.destroy();
    process.exit(0);
  }
});

client.login(env.DISCORD_TOKEN).catch((e) => { console.error("Falha login:", e.message); process.exit(1); });
