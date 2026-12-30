// Liga os eventos do index.js sem conectar no Discord e simula cliques no painel.
import { mock, test } from "node:test";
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

// Os textos do ticket leem o relogio: fixa um dia dentro da promocao de Natal.
mock.timers.enable({ apis: ["Date"], now: Date.parse("2026-12-28T12:00:00-03:00") });

test("clique duplo abre um ticket so, no idioma do canal", async () => {
  const s = setup();
  s.click("🇺🇸・ticket"); s.click("🇺🇸・ticket");
  await s.settle();
  assert.equal(s.tickets().length, 1);
  assert.equal(s.tickets()[0].topic, "user:1 type:camo");
  assert.match(s.sent[0].embeds.at(-1).data.title, /What do you play/);
  s.click("🇧🇷・ticket");
  await s.settle();
  assert.equal(s.tickets().length, 1);
  assert.match(s.replies.at(-1), /já está aberto/);
});

test("se o Discord falhar, a pessoa consegue tentar de novo", async () => {
  const s = setup({ fail: 1 });
  s.click("🇧🇷・ticket");
  await s.settle();
  assert.match(s.replies.at(-1), /Algo deu errado/);
  s.click("🇧🇷・ticket");
  await s.settle();
  assert.equal(s.tickets().length, 1);
  assert.match(s.sent[0].embeds.at(-1).data.title, /O que você joga/);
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
  const [pt, en, looking, staff, booster] = await Promise.all([
    form("1", "🇧🇷・Brasil", "want・Camo bundle"), form("2", "🇺🇸・English", "want・Single camo"),
    form("3", "🇧🇷・Brasil", "want・Checking prices"), form("4", "want・Single camo", "Support"),
    form("5", "🇧🇷・Brasil", "want・Booster"),
  ]);
  assert.equal(pt.tickets()[0].topic, "user:1 type:package auto");
  assert.match(pt.sent[0].embeds.at(-1).data.title, /Qual pacote/);
  assert.match(pt.sent[0].content, /^E aí, <@1>/);
  assert.match(en.sent[0].embeds.at(-1).data.title, /What do you play/);
  assert.equal(looking.tickets().length, 0);
  assert.equal(staff.tickets().length, 0);
  assert.equal(booster.tickets().length, 0);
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
  assert.deepEqual(ids(updates[0].components), ["ticketteam"]);
  assert.match(s.replies.at(-1).embeds.at(-1).data.title, /Chiral, R\$ 381/);
  pick("1", "Não sei ainda");
  await s.settle();
  assert.match(s.replies.at(-1).embeds[0].data.title, /mais joga/);
});

test("cliente vai da base ao pedido feito, e cada passo apaga os botoes do anterior", async () => {
  const s = setup();
  s.guild.roles.cache.set("5", { id: "5", name: "Support" });
  s.click("🇧🇷・ticket");
  await s.settle();
  const { pickReply } = await import("../src/ticket-ui.js");
  let message = pickReply({ lang: "br", type: "camo", name: "Chiral" });
  const updates = [];
  const tap = async (customId) => {
    assert.ok(ids(live(message).components.map((r) => ({ components: r.components.map((c) => c.toJSON()) }))).includes(customId));
    client.emit(Events.InteractionCreate, {
      customId, guild: s.guild, channel: s.tickets()[0], user: { id: "1" }, message: live(message),
      member: { roles: { cache: new Collection([["p", { name: "🎮・PlayStation" }]]) } },
      isButton: () => true, isStringSelectMenu: () => false, update: async (m) => updates.push(m), followUp: async (m) => s.replies.push(m), reply: async (m) => s.replies.push(m.content),
    });
    await s.settle();
    message = s.replies.at(-1);
    assert.deepEqual(updates.at(-1).components, []);
  };
  await tap("ticketbase:br:no:Chiral");
  assert.match(message.embeds[0].data.description, /R\$ 1\.400/);
  await tap("ticketorder:br:no:Chiral");
  assert.equal(message.content, "<@&5>");
  assert.match(message.embeds[0].data.description, /R\$ 1\.400[\s\S]*QR Code/);
});

test("equipe assume pelo botao dela, e o cliente nao abre esse menu", async () => {
  const s = setup();
  s.click("🇧🇷・ticket");
  await s.settle();
  const edits = [], opening = { ...live(s.sent[0]), id: "m1", edit: async (m) => edits.push(m) };
  const channel = { ...s.tickets()[0], messages: { fetch: async (id) => (id === "m1" ? opening : null) } };
  const updates = [];
  const press = async (customId, role) => {
    client.emit(Events.InteractionCreate, {
      customId, guild: s.guild, channel, user: { id: "7" }, member: { roles: { cache: new Collection([["r", { name: role }]]) } }, message: opening,
      isButton: () => true, isStringSelectMenu: () => false, reply: async (m) => s.replies.push(m), update: async (m) => updates.push(m),
    });
    await s.settle();
  };
  await press("ticketteam", "Member");
  assert.equal(s.replies.at(-1).components, undefined);
  await press("ticketclaim:m1", "Member");
  assert.equal(edits.length, 0);
  await press("ticketteam", "Support");
  assert.deepEqual(ids(s.replies.at(-1).components.map((r) => r.toJSON())), ["ticketclaim:m1", `ticketclose:${channel.id}`]);
  await press("ticketclaim:m1", "Support");
  assert.equal(edits[0].embeds[0].data.fields[0].value, "<@7>");
  assert.equal(edits[0].embeds[0].data.image.url, "attachment://todas.jpg");
  assert.match(edits[0].embeds[1].title, /O que você joga/); // a pergunta continua na tela
  assert.deepEqual(ids(updates[0].components.map((r) => r.toJSON())), [`ticketclose:${channel.id}`]);
});

// Um toque num botao do pedido, com o message.edit que o bot usa para devolver os botoes.
async function tapOrder(s, reply, customId, { failFollowUp = false } = {}) {
  const message = { ...live(reply), edits: [], edit: async (m) => message.edits.push(m) };
  const updates = [], followUps = [], edited = [];
  const interaction = {
    customId, guild: s.guild, channel: s.tickets()[0], user: { id: "1" }, message, member: { roles: { cache: new Collection() } },
    isButton: () => true, isStringSelectMenu: () => false,
    update: async (m) => { interaction.replied = true; updates.push(m); message.components = m.components; }, // a discord.js atualiza a mesma mensagem em memoria
    followUp: async (m) => { if (failFollowUp && !m.flags) throw new Error("foto nao subiu"); followUps.push(m); },
    editReply: async (m) => edited.push(m),
  };
  client.emit(Events.InteractionCreate, interaction);
  await s.settle();
  return { message, updates, followUps, edited };
}

test("se o passo seguinte falhar, os botoes voltam e a mensagem do chat nao e trocada pelo erro", async () => {
  const s = setup();
  s.click("🇧🇷・ticket");
  await s.settle();
  const { pickReply } = await import("../src/ticket-ui.js");
  const r = await tapOrder(s, pickReply({ lang: "br", type: "camo", name: "Chiral" }), "ticketbase:br:yes:Chiral", { failFollowUp: true });
  assert.deepEqual(r.updates[0].components, []);
  assert.equal(r.message.edits.length, 1);
  assert.ok(ids(r.message.edits[0].components.map((c) => ({ components: c.components.map((x) => x.toJSON()) }))).includes("ticketbase:br:yes:Chiral"));
  assert.equal(r.edited.length, 0);
  assert.match(r.followUps[0].content, /Algo deu errado/);
});

test("preco mudou entre ver e pedir: mostra o valor novo antes de aceitar o pedido", async () => {
  const s = setup();
  s.click("🇧🇷・ticket");
  await s.settle();
  const { baseReply } = await import("../src/ticket-ui.js");
  const seen = baseReply({ lang: "br", answer: "yes", name: "Chiral" });
  mock.timers.setTime(Date.parse("2027-01-06T10:00:00-03:00"));
  try {
    const first = await tapOrder(s, seen, "ticketorder:br:yes:Chiral");
    assert.match(first.followUps[0].embeds[0].data.title, /Confere seu pedido/);
    assert.match(first.followUps[0].embeds[0].data.description, /^O preço mudou[\s\S]*R\$ 449/);
    const second = await tapOrder(s, first.followUps[0], "ticketorder:br:yes:Chiral");
    assert.match(second.followUps[0].embeds[0].data.title, /Pedido feito/);
  } finally {
    mock.timers.setTime(Date.parse("2026-12-28T12:00:00-03:00"));
  }
});
