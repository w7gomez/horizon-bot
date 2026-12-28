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
    id: "1170774977738448930", roles: { cache: new Collection() },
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
  return { guild, click, sent, replies, tickets, settle: () => new Promise((r) => setTimeout(r, 60)) };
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

test("formulario: quem quer camo ganha ticket, quem so ve preco e a equipe nao", async () => {
  const form = async (id, ...roles) => {
    const s = setup();
    const guild = s.guild;
    guild.members = { cache: new Collection(), fetch: async () => {} };
    guild.channels.fetch = async () => {};
    guild.invites = { fetch: async () => new Collection() };
    guild.fetchOnboarding = async () => ({ prompts: new Collection() });
    client.guilds.fetch = async () => guild;
    client.emit(Events.ClientReady, { user: { tag: "bot", setActivity() {} }, guilds: { fetch: async () => null } });
    await s.settle();
    const cache = new Collection(roles.map((name) => [name, { name }]));
    const flags = (done) => ({ has: () => done });
    const member = { id, user: { id, username: "Ana", tag: "ana" }, guild, roles: { cache }, flags: flags(true) };
    member.fetch = async () => member;
    client.emit(Events.GuildMemberUpdate, { flags: flags(false) }, member);
    await new Promise((r) => setTimeout(r, 3100));
    return s;
  };
  // Juntos: cada um espera 3 s pelos cargos.
  const [pt, en, looking, staff] = await Promise.all([
    form("1", "🇧🇷・Brasil", "want・Camo bundle"), form("2", "🇺🇸・English", "want・Single camo"),
    form("3", "🇧🇷・Brasil", "want・Checking prices"), form("4", "want・Single camo", "Support"),
  ]);
  assert.equal(pt.tickets()[0].topic, "user:1 type:package auto");
  assert.match(pt.sent[0].embeds[0].data.title, /Quais camos/);
  assert.match(pt.sent[0].content, /^E aí, <@1>/);
  assert.match(en.sent[0].embeds[0].data.title, /Which camo/);
  assert.equal(looking.tickets().length, 0);
  assert.equal(staff.tickets().length, 0);
});

// Mensagem como o Discord devolve: componentes com customId e toJSON.
const live = (m) => ({
  embeds: m.embeds.map((e) => e.toJSON()),
  components: m.components.map((r) => ({ components: r.toJSON().components.map((c) => ({ customId: c.custom_id, toJSON: () => c })) })),
});
const ids = (components) => components.flatMap((r) => r.components.map((c) => c.custom_id));

test("so o cliente escolhe na lista; o menu some e os botoes da equipe ficam", async () => {
  const s = setup();
  s.click("🇧🇷・ticket");
  await s.settle();
  const updates = [];
  const pick = (userId, value) => client.emit(Events.InteractionCreate, {
    customId: "ticketpick:br", guild: s.guild, channel: s.tickets()[0], user: { id: userId }, values: [value], message: live(s.sent[0]),
    isButton: () => false, isStringSelectMenu: () => true,
    update: async (m) => updates.push(m), followUp: async (m) => s.replies.push(m), reply: async (m) => s.replies.push(m.content),
  });
  pick("2", "Chiral");
  await s.settle();
  assert.equal(updates.length, 0);
  assert.match(s.replies.at(-1), /Só o cliente/);
  pick("1", "Chiral");
  await s.settle();
  assert.deepEqual(ids(updates[0].components), ["ticketclaim", `ticketclose:${s.tickets()[0].id}`]);
  assert.match(s.replies.at(-1), /Anotado: \*\*Chiral\*\*, R\$ 449/);
  pick("1", "Não sei ainda");
  await s.settle();
  assert.match(s.replies.at(-1), /ajuda a escolher/);
});

test("assumir o ticket tira so o botao de assumir", async () => {
  const s = setup();
  s.click("🇧🇷・ticket");
  await s.settle();
  const updates = [];
  client.emit(Events.InteractionCreate, {
    customId: "ticketclaim", guild: s.guild, user: { id: "7" }, member: { roles: { cache: new Collection([["r", { name: "Support" }]]) } },
    message: live(s.sent[0]), isButton: () => true, isStringSelectMenu: () => false, update: async (m) => updates.push(m),
  });
  await s.settle();
  assert.deepEqual(ids(updates[0].components), ["ticketpick:br", `ticketclose:${s.tickets()[0].id}`]);
});
