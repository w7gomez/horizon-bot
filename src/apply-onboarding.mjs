// Aplica o Onboarding nativo. Use --dry-run para so listar. Faz backup antes em ../asset-backups.
import { readFileSync, writeFileSync } from "node:fs";
import { REST, Routes, PermissionFlagsBits as P } from "discord.js";

const DRY = process.argv.includes("--dry-run");
const env = Object.fromEntries(readFileSync(new URL("../../.env", import.meta.url), "utf8")
  .split(/\r?\n/).map((l) => l.match(/^\s*(\w+)\s*=\s*["']?(.+?)["']?\s*$/)).filter(Boolean).map((m) => [m[1], m[2]]));
const G = env.GUILD_ID || "1170774977738448930";
const rest = new REST().setToken(env.DISCORD_TOKEN);

const guild = await rest.get(Routes.guild(G));
let channels = await rest.get(Routes.guildChannels(G));
let roles = await rest.get(Routes.guildRoles(G));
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
const NEW_ROLES = ["src・TikTok", "src・YouTube", "src・Discord", "src・Friend", "src・Other", "want・Single camo", "want・Camo bundle", "want・Checking prices"];
for (const name of NEW_ROLES) {
  if (roleByName(name)) continue;
  const role = await step(`criar cargo ${name}`, () => rest.post(Routes.guildRoles(G), { body: { name, permissions: "0", mentionable: false, hoist: false } }));
  roles.push(role ?? { id: `novo:${name}`, name });
}

// 2. canais
if (channel("📌・start-here")) {
  const c = need("📌・start-here");
  await step("renomear start-here -> how-it-works", () => rest.patch(Routes.channel(c.id), { body: { name: "📖・how-it-works" } }));
  c.name = "📖・how-it-works";
}
if (!channel("💬・questions")) {
  const parent = need("💬・COMMUNITY");
  const created = await step("criar canal questions", () => rest.post(Routes.guildChannels(G), { body: { name: "💬・questions", type: 0, parent_id: parent.id, permission_overwrites: parent.permission_overwrites } }));
  channels.push(created ?? { id: "novo:questions", name: "💬・questions", type: 0, parent_id: parent.id, permission_overwrites: parent.permission_overwrites });
}

// 3. permissoes: edita so os bits pedidos e mantem o resto
async function overwrite(c, roleId, { allow = 0n, deny = 0n, clear = 0n }) {
  const cur = c.permission_overwrites.find((o) => o.id === roleId);
  const a0 = BigInt(cur?.allow ?? 0), d0 = BigInt(cur?.deny ?? 0);
  const a = (a0 & ~(deny | clear)) | allow, d = (d0 & ~(allow | clear)) | deny;
  if (a === a0 && d === d0) return;
  const who = roles.find((r) => r.id === roleId)?.name ?? roleId;
  await step(`perm ${c.name} / ${who}`, () => (c.id.startsWith("novo:") ? null : rest.put(Routes.channelPermission(c.id, roleId), { body: { type: 0, allow: String(a), deny: String(d) } })));
}
const PUBLIC_CATS = ["👋・START HERE", "📢・INFO", "💸・PRICES & ORDER", "🎨・CAMO PROGRESS", "⭐・REVIEWS & PROOFS", "💬・COMMUNITY"];
const KEEP = ["✅・verify", "🏠・welcome", "🇧🇷・faq", "🇺🇸・faq", "🇧🇷・chat-br", "🇺🇸・chat-en"];
for (const catName of PUBLIC_CATS) {
  const cat = need(catName);
  for (const c of [cat, ...channels.filter((x) => x.parent_id === cat.id && !KEEP.includes(x.name))]) {
    await overwrite(c, G, { allow: P.ViewChannel, deny: c.type === 15 ? P.SendMessages : 0n });
  }
}
// esconder os canais dos botoes (sem apagar)
for (const name of ["✅・verify", "🏠・welcome"]) {
  const c = need(name);
  await overwrite(c, G, { deny: P.ViewChannel });
  for (const r of ["✅・Verified", "Member"]) {
    const role = roleByName(r);
    if (c.permission_overwrites.some((o) => o.id === role?.id)) await overwrite(c, role.id, { clear: P.ViewChannel });
  }
}

// 4. servidor
await step("canal de regras, idioma en-US, verificacao media", () => rest.patch(Routes.guild(G), { body: { rules_channel_id: need("📜・rules").id, preferred_locale: "en-US", verification_level: Math.max(2, guild.verification_level) } }));

// 5. onboarding
const role = (name) => { const r = roleByName(name); if (!r) throw new Error(`cargo nao achado: ${name}`); return r.id; };
const option = (title, roleNames, channelNames = [], description) => ({ title, description, role_ids: roleNames.map(role), channel_ids: channelNames.map((n) => need(n).id) });
const prompt = (i, title, required, options) => ({ id: String(i), type: 0, title, single_select: true, required, in_onboarding: true, options });
const body = {
  enabled: true,
  mode: 0,
  default_channel_ids: ["📜・rules", "📖・how-it-works", "💰・prices", "📸・before-after", "🧾・order-camo", "⭐・reviews", "🎬・show-your-camo", "🎯・loadouts", "👥・lfg", "💬・questions"].map((n) => need(n).id),
  prompts: [
    prompt(0, "Language", true, [
      option("English", ["🇺🇸・English", "✅・Verified"], ["🇺🇸・chat-en", "🇺🇸・faq"]),
      option("Português", ["🇧🇷・Brasil", "✅・Verified"], ["🇧🇷・chat-br", "🇧🇷・faq"]),
    ]),
    prompt(1, "Platform", true, [option("PlayStation", ["🎮・PlayStation"]), option("PC", ["💻・PC"]), option("Xbox", ["🟢・Xbox"])]),
    prompt(2, "How did you find us?", false, ["TikTok", "YouTube", "Discord", "Friend", "Other"].map((n) => option(n, [`src・${n}`]))),
    prompt(3, "What are you looking for?", false, [
      option("Single camo", ["want・Single camo"]),
      option("Camo bundle", ["want・Camo bundle"]),
      option("Just checking prices", ["want・Checking prices"]),
    ]),
  ],
};
await step(`onboarding: ${body.prompts.length} perguntas, ${body.default_channel_ids.length} canais padrao`, () => rest.put(Routes.guildOnboarding(G), { body }));
