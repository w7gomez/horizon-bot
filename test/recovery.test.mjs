// Falhas achadas na revisao de 28/12: cada teste e um caso concreto.
import { test } from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { startAnalytics } from "../src/analytics.js";
import { ChannelType, Client, Collection, Events, GuildMemberFlags } from "discord.js";

process.env.DISCORD_TOKEN = "teste";
let client;
Client.prototype.login = async function () { client = this; return "teste"; };
await import("../src/index.js");
client.user = { id: "99" };

const DAY = 864e5;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

function setup({ sendFails = 0 } = {}) {
  const sent = [], deleted = [], analytics = [];
  let failures = sendFails;
  const box = (id, name, list) => ({ id, name, isTextBased: () => true, messages: { fetch: async () => new Collection(list.map((m, i) => [String(i), m])) },
    send: async (m) => { list.push({ content: "", embeds: [], ...m, author: { id: "99", bot: true } }); } });
  const cache = new Collection([
    ["cat", { id: "cat", type: ChannelType.GuildCategory, name: "🎨・ORDERS / PEDIDOS", isTextBased: () => false }],
    ["an", box("an", "📊・analytics", analytics)],
  ]);
  const members = new Collection();
  const guild = {
    id: "1170774977738448930", roles: { cache: new Collection() }, members: { cache: members, fetch: async () => members },
    invites: { fetch: async () => new Collection() }, fetchOnboarding: async () => ({ prompts: new Collection() }),
    channels: { cache, fetch: async () => cache, create: async (o) => {
      const ch = { ...o, id: `t${cache.size}`, parentId: o.parent, isTextBased: () => true,
        send: async (m) => { if (failures-- > 0) throw new Error("envio"); sent.push(m); },
        delete: async () => { deleted.push(ch.id); cache.delete(ch.id); } };
      cache.set(ch.id, ch);
      return ch;
    } },
  };
  const addMember = (id, daysAgo, roles, flag = GuildMemberFlags.CompletedOnboarding) => {
    const m = { id, guild, joinedTimestamp: Date.now() - daysAgo * DAY, user: { id, username: `u${id}`, tag: `u${id}`, bot: false },
      roles: { cache: new Collection(roles.map((n) => [n, { name: n }])) }, flags: { has: (f) => (flag & f) === f } };
    m.fetch = async () => m;
    members.set(id, m);
    return m;
  };
  client.guilds.fetch = async () => guild;
  const ready = () => client.emit(Events.ClientReady, { user: { tag: "bot", setActivity() {} }, guilds: { fetch: async () => null } });
  const tickets = () => [...cache.values()].filter((c) => c.topic).map((c) => c.topic);
  return { guild, cache, sent, deleted, analytics, addMember, ready, tickets };
}

test("se a primeira mensagem falhar, o canal vazio some e o cliente consegue tentar de novo", async () => {
  const s = setup({ sendFails: 1 });
  const replies = [];
  const click = () => client.emit(Events.InteractionCreate, {
    customId: "ticket:camo", guild: s.guild, channel: { name: "🇧🇷・ticket" }, user: { id: "1", username: "Ana" }, isButton: () => true, isStringSelectMenu: () => false,
    deferReply: async function () { this.deferred = true; }, deferUpdate: async () => {}, editReply: async (m) => replies.push(m), reply: async (m) => replies.push(m),
  });
  click(); await wait(30);
  assert.equal(s.tickets().length, 0);
  click(); await wait(30);
  assert.equal(s.tickets().length, 1);
  assert.match(replies.at(-1), /chat está pronto/);
});

// Analytics com um cliente proprio: o "ready" so vale uma vez por processo.
function analyticsOn(s) {
  const bot = new EventEmitter(), opened = [];
  bot.guilds = { fetch: async () => s.guild };
  startAnalytics(bot, { guildId: s.guild.id, staffRoleNames: ["Support"], onAnswered: async (m) => opened.push(m.id) });
  return { bot, opened, start: () => bot.emit(Events.ClientReady) };
}

test("quem respondeu com o bot fora do ar e recuperado uma vez; antigo, repetido e quem nao respondeu nao", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const flush = async () => { for (let i = 0; i < 50; i++) await new Promise((r) => setImmediate(r)); };
  const s = setup();
  s.addMember("10", 0.5, ["want・Single camo"]);
  s.addMember("11", 20, ["want・Single camo"]);
  s.addMember("12", 0.5, ["want・Single camo"]);
  s.addMember("14", 0.5, ["want・Single camo"], 0);
  s.addMember("15", 0.5, ["want・Single camo"]);
  s.analytics.push({ id: "1", content: "Respondeu: <@12> (u12), Uma camo", author: { id: "99" } });
  const first = analyticsOn(s);
  first.start(); await flush();
  assert.deepEqual(first.opened, []); // espera a copia antiga do bot sair do ar
  s.guild.members.cache.delete("15"); // saiu do servidor nesse meio tempo
  t.mock.timers.tick(60_000); await flush();
  assert.deepEqual(first.opened, ["10"]);
  assert.equal(s.analytics.filter((m) => m.content.startsWith("Respondeu: <@10>")).length, 1);
  const second = analyticsOn(s); // bot reiniciou
  second.start(); await flush();
  t.mock.timers.tick(60_000); await flush();
  assert.deepEqual(second.opened, []);
});

test("falha no canal analytics nao tira o ticket do cliente", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const flush = async () => { for (let i = 0; i < 50; i++) await new Promise((r) => setImmediate(r)); };
  const s = setup();
  const m = s.addMember("20", 0, ["want・Camo bundle"], 0);
  const a = analyticsOn(s);
  a.start(); await flush();
  s.cache.get("an").send = async () => { throw new Error("sem permissao"); };
  a.bot.emit(Events.GuildMemberUpdate, { flags: { has: () => false } }, { ...m, flags: { has: () => true }, fetch: async () => m });
  await flush(); t.mock.timers.tick(3000); await flush();
  assert.deepEqual(a.opened, ["20"]);
});

test("dois da equipe fechando juntos geram um resumo so", async () => {
  const s = setup();
  const logs = [];
  s.cache.set("lg", { id: "lg", name: "📝・logs-ticket", isTextBased: () => true, send: async (m) => { await wait(10); logs.push(m); } });
  const ticket = { id: "t9", name: "camo-ana", topic: "user:1 type:camo", messages: { fetch: async () => new Collection() }, delete: async () => {} };
  s.guild.channels.fetch = async () => ticket;
  const close = () => client.emit(Events.InteractionCreate, {
    customId: "ticketconfirm:t9", values: ["other"], guild: s.guild, user: { id: "7", tag: "g" }, member: { roles: { cache: new Collection([["r", { name: "Support" }]]) } },
    isButton: () => false, isStringSelectMenu: () => true, update: async () => {}, editReply: async () => {}, reply: async () => {},
  });
  close(); close();
  await wait(80);
  assert.equal(logs.length, 1);
});

test("erro de conexao do Discord nao derruba o bot", () => {
  assert.ok(client.listenerCount(Events.Error) > 0);
});
