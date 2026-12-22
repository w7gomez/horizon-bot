// Somente leitura (REST): Comunidade, Onboarding, cargos, canais e permissoes.
import { readFileSync } from "node:fs";
import { REST, Routes, PermissionsBitField, PermissionFlagsBits as P } from "discord.js";

const env = Object.fromEntries(readFileSync(new URL("../../.env", import.meta.url), "utf8")
  .split(/\r?\n/).map((l) => l.match(/^\s*(\w+)\s*=\s*["']?(.+?)["']?\s*$/)).filter(Boolean).map((m) => [m[1], m[2]]));
const G = env.GUILD_ID || "1170774977738448930";
const rest = new REST().setToken(env.DISCORD_TOKEN);
const get = (r) => rest.get(r).catch((e) => ({ erro: e.message }));

const [guild, channels, me] = await Promise.all([get(`${Routes.guild(G)}?with_counts=true`), get(Routes.guildChannels(G)), get(Routes.user())]);
const member = await get(Routes.guildMember(G, me.id));
const [onboarding, screening, welcome, guideNew] = await Promise.all([
  get(Routes.guildOnboarding(G)), get(`/guilds/${G}/member-verification`), get(`/guilds/${G}/welcome-screen`), get(`/guilds/${G}/new-member-welcome`),
]);

const roles = guild.roles.sort((a, b) => b.position - a.position);
const botRoles = roles.filter((r) => member.roles.includes(r.id) || r.id === G);
const perms = new PermissionsBitField(botRoles.reduce((a, r) => a | BigInt(r.permissions), 0n));
const chName = (id) => channels.find((c) => c.id === id)?.name ?? id;
const roleName = (id) => roles.find((r) => r.id === id)?.name ?? id;

console.log("SERVIDOR", guild.name, "| membros", guild.approximate_member_count, "| features", guild.features.join(","));
console.log("verification_level", guild.verification_level, "| rules", chName(guild.rules_channel_id), "| updates", chName(guild.public_updates_channel_id), "| system", chName(guild.system_channel_id), "| locale", guild.preferred_locale);
console.log("BOT admin", perms.has(P.Administrator), "ManageGuild", perms.has(P.ManageGuild), "ManageRoles", perms.has(P.ManageRoles), "ManageChannels", perms.has(P.ManageChannels), "| cargo topo", botRoles[0]?.name, botRoles[0]?.position);
console.log("\nCARGOS (pos nome [membros-perms]):");
for (const r of roles) {
  const p = new PermissionsBitField(BigInt(r.permissions));
  const f = ["Administrator", "ManageGuild", "ManageRoles", "ManageChannels", "ViewChannel", "SendMessages"].filter((n) => p.has(P[n], false));
  console.log(` ${r.position} ${r.name} ${r.managed ? "(bot)" : ""} ${r.id === G ? "@everyone " : ""}${f.join(",")}`);
}
console.log("\nCANAIS (tipo nome | overwrites: +ver/-ver +falar/-falar):");
const ow = (c) => c.permission_overwrites.map((o) => {
  const a = BigInt(o.allow), d = BigInt(o.deny);
  const f = (bit, n) => (a & bit ? `+${n}` : d & bit ? `-${n}` : "");
  const s = f(P.ViewChannel, "ver") + f(P.SendMessages, "falar");
  return s && `${o.type === 0 ? roleName(o.id) : "user"}:${s}`;
}).filter(Boolean).join(" ");
const by = (a, b) => a.position - b.position;
for (const cat of [{ id: null, name: "(sem categoria)", permission_overwrites: [] }, ...channels.filter((c) => c.type === 4).sort(by)]) {
  console.log(`[${cat.name}] ${ow(cat)}`);
  for (const c of channels.filter((c) => c.type !== 4 && (c.parent_id ?? null) === cat.id).sort(by)) console.log(`   ${c.type} ${c.name} ${c.id} | ${ow(c)}`);
}
console.log("\nONBOARDING", JSON.stringify(onboarding.erro ? onboarding : { enabled: onboarding.enabled, mode: onboarding.mode, defaults: onboarding.default_channel_ids.map(chName), prompts: onboarding.prompts.map((p) => ({ t: p.title, o: p.options.map((o) => o.title) })) }));
console.log("SCREENING", JSON.stringify(screening).slice(0, 600));
console.log("WELCOME", JSON.stringify(welcome).slice(0, 300));
console.log("GUIA", JSON.stringify(guideNew).slice(0, 300));
