import { test } from "node:test";
import assert from "node:assert/strict";
import { priceText } from "../src/prices.js";
import { pickReply, ticketMessage } from "../src/ticket-ui.js";

const LAST = Date.parse("2027-01-05T23:59:59-03:00"), AFTER = LAST + 1000;

test("preco muda so depois do dia 05/01, no horario de Brasilia", () => {
  assert.equal(priceText("Helio", "br", AFTER), "R$ 549");
  assert.equal(priceText("Helio", "en", LAST), "US$ 139");
  assert.equal(priceText("Helio", "en", AFTER), "US$ 179");
  assert.equal(priceText("Gold", "br", LAST), "R$ 45 por arma");
  assert.equal(priceText("All three DMZ camos", "en", LAST), "US$ 299");
  assert.equal(priceText("All three DMZ camos", "en", AFTER), ""); // sob consulta
});

test("toda opcao da lista tem preco ou e da lista que a equipe responde", () => {
  const noPrice = new Set();
  for (const lang of ["br", "en"]) for (const type of ["camo", "package"]) {
    const menu = ticketMessage({ type, userId: "1", channelId: "2", lang }).components[0].toJSON().components[0];
    for (const { value } of menu.options) if (!priceText(value, lang, LAST)) noPrice.add(value);
  }
  assert.deepEqual([...noPrice].sort(), ["Camos do Multiplayer", "Camos do Warzone", "Multiplayer camos", "Not sure yet", "Não sei ainda", "Pyroclast", "Warzone camos"].sort());
});

test("cliente ve o preco assim que escolhe a camo", () => {
  assert.match(pickReply({ lang: "br", name: "Chiral", proofs: "" }), /^Anotado: \*\*Chiral\*\*, R\$ 449\. Esse valor é pra quem já tem Divergence\./);
  assert.match(pickReply({ lang: "br", name: "Pyroclast", proofs: "" }), /^Anotado: \*\*Pyroclast\*\*\.\n/);
});

test("preco da maestria diz o que a conta ja precisa ter", () => {
  assert.match(pickReply({ lang: "br", name: "Helio", proofs: "" }), /já tem Divergence, Chiral e Ripple Tide\./);
  assert.match(pickReply({ lang: "en", name: "Polyatomic Reforged", proofs: "" }), /already have Divergence and Mercurial Drift\./);
  assert.match(pickReply({ lang: "br", name: "As três do DMZ", proofs: "" }), /já tem Divergence\./);
  assert.match(pickReply({ lang: "br", name: "Gold", proofs: "" }), /Se faltar alguma base/);
});
