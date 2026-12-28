import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { fromZeroText, priceText } from "../src/prices.js";
import { baseReply, modeReply, orderReply, pickReply, ticketMessage } from "../src/ticket-ui.js";

const LAST = Date.parse("2027-01-05T23:59:59-03:00"), AFTER = LAST + 1000;

test("preco muda so depois do dia 05/01, no horario de Brasilia", () => {
  assert.equal(priceText("Helio", "br", AFTER), "R$ 549");
  assert.equal(priceText("Helio", "en", LAST), "US$ 139");
  assert.equal(priceText("Helio", "en", AFTER), "US$ 179");
  assert.equal(priceText("Gold", "br", LAST), "R$ 45 por arma");
  assert.equal(priceText("DMZ Mastery Bundle", "en", LAST), "US$ 299");
  assert.equal(priceText("DMZ Mastery Bundle", "en", AFTER), ""); // sob consulta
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
  assert.equal(priceText("Pacote de Maestria DMZ", "br", LAST), "R$ 1.299");
  assert.equal(priceText("Pacote de Maestria Multiplayer", "br", LAST), "R$ 1.247");
  assert.equal(priceText("Warzone Mastery Bundle", "en", LAST), "US$ 267");
  assert.equal(priceText("Warzone Mastery Bundle", "en", AFTER), "US$ 317");
});

test("total do zero soma a Divergence e as anteriores, igual ao site", () => {
  assert.equal(fromZeroText("Chiral", "br", LAST), "R$ 1.648");
  assert.equal(fromZeroText("Orion Reforged", "br", LAST), "R$ 2.446");
  assert.equal(fromZeroText("Helio", "br", LAST), "R$ 2.498");
  assert.equal(fromZeroText("Pacote de Maestria DMZ", "br", LAST), "R$ 2.498");
  assert.equal(fromZeroText("Helio", "en", LAST), "US$ 534");
  assert.equal(fromZeroText("Helio", "en", AFTER), ""); // trio sob consulta
  assert.equal(fromZeroText("Gold", "br", LAST), "");
});

const said = (m) => [m.content, ...m.embeds.map((e) => `${e.data.title ?? ""} ${e.data.description ?? ""} ${e.data.footer?.text ?? ""}`)].join(" ");
const row = (m) => m.components?.flatMap((r) => r.toJSON().components) ?? [];

test("camo solta fecha o pedido em 3 passos, com o valor certo", () => {
  const pick = pickReply({ lang: "br", type: "camo", name: "Orion Reforged" });
  assert.match(said(pick), /2 de 3 · Orion Reforged, R\$ 499[\s\S]*a Divergence, a Mercurial Drift e a Polyatomic Reforged[\s\S]*Você já tem\?/);
  assert.deepEqual(row(pick).map((c) => c.label), ["Sim, tenho todas", "Não tenho todas", "Não sei"]);
  const value = (answer, name = "Orion Reforged") => said(baseReply({ lang: "br", answer, name })).match(/Valor: \*\*(.+?)\*\*/)[1];
  assert.equal(value("yes"), "R$ 499");
  assert.equal(value("no"), "R$ 2.446");
  assert.equal(value("unsure"), "a partir de R$ 499");
  assert.equal(value("no", "Chiral"), "R$ 1.648");
  assert.equal(value("no", "Pacote de Maestria DMZ"), "R$ 2.498");
  assert.equal(value("5", "Gold"), "5 armas, R$ 225");
  assert.equal(value("team", "Gold"), "R$ 45 por arma");
  assert.equal(value("no", "Divergence nas 33 armas"), "R$ 1.199");
  assert.equal(value("team", "Pyroclast"), "a equipe te passa aqui");
});

test("o pacote do DMZ so e oferecido para quem escolhe a Chiral", () => {
  const offers = (name) => row(baseReply({ lang: "br", answer: "yes", name })).filter((c) => c.custom_id.startsWith("ticketsee:")).map((c) => c.label);
  assert.deepEqual(offers("Chiral"), ["Ver as 3 do DMZ por R$ 1.299"]);
  for (const name of ["Ripple Tide", "Helio", "Orion Reforged", "Pacote de Maestria DMZ"]) assert.deepEqual(offers(name), []);
});

test("quem pede pacote so ve pacote, ate quando nao sabe qual", () => {
  const m = ticketMessage({ type: "package", userId: "1", lang: "br" });
  assert.equal(m.files[0].name, "pacotes.jpg");
  assert.deepEqual(row(m)[0].options.map((o) => o.value), ["Pacote de Maestria DMZ", "Pacote de Maestria Multiplayer", "Pacote de Maestria Warzone", "Divergence nas 33 armas", "Não sei ainda"]);
  assert.deepEqual(pickReply({ lang: "br", type: "package", name: "Pacote de Maestria DMZ" }).files.map((f) => f.name), ["pacote-de-maestria-dmz.jpg"]);
  assert.match(said(modeReply({ lang: "br", type: "package", mode: "Warzone" })), /Pacote de Maestria Warzone, R\$ 1\.197/);
  assert.deepEqual(row(modeReply({ lang: "br", type: "camo", mode: "DMZ" })).map((c) => c.label), ["Chiral, R$ 449", "Ripple Tide, R$ 499", "Helio, R$ 549"]);
});

test("pedido feito chama a equipe e so fala da plataforma da pessoa", () => {
  const order = (...roleNames) => orderReply({ lang: "br", answer: "yes", name: "Chiral", roleNames, teamIds: ["5"] });
  assert.match(said(order("🎮・PlayStation")), /<@&5>[\s\S]*Pedido feito![\s\S]*R\$ 449\*\*\nPlataforma: \*\*PlayStation\*\*[\s\S]*print[\s\S]*QR Code/);
  assert.doesNotMatch(said(order("🟢・Xbox")), /senha|QR/);
  assert.match(said(order()), /PlayStation, PC ou Xbox\?/);
  assert.equal(order().embeds[0].data.fields, undefined); // fields quer dizer "equipe assumiu"
  assert.deepEqual(row(order()), []);
});

// Anda por todos os botoes de todas as opcoes, como um cliente que toca em tudo.
test("todo caminho chega no pedido, com foto que existe e texto curto", () => {
  const words = (m) => said(m).trim().split(/\s+/).length;
  for (const lang of ["br", "en"]) for (const type of ["camo", "package"]) {
    const check = (m, max = 55) => {
      assert.ok(words(m) <= max, said(m));
      assert.doesNotMatch(said(m), /undefined|null|\*\*\*\*/);
      for (const f of m.files ?? []) assert.ok(existsSync(f.attachment), f.attachment);
      for (const e of m.embeds) if (e.data.image) assert.equal(e.data.image.url, `attachment://${m.files[0].name}`);
      for (const c of row(m)) assert.ok((c.custom_id ?? "").length <= 100 && (c.label ?? "").length <= 80);
      return m;
    };
    let orders = 0;
    const seen = new Set();
    const follow = (id) => {
      if (seen.has(id)) return;
      seen.add(id);
      const [step, , a, b] = id.split(":");
      if (step === "ticketorder") { check(orderReply({ lang, answer: a, name: b, roleNames: ["🎮・PlayStation"], teamIds: ["5"] }), 65); orders++; return; }
      if (step === "ticketagain" || step === "ticketteam") return;
      const m = check(step === "ticketsee" ? pickReply({ lang, type, name: a }) : step === "ticketmode" ? modeReply({ lang, type, mode: a }) : baseReply({ lang, answer: a, name: b }));
      assert.ok(row(m).length, `sem saida: ${id}`);
      for (const c of row(m)) follow(c.custom_id);
    };
    const first = check(ticketMessage({ type, userId: "1", lang }));
    for (const { value } of row(first)[0].options) for (const c of row(check(pickReply({ lang, type, name: value })))) follow(c.custom_id);
    // camo: 9 maestrias x 3, 3 por arma x 5, Pyroclast e o pacote do DMZ x 3. pacote: 3 x 3 e a Divergence x 2.
    assert.equal(orders, type === "camo" ? 46 : 11);
  }
});

test("miniatura entra no menu quando existe", () => {
  const { options } = row(ticketMessage({ type: "camo", userId: "1", lang: "br", emojis: { chiral: "55" } }))[0];
  assert.equal(options[0].value, "Chiral");
  assert.equal(options[0].emoji.id, "55");
  assert.equal(options[1].emoji, undefined);
});
