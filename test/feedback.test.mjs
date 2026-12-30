import { test } from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { Collection } from "discord.js";
import { feedbackForm, feedbackInvite, feedbackForTeam, startFeedback } from "../src/feedback.js";
import { pickReply } from "../src/ticket-ui.js";

function setup({ staff = true, fail = false } = {}) {
  const logs = [], reviews = [], events = [];
  const client = new EventEmitter();
  client.guilds = { cache: new Collection([["g", {}]]) };
  startFeedback(client, {
    guildId: "g", isStaff: () => staff, logsChannel: () => ({ send: async (m) => logs.push(m) }),
    reviewsChannel: () => ({ send: async (m) => { if (fail) throw new Error("x"); reviews.push(m); } }),
  });
  const emit = async (customId, extra = {}) => {
    client.emit("interactionCreate", {
      customId, user: { id: "777" }, fields: { getTextInputValue: () => "Chegou rápido" },
      showModal: async () => events.push("modal"), reply: async (m) => events.push(m), followUp: async (m) => events.push(m),
      update: async function (m) { this.replied = true; this.message.components = m.components; events.push("update"); }, ...extra,
    });
    await new Promise((r) => setTimeout(r, 20));
  };
  return { logs, reviews, events, emit };
}
const saved = (events = []) => ({ embeds: [{ description: "Chegou rápido" }], components: ["botao"], edit: async (m) => events.push(m) });

test("opiniao vai so para a equipe, e o publico nunca ve quem escreveu", async () => {
  feedbackInvite().components[0].toJSON(); feedbackForm().toJSON(); feedbackForTeam("oi", "1").components[0].toJSON();
  const s = setup();
  await s.emit("feedbackwrite");
  assert.deepEqual(s.events, ["modal"]);
  await s.emit("feedbacksend");
  assert.match(s.logs[0].content, /<@777>/);
  assert.equal(s.reviews.length, 0);
  await s.emit("feedbackpost", { message: saved() });
  const publicText = JSON.stringify(s.reviews[0]);
  assert.match(publicText, /Chegou rápido/);
  assert.doesNotMatch(publicText, /777/);
});

test("so a equipe publica; se falhar, o botao volta", async () => {
  const client = setup({ staff: false });
  await client.emit("feedbackpost", { message: saved() });
  assert.equal(client.reviews.length, 0);
  const broken = setup({ fail: true }), edits = [];
  await broken.emit("feedbackpost", { message: saved(edits) });
  assert.deepEqual(edits, [{ components: ["botao"] }]);
});

test("camo que ja entregamos mostra a prova; as outras nao prometem nada", () => {
  for (const lang of ["br", "en"]) {
    for (const name of ["Chiral", "Ripple Tide", "Helio"]) assert.match(pickReply({ lang, name, type: "camo" }).embeds.at(-1).data.description, /discord\.com\/channels/);
    assert.doesNotMatch(pickReply({ lang, name: "Empyros", type: "camo" }).embeds.at(-1).data.description, /discord\.com/);
  }
});
