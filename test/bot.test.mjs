import { test } from "node:test";
import assert from "node:assert/strict";
import { ticketMessage, closeMenu, reviewInvite } from "../src/ticket-ui.js";
import { fetchAll, saveTicket, transcriptText } from "../src/transcript.js";
import { parseTicket } from "../src/analytics.js";

test("ticket abre no idioma do canal e nunca promete acesso sem senha", () => {
  const text = (type, lang) => JSON.stringify(ticketMessage({ type, userId: "1", channelId: "2", lang }).embeds.map((e) => e.toJSON()));
  assert.match(text("camo", "br"), /O que você joga/);
  assert.match(text("package", "en"), /Which bundle/);
  assert.match(text("support", "en"), /your question/);
  for (const type of ["camo", "support"]) for (const lang of ["br", "en"]) assert.doesNotMatch(text(type, lang), /sem senha|no password/);
  closeMenu("2").toJSON();
  reviewInvite("https://discord.com/x").components[0].toJSON();
});

const msg = (i, extra = {}) => ({ id: String(i), createdTimestamp: i, content: `m${i}`, author: { tag: "a" }, embeds: [], attachments: new Map(), ...extra });
const fakeChannel = (messages) => ({
  name: "t", topic: "user:1 type:camo",
  messages: { fetch: async ({ before }) => {
    const older = [...messages].reverse().filter((m) => !before || m.createdTimestamp < Number(before)).slice(0, 100);
    return new Map(older.map((m) => [m.id, m]));
  } },
});

test("historico passa de 100 mensagens e guarda o formulario", async () => {
  const all = Array.from({ length: 250 }, (_, i) => msg(i + 1));
  assert.deepEqual((await fetchAll(fakeChannel(all))).map((m) => m.id), all.map((m) => m.id));
  assert.match(transcriptText([msg(1, { embeds: [{ fields: [{ name: "Camo", value: "Helio" }] }] })]), /Camo: Helio/);
});

test("anexo que nao baixa impede o fechamento e nao gera resumo", async (t) => {
  t.mock.method(globalThis, "fetch", async () => ({ ok: false, status: 404 }));
  const sent = [];
  const channel = fakeChannel([msg(1, { attachments: new Map([["9", { name: "pix.png", url: "https://x/pix.png" }]]) })]);
  const args = { channel, closedBy: "g", reason: "Entregue" };
  await assert.rejects(saveTicket({ ...args, logs: { send: async (m) => sent.push(m) } }), /pix\.png/);
  assert.equal(sent.length, 0);
  await assert.rejects(saveTicket({ ...args, logs: null }), /logs/);
});

test("topico do canal diz de quem e o ticket", () => {
  assert.deepEqual(parseTicket("user:1 type:camo"), { userId: "1", type: "camo" });
  assert.equal(parseTicket("Entregas"), null);
});
