// Descricao dos canais de pedido e das duas opcoes do formulario que abrem o chat. Uso: node src/publish-descriptions.mjs [--dry-run]
// So troca descricao: o titulo das opcoes nao pode mudar, o elojob le.
import { readFileSync, writeFileSync } from "node:fs";
import { REST, Routes } from "discord.js";

const DRY = process.argv.includes("--dry-run");
const env = Object.fromEntries(readFileSync(new URL("../../.env", import.meta.url), "utf8")
  .split(/\r?\n/).map((l) => l.match(/^\s*(\w+)\s*=\s*["']?(.+?)["']?\s*$/)).filter(Boolean).map((m) => [m[1], m[2]]));
const G = env.GUILD_ID || "1170774977738448930";
const rest = new REST().setToken(env.DISCORD_TOKEN);
const TOPICS = {
  "1170774978782830683": "Escolha sua camo e veja o preço na hora",
  "1586477490879209666": "Pick your camo and see the price right away",
};
const OPENS_CHAT = "Abrimos um chat só seu com a equipe • We open a private chat with our team";
const TITLES = ["Uma camo • Single camo", "Pacote • Bundle"];

const [channels, live] = await Promise.all([rest.get(Routes.guildChannels(G)), rest.get(Routes.guildOnboarding(G))]);
const prompts = live.prompts.map((p) => ({ ...p, options: p.options.map(({ emoji, ...o }) => ({
  ...o, description: TITLES.includes(o.title) ? OPENS_CHAT : o.description,
  ...(emoji?.id || emoji?.name ? { emoji_id: emoji.id, emoji_name: emoji.name, emoji_animated: emoji.animated } : {}),
})) }));
const changed = prompts.flatMap((p) => p.options).filter((o) => o.description === OPENS_CHAT).length;
if (changed !== TITLES.length) throw new Error(`opcoes achadas: ${changed}, esperava ${TITLES.length}`);
for (const [id, topic] of Object.entries(TOPICS)) console.log(channels.find((c) => c.id === id).name, "->", topic);
console.log(TITLES.join(", "), "->", OPENS_CHAT);
if (!DRY) {
  writeFileSync(new URL(`../../asset-backups/descricoes-${Date.now()}.json`, import.meta.url), JSON.stringify({ channels, onboarding: live }, null, 1));
  for (const [id, topic] of Object.entries(TOPICS)) await rest.patch(Routes.channel(id), { body: { topic } });
  await rest.put(Routes.guildOnboarding(G), { body: { enabled: live.enabled, mode: live.mode, default_channel_ids: live.default_channel_ids, prompts } });
  console.log("publicado");
}
