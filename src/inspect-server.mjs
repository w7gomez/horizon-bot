// Inspecao temporaria: imprime embeds publicos + posts dos forums. Nao altera nada.
import { readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { Client, GatewayIntentBits, ChannelType, Events } from "discord.js";

function loadEnv() {
  const here = dirname(fileURLToPath(import.meta.url));
  for (const p of [join(process.cwd(), ".env"), join(process.cwd(), "..", ".env"), join(here, "..", ".env"), join(here, "..", "..", ".env")]) {
    if (!existsSync(p)) continue;
    const env = {};
    for (const line of readFileSync(p, "utf8").split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z_][A-Z0-9_]*)\s*=\s*(.+?)\s*$/i);
      if (m) env[m[1]] = m[2].replace(/^["']|["']$/g, "");
    }
    if (env.DISCORD_TOKEN && env.DISCORD_TOKEN !== "COLE_SEU_TOKEN_AQUI") return env;
  }
  process.exit(1);
}
const env = loadEnv();
const G = env.GUILD_ID || "1170774977738448930";
const client = new Client({ intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages] });
const trunc = (s, n = 700) => (s || "").length > n ? s.slice(0, n) + "…" : (s || "");

function dump(m, label) {
  console.log(`\n--- ${label} | msg=${m.id} autor=${m.author?.tag} ---`);
  console.log("content:", JSON.stringify(trunc(m.content, 300)));
  const rows = (m.components || []).map((r) => (r.components || []).map((c) => `${c.label || c.customId || c.emoji?.name || ""}[${c.customId || ""}]`).join(" | "));
  if (rows.length) console.log("components:", rows.join(" || "));
  (m.embeds || []).forEach((e, i) => {
    console.log(` embed[${i}] title=${JSON.stringify(e.title)} color=${e.color} image=${e.image?.url ? "SIM" : "-"} thumb=${e.thumbnail?.url ? "SIM" : "-"}`);
    if (e.description) console.log("  desc:", JSON.stringify(trunc(e.description)));
    for (const f of e.fields || []) console.log(`  field [${f.name}] inline=${f.inline}: ${JSON.stringify(trunc(f.value))}`);
    if (e.footer?.text) console.log("  footer:", JSON.stringify(e.footer.text));
  });
}

client.once(Events.ClientReady, async () => {
  try {
    const guild = await client.guilds.fetch(G);
    await guild.channels.fetch().catch(() => {});
    console.log("SERVIDOR:", guild.name, "| desc:", JSON.stringify(guild.description));
    const cats = guild.channels.cache.filter((c) => c.type === ChannelType.GuildCategory).sort((a, b) => a.position - b.position);
    for (const cat of cats.values()) {
      const kids = guild.channels.cache.filter((c) => c.parentId === cat.id).sort((a, b) => a.position - b.position);
      console.log(`\n[${cat.name}] ${[...kids.values()].map((c) => c.name).join(" · ")}`);
    }
    const publicNames = ["🇧🇷・como-funciona", "🇺🇸・how-it-works", "📸・proofs", "⭐・reviews", "📢・announcements", "🇺🇸・faq", "🇧🇷・preços", "🇺🇸・prices", "🇧🇷・faq", "🇧🇷・regras", "🇺🇸・rules", "🇧🇷・peça-sua-camo", "🇺🇸・order-your-camo"];
    for (const name of publicNames) {
      const ch = guild.channels.cache.find((c) => c.name === name);
      if (!ch) { console.log(`\n## NAO ACHOU ${name}`); continue; }
      const msgs = await ch.messages.fetch({ limit: 10 }).catch(() => null);
      console.log(`\n## ${name} (${ch.id})`);
      if (msgs) for (const m of [...msgs.values()].sort((a, b) => a.createdTimestamp - b.createdTimestamp)) {
        if (m.author.id === client.user.id) dump(m, name);
      }
    }
    const forums = guild.channels.cache.filter((c) => c.type === ChannelType.GuildForum && (c.parent?.name || "").includes("CAMO PROGRESS"));
    let threads = guild.channels.cache.filter((c) => c.isThread() && forums.has(c.parentId));
    console.log(`\n## FORUMS threads=${threads.size}`);
    if (!threads.size) {
      try { const a = await guild.threads.fetchActive(); threads = a.threads.filter((t) => forums.has(t.parentId)); } catch (e) { console.log("fetchActive falhou", e.message); }
    }
    const sorted = [...threads.values()].sort((a, b) => (forums.get(a.parentId)?.name || "").localeCompare(forums.get(b.parentId)?.name || "") || a.name.localeCompare(b.name));
    for (const t of sorted) {
      const starter = await t.fetchStarterMessage().catch(() => null);
      console.log(`\n## FORUM=${forums.get(t.parentId)?.name} POST=${t.name}`);
      if (starter) dump(starter, t.name); else console.log("starter nao encontrado");
    }
  } catch (e) {
    console.error("ERRO:", e);
  } finally {
    client.destroy();
    process.exit(0);
  }
});
client.login(env.DISCORD_TOKEN).catch((e) => { console.error("login falhou:", e.message); process.exit(1); });
