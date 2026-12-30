import { test } from "node:test";
import assert from "node:assert/strict";
import { Collection } from "discord.js";
import { checkTicket, checkEverywhere } from "../src/follow-up.js";

const MIN = 6e4, HOUR = 60 * MIN;
const opening = { author: { bot: true, id: "99" }, createdTimestamp: 0, content: "E aí <@&5>", embeds: [{}], components: [{ components: [{ customId: "ticketpick:br" }] }] };
const from = (id, createdTimestamp = 0) => ({ author: { bot: false, id }, createdTimestamp, content: "", embeds: [], components: [] });
let clock = 0;
const box = (list) => ({
  list, messages: { fetch: async () => new Collection(list.map((m, i) => [String(i), m])) },
  send: async (m) => list.push({ author: { bot: true, id: "99" }, createdTimestamp: clock, embeds: [], components: [], ...m }),
});

function setup(messages, { topic = "user:1 type:camo auto", roles = [], here = true } = {}) {
  const staffChannel = box([]);
  const members = new Collection(here ? [["1", { roles: { cache: new Collection(roles.map((name) => [name, { name }])) } }]] : []);
  const channel = { ...box(messages), id: "t1", topic, createdTimestamp: 0, guild: { members: { cache: members } } };
  return { channel, staff: staffChannel.list, at: (now) => { clock = now; return checkTicket(channel, { staffChannel, teamIds: ["5"], now }); } };
}

test("equipe e avisada uma vez, fora do ticket, quando ninguem respondeu", async () => {
  const s = setup([opening, from("1")]);
  await s.at(5 * MIN);
  assert.equal(s.staff.length, 0);
  await s.at(10 * MIN);
  await s.at(15 * MIN);
  assert.equal(s.staff.length, 1);
  assert.match(s.staff[0].content, /<@&5>.*<#t1>/);
  assert.equal(s.channel.list.length, 2);
});

test("sem aviso se a equipe respondeu, assumiu, o cliente saiu ou o ticket e antigo", async () => {
  const claimed = { ...opening, embeds: [{ fields: [{ name: "Atendido por" }] }] };
  for (const s of [setup([opening, from("7")]), setup([claimed]), setup([opening], { here: false }), setup([opening], { topic: null })]) {
    await s.at(12 * MIN);
    await s.at(25 * HOUR);
    assert.equal(s.staff.length, 0);
    assert.equal(s.channel.list.filter((m) => m.author.bot).length <= 1, true);
  }
  const old = setup([opening]);
  await old.at(90 * MIN);
  await old.at(30 * HOUR);
  assert.equal(old.staff.length + old.channel.list.length, 1);
});

test("quem a gente chamou so vira aviso quando responde e fica esperando", async () => {
  const invite = { ...opening, content: "voce pediu uma camo" };
  const quiet = setup([invite]);
  await quiet.at(12 * MIN);
  assert.equal(quiet.staff.length, 0);
  await quiet.at(24 * HOUR);
  assert.equal(quiet.channel.list.length, 2); // no dia seguinte ainda e chamado
  const late = setup([invite, from("1", 5 * HOUR)]);
  await late.at(5 * HOUR + 5 * MIN);
  assert.equal(late.staff.length, 0);
  await late.at(5 * HOUR + 10 * MIN);
  assert.equal(late.staff.length, 1);
  const order = setup([invite, { ...opening, createdTimestamp: 5 * HOUR, components: [] }]);
  await order.at(5 * HOUR + 10 * MIN);
  assert.equal(order.staff.length, 1); // pedido feito e ninguem respondeu
});

test("cliente calado e chamado uma vez no dia seguinte, no idioma dele", async () => {
  const s = setup([opening], { roles: ["🇺🇸・English"] });
  await s.at(24 * HOUR);
  await s.at(25 * HOUR);
  assert.equal(s.channel.list.length, 2);
  assert.match(s.channel.list[1].content, /^Hey <@1>/);
  const middle = setup([{ ...opening, components: [{ components: [{ customId: "ticketbase:br:yes:Chiral" }] }] }]);
  await middle.at(24 * HOUR);
  assert.equal(middle.channel.list.length, 2); // parou no meio do pedido
  const picked = { ...opening, components: [] };
  for (const quiet of [setup([opening, from("1")]), setup([picked]), setup([opening], { topic: "user:1 type:camo" })]) {
    const before = quiet.channel.list.length;
    await quiet.at(24 * HOUR);
    assert.equal(quiet.channel.list.length, before);
  }
});

test("cliente que volta a escrever depois da equipe tambem vira aviso, uma vez por espera", async () => {
  const s = setup([opening, from("1", 1 * MIN), from("7", 5 * MIN), from("1", 2 * HOUR)]);
  s.staff.push({ author: { bot: true }, createdTimestamp: 0, content: "<#t1>" }); // aviso antigo, da primeira espera
  await s.at(2 * HOUR + 5 * MIN);
  assert.equal(s.staff.length, 1);
  await s.at(2 * HOUR + 10 * MIN);
  assert.equal(s.staff.length, 2);
  assert.match(s.staff[1].content, /escreveu por último/);
  await s.at(2 * HOUR + 15 * MIN);
  assert.equal(s.staff.length, 2);
  s.channel.list.push(from("7", 2 * HOUR + 20 * MIN)); // a equipe respondeu por ultimo: silencio
  await s.at(2 * HOUR + 30 * MIN);
  await s.at(25 * HOUR);
  assert.equal(s.staff.length, 2);
  assert.equal(s.channel.list.length, 5);
});

test("cliente que insiste nao zera a espera nem enche a equipe de aviso", async () => {
  const s = setup([{ ...opening, content: "voce pediu uma camo" }]);
  const seen = [];
  for (let min = 0; min <= 120; min += 5) {
    if (min <= 40 && min % 10 === 0) s.channel.list.push(from("1", min * MIN));
    const before = s.staff.length;
    await s.at(min * MIN);
    if (s.staff.length > before) seen.push(min);
  }
  assert.deepEqual(seen, [10, 70]);
});

test("pedido feito avisa de novo mesmo depois do aviso da abertura", async () => {
  const s = setup([opening]);
  await s.at(10 * MIN);
  s.channel.list.push({ ...opening, createdTimestamp: 30 * MIN, components: [] });
  await s.at(35 * MIN);
  assert.equal(s.staff.length, 1);
  await s.at(40 * MIN);
  await s.at(45 * MIN);
  assert.equal(s.staff.length, 2);
});

test("quem assumiu e nao escreveu tem 30 minutos antes do aviso", async () => {
  const s = setup([{ ...opening, embeds: [{ fields: [{ name: "Atendido por" }] }] }, from("1", 5 * MIN)]);
  await s.at(25 * MIN);
  assert.equal(s.staff.length, 0);
  await s.at(30 * MIN);
  await s.at(40 * MIN);
  assert.equal(s.staff.length, 1);
});

test("a chamada diz a base da maestria e nao se repete se o texto mudar entre uma versao e outra", async () => {
  const s = setup([opening, { ...opening, content: "E aí, <@1>, ainda quer a camo? Texto da versao anterior.", createdTimestamp: 24 * HOUR, components: [] }]);
  await s.at(24 * HOUR + 30 * MIN);
  assert.equal(s.channel.list.length, 2);
  const { nudgeText } = await import("../src/ticket-ui.js");
  const RealDate = Date.now;
  Date.now = () => Date.parse("2026-12-29T09:24:00-03:00");
  try {
    for (const type of ["camo", "package"]) {
      assert.match(nudgeText({ lang: "br", userId: "1", type }), /já tem a Divergence/);
      assert.match(nudgeText({ lang: "en", userId: "1", type }), /already have Divergence/);
    }
  } finally { Date.now = RealDate; }
});

test("aviso sai uma vez no canal e uma no privado, e um falhar nao impede o outro", async () => {
  const closed = { ...box([]), send: async () => { throw new Error("fechado"); } };
  const run = async (staffChannel, privateChat, times = [10, 15]) => {
    const { channel } = setup([opening, from("1")]);
    for (const min of times) { clock = min * MIN; await checkEverywhere(channel, { privateChat, staffChannel, teamIds: ["5"], now: clock }); }
    return channel;
  };
  const staff = box([]), dm = box([]);
  await run(staff, dm);
  assert.equal(staff.list.length, 1);
  assert.match(staff.list[0].content, /<@&5>.*<#t1>/);
  assert.equal(dm.list.length, 1);
  assert.match(dm.list[0].content, /^ninguém respondeu <#t1>/);

  const onlyStaff = box([]), onlyDm = box([]), noDm = box([]);
  await run(onlyStaff, closed);
  await run(closed, onlyDm);
  await run(noDm, undefined);
  assert.deepEqual([onlyStaff, onlyDm, noDm].map((b) => b.list.length), [1, 1, 1]);
});

test("chamada do dia seguinte sai uma vez so, mesmo com dois lugares de aviso", async () => {
  const { channel } = setup([{ ...opening, content: "oi" }]);
  clock = 24 * HOUR;
  await checkEverywhere(channel, { privateChat: box([]), staffChannel: box([]), teamIds: ["5"], now: clock });
  assert.equal(channel.list.length, 2);
});
