// Ajuste fino: tira o allow do cargo Verified dos canais de idioma
// (chat-br/chat-en/faq-br/faq-en) pra valer so o cargo de idioma.
// Uso: node src/fix-lang-gate.mjs
import { readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { Client, GatewayIntentBits, PermissionFlagsBits, Events } from "discord.js";

function loadEnv() {
  const here = dirname(fileURLToPath(import.meta.url));
  const candidates = [join(process.cwd(), ".env"), join(here, "..", ".env"), join(here, "..", "..", ".env")];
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
const client = new Client({ intents: [GatewayIntentBits.Guilds] });

client.once(Events.ClientReady, async () => {
  try {
    const guild = await client.guilds.fetch(GUILD_ID);
    await guild.channels.fetch();
    await guild.roles.fetch().catch(() => {});
    const verifiedRole = guild.roles.cache.find((r) => r.name === "✅・Verified");
    const brasilRole = guild.roles.cache.find((r) => r.name === "🇧🇷・Brasil");
    const englishRole = guild.roles.cache.find((r) => r.name === "🇺🇸・English");
    if (!verifiedRole) throw new Error("cargo Verified nao encontrado");

    const viewState = (obj, roleId) => {
      const o = obj?.permissionOverwrites.cache.get(roleId);
      if (!o) return "inherit";
      if (o.deny.has(PermissionFlagsBits.ViewChannel)) return "deny";
      if (o.allow.has(PermissionFlagsBits.ViewChannel)) return "allow";
      return "inherit";
    };

    const targets = [
      { ch: guild.channels.cache.find((c) => c.name === "🇧🇷・chat-br"), lang: brasilRole, label: "chat-br" },
      { ch: guild.channels.cache.find((c) => c.name === "🇺🇸・chat-en"), lang: englishRole, label: "chat-en" },
      { ch: guild.channels.cache.find((c) => c.name === "🇧🇷・faq"), lang: brasilRole, label: "faq-br" },
      { ch: guild.channels.cache.find((c) => c.name === "🇺🇸・faq"), lang: englishRole, label: "faq-en" },
    ];
    for (const t of targets) {
      if (!t.ch) { console.log(`= nao achou ${t.label}`); continue; }
      // neutraliza o allow do Verified neste canal
      await t.ch.permissionOverwrites.edit(verifiedRole.id, { ViewChannel: null }, { reason: "Language-only channel" }).catch((e) => console.log(`⚠️ neutralizar verified em ${t.label}: ${e.message}`));
      // garante @everyone deny + idioma allow
      await t.ch.permissionOverwrites.edit(guild.roles.everyone.id, { ViewChannel: false }, { reason: "Language-only channel" }).catch((e) => console.log(`⚠️ everyone deny em ${t.label}: ${e.message}`));
      if (t.lang) {
        await t.ch.permissionOverwrites.edit(t.lang.id, { ViewChannel: true }, { reason: "Language-only channel" }).catch((e) => console.log(`⚠️ lang allow em ${t.label}: ${e.message}`));
      }
      console.log(`${t.label} (${t.ch.name}) | @everyone=${viewState(t.ch, guild.id)} | verified=${viewState(t.ch, verifiedRole.id)} | lang=${t.lang ? viewState(t.ch, t.lang.id) : "?"}`);
    }
    console.log("Fim ajuste idioma.");
  } catch (e) {
    console.error("ERRO:", e.message);
  } finally {
    client.destroy();
    process.exit(0);
  }
});

client.login(env.DISCORD_TOKEN).catch((e) => { console.error("Falha login:", e.message); process.exit(1); });
