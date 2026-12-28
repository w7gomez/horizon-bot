import { test } from "node:test";
import assert from "node:assert/strict";
import { fromZeroText, priceText } from "../src/prices.js";
import { baseReply, modeReply, pickReply, ticketMessage } from "../src/ticket-ui.js";

const LAST = Date.parse("2027-01-05T23:59:59-03:00"), AFTER = LAST + 1000;

test("preco muda so depois do dia 05/01, no horario de Brasilia", () => {
  assert.equal(priceText("Helio", "br", AFTER), "R$ 549");
  assert.equal(priceText("Helio", "en", LAST), "US$ 139");
  assert.equal(priceText("Helio", "en", AFTER), "US$ 179");
  assert.equal(priceText("Gold", "br", LAST), "R$ 45 por arma");
  assert.equal(priceText("All 3 DMZ camos", "en", LAST), "US$ 299");
  assert.equal(priceText("All 3 DMZ camos", "en", AFTER), ""); // sob consulta
});

test("toda opcao da lista tem preco, menos a que a equipe responde", () => {
  const noPrice = new Set();
  for (const lang of ["br", "en"]) for (const type of ["camo", "package"]) {
    const menu = ticketMessage({ type, userId: "1", lang }).components[0].toJSON().components[0];
    for (const { value } of menu.options) if (!priceText(value, lang, LAST)) noPrice.add(value);
  }
  assert.deepEqual([...noPrice].sort(), ["Not sure yet", "Não sei ainda", "Pyroclast"]);
});

test("so o DMZ tem preco de pacote, os outros somam", () => {
  assert.equal(priceText("As 3 do DMZ", "br", LAST), "R$ 1.299");
  assert.equal(priceText("As 3 do Multiplayer", "br", LAST), "R$ 1.247");
  assert.equal(priceText("All 3 Warzone camos", "en", LAST), "US$ 267");
  assert.equal(priceText("All 3 Warzone camos", "en", AFTER), "US$ 317");
});

test("total do zero soma a Divergence e as anteriores, igual ao site", () => {
  assert.equal(fromZeroText("Chiral", "br", LAST), "R$ 1.648");
  assert.equal(fromZeroText("Orion Reforged", "br", LAST), "R$ 2.446");
  assert.equal(fromZeroText("Helio", "br", LAST), "R$ 2.498");
  assert.equal(fromZeroText("As 3 do DMZ", "br", LAST), "R$ 2.498");
  assert.equal(fromZeroText("Helio", "en", LAST), "US$ 534");
  assert.equal(fromZeroText("Helio", "en", AFTER), ""); // trio sob consulta
  assert.equal(fromZeroText("Gold", "br", LAST), "");
});

test("escolheu: preco e uma pergunta, com resposta em botao", () => {
  const helio = pickReply({ lang: "br", name: "Helio", proofsUrl: "https://discord.com/x" });
  assert.equal(helio.content, "**Helio: R$ 549**\nEsse valor é pra quem já tem a Divergence, a Chiral e a Ripple Tide. Você já tem?");
  assert.deepEqual(helio.components[0].toJSON().components.map((c) => c.label), ["Já tenho", "Ainda não", "Não sei", "Ver entregas"]);
  assert.match(pickReply({ lang: "en", name: "Chiral" }).content, /already have Divergence\. Do you\?/);
  assert.equal(pickReply({ lang: "br", name: "Gold" }).content, "**Gold: R$ 45 por arma**\nEm quantas armas você quer?");
  for (const name of ["Pyroclast", "Arsenal todo (Divergence)"]) assert.doesNotMatch(pickReply({ lang: "br", name }).content, /undefined|: \*\*/);
  assert.equal(pickReply({ lang: "br", name: "Não sei ainda" }).components[0].toJSON().components.length, 3);
  assert.match(modeReply({ lang: "br", mode: "DMZ" }), /\*\*Chiral\*\*: R\$ 449\n\*\*Ripple Tide\*\*: R\$ 499/);
});

test("resposta da base fecha o valor e so fala da plataforma da pessoa", () => {
  const reply = (answer, ...roleNames) => baseReply({ lang: "br", answer, name: "Chiral", roleNames });
  assert.match(reply("yes", "🎮・PlayStation"), /fica \*\*R\$ 449\*\*[\s\S]*QR Code/);
  assert.match(reply("no", "🟢・Xbox"), /R\$ 1\.648[\s\S]*No Xbox/);
  assert.doesNotMatch(reply("no", "🟢・Xbox"), /senha|QR/);
  assert.match(reply("unsure"), /PlayStation, PC ou Xbox\?/);
});

test("nenhuma mensagem do ticket passa de 45 palavras", () => {
  const words = (t) => t.split(/\s+/).length;
  for (const lang of ["br", "en"]) {
    for (const type of ["camo", "package", "support"]) {
      const m = ticketMessage({ type, userId: "1", lang }), e = m.embeds[0].data;
      assert.ok(words(`${m.content} ${e.title} ${e.description} ${e.footer.text}`) <= 45);
    }
    const names = ["camo", "package"].flatMap((type) => ticketMessage({ type, userId: "1", lang }).components[0].toJSON().components[0].options.map((o) => o.value));
    for (const name of names) {
      const picked = pickReply({ lang, name });
      assert.ok(words(picked.content) <= 45, picked.content);
      if (picked.components && !/sei|sure/.test(name)) for (const answer of ["yes", "no", "unsure"]) {
        for (const role of ["🎮・PlayStation", "💻・PC", "🟢・Xbox"]) assert.ok(words(baseReply({ lang, answer, name, roleNames: [role] })) <= 60);
      }
    }
  }
});
