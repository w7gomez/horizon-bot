// Liga os eventos do index.js sem conectar no Discord e simula cliques no painel.
import { test } from "node:test";
import assert from "node:assert/strict";
import { ChannelType, Client, Collection, Events } from "discord.js";

process.env.DISCORD_TOKEN = "teste";
let client;
Client.prototype.login = async function () { client = this; return "teste"; };
await import("../src/index.js");
client.user = { id: "99" };

function setup({ fail = 0 } = {}) {
  const sent = [], replies = [];
  let failures = fail;
  const cache = new Collection([["cat", { id: "cat", type: ChannelType.GuildCategory, name: "🎨・ORDERS / PEDIDOS" }]]);
  const guild = {
    id: "g", roles: { cache: new Collection() },
    channels: { cache, create: async (o) => {
      await new Promise((r) => setTimeout(r, 10));
      if (failures-- > 0) throw new Error("limite");
      const ch = { ...o, id: `t${cache.size}`, parentId: o.parent, isTextBased: () => true, send: async (m) => sent.push(m) };
      cache.set(ch.id, ch);
      return ch;
    } },
  };
  cache.get("cat").isTextBased = () => false;
  const click = async (channelName) => {
    client.emit(Events.InteractionCreate, {
      customId: "ticket:camo", guild, channel: { name: channelName }, user: { id: "1", username: "Ana" },
      isButton: () => true, isStringSelectMenu: () => false,
      deferReply: async function () { this.deferred = true; }, deferUpdate: async () => {}, editReply: async (m) => replies.push(m), reply: async (m) => replies.push(m),
    });
  };
  const tickets = () => [...cache.values()].filter((c) => c.topic);
  return { click, sent, replies, tickets, settle: () => new Promise((r) => setTimeout(r, 60)) };
}

test("clique duplo abre um ticket so, no idioma do canal", async () => {
  const s = setup();
  s.click("🇺🇸・ticket"); s.click("🇺🇸・ticket");
  await s.settle();
  assert.equal(s.tickets().length, 1);
  assert.equal(s.tickets()[0].topic, "user:1 type:camo");
  assert.match(s.sent[0].embeds[0].data.description, /Which camo/);
  s.click("🇧🇷・ticket");
  await s.settle();
  assert.equal(s.tickets().length, 1);
  assert.match(s.replies.at(-1), /já tem um ticket/);
});

test("se o Discord falhar, a pessoa consegue tentar de novo", async () => {
  const s = setup({ fail: 1 });
  s.click("🇧🇷・ticket");
  await s.settle();
  assert.match(s.replies.at(-1), /Algo deu errado/);
  s.click("🇧🇷・ticket");
  await s.settle();
  assert.equal(s.tickets().length, 1);
  assert.match(s.sent[0].embeds[0].data.description, /Qual camo/);
});
