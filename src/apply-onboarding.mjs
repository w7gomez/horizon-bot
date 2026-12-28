// Aplica o Onboarding nativo. Use --dry-run para so listar. Faz backup antes em ../asset-backups.
import { readFileSync, writeFileSync } from "node:fs";
import { REST, Routes } from "discord.js";

const DRY = process.argv.includes("--dry-run");
const env = Object.fromEntries(readFileSync(new URL("../../.env", import.meta.url), "utf8")
  .split(/\r?\n/).map((l) => l.match(/^\s*(\w+)\s*=\s*["']?(.+?)["']?\s*$/)).filter(Boolean).map((m) => [m[1], m[2]]));
const G = env.GUILD_ID || "1170774977738448930";
const rest = new REST().setToken(env.DISCORD_TOKEN);

const guild = await rest.get(Routes.guild(G));
const channels = await rest.get(Routes.guildChannels(G));
const roles = await rest.get(Routes.guildRoles(G));
const onboarding = await rest.get(Routes.guildOnboarding(G));
if (!DRY) {
  const file = new URL(`../../asset-backups/onboarding-${Date.now()}.json`, import.meta.url);
  writeFileSync(file, JSON.stringify({ guild, channels, roles, onboarding }, null, 1));
  console.log("backup:", file.pathname.split("/").pop());
}

async function step(label, fn) {
  console.log(DRY ? "[dry]" : "[ok] ", label);
  if (!DRY) return fn();
}
const channel = (name) => channels.find((c) => c.name === name);
const need = (name) => { const c = channel(name); if (!c) throw new Error(`canal nao achado: ${name}`); return c; };
const roleByName = (name) => roles.find((r) => r.name === name);

// 1. cargos das perguntas
const NEW_ROLES = ["src・TikTok", "src・YouTube", "src・Instagram", "src・X", "src・Other", "want・Single camo", "want・Camo bundle", "want・Checking prices", "want・Booster"];
for (const name of NEW_ROLES) {
  if (roleByName(name)) continue;
  const role = await step(`criar cargo ${name}`, () => rest.post(Routes.guildRoles(G), { body: { name, permissions: "0", mentionable: false, hoist: false } }));
  roles.push(role ?? { id: `novo:${name}`, name });
}

// 2. onboarding
const role = (name) => { const r = roleByName(name); if (!r) throw new Error(`cargo nao achado: ${name}`); return r.id; };
const option = (title, roleNames, channelNames = [], description) => ({ title, description, role_ids: roleNames.map(role), channel_ids: channelNames.map((n) => need(n).id) });
const prompt = (i, title, required, options) => ({ id: String(i), type: 0, title, single_select: true, required, in_onboarding: true, options });
const CHAT = "Abrimos um chat só seu com a equipe • We open a private chat with our team";
const body = {
  enabled: true,
  mode: 0,
  default_channel_ids: ["🇧🇷・regras", "🇺🇸・rules", "🇧🇷・como-funciona", "🇺🇸・how-it-works", "🇧🇷・preços", "🇺🇸・prices", "📸・proofs", "🇧🇷・peça-sua-camo", "🇺🇸・order-your-camo", "🎨・warzone", "🎨・multiplayer", "🎨・dmz", "✨・base-and-prestige", "📢・announcements", "⭐・reviews", "🎬・show-your-camo", "🎯・loadouts", "👥・lfg", "💬・questions"].map((n) => need(n).id),
  prompts: [
    prompt(0, "Idioma • Language", true, [
      option("Português", ["🇧🇷・Brasil", "✅・Verified"], ["🇧🇷・chat-br", "🇧🇷・faq"]),
      option("English", ["🇺🇸・English", "✅・Verified"], ["🇺🇸・chat-en", "🇺🇸・faq"]),
    ]),
    prompt(1, "Plataforma • Platform", true, [option("PlayStation", ["🎮・PlayStation"]), option("PC", ["💻・PC"]), option("Xbox", ["🟢・Xbox"])]),
    prompt(2, "Como você achou a gente? • How did you find us?", false, ["TikTok", "YouTube", "Instagram", "X", "Other"].map((n) => option(n === "Other" ? "Outro • Other" : n, [`src・${n}`]))),
    prompt(3, "O que você procura? • What are you looking for?", false, [
      option("Uma camo • Single camo", ["want・Single camo"], [], CHAT),
      option("Pacote • Bundle", ["want・Camo bundle"], [], CHAT),
      option("Só vendo preços • Just checking prices", ["want・Checking prices"]),
      option("Quero ser booster • Become a booster", ["want・Booster"], [], "Jogar pela Horizon, quando abrir vaga • Play for Horizon when a spot opens"),
    ]),
  ],
};
await step(`onboarding: ${body.prompts.length} perguntas, ${body.default_channel_ids.length} canais padrao`, () => rest.put(Routes.guildOnboarding(G), { body }));
