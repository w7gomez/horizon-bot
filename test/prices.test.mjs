import { mock, test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { PRICES, fromZeroText, priceText } from "../src/prices.js";
import { baseReply, modeReply, nudgeText, orderReply, pickReply, ticketMessage } from "../src/ticket-ui.js";

const LAST = Date.parse("2027-01-05T23:59:59-03:00"), AFTER = LAST + 1000;
// Os textos do ticket leem o relogio: fixa um dia dentro da promocao de Natal.
mock.timers.enable({ apis: ["Date"], now: Date.parse("2026-12-28T12:00:00-03:00") });

test("preco muda so depois do dia 05/01, no horario de Brasilia", () => {
  assert.equal(priceText("Helio", "br", AFTER), "R$ 549");
  assert.equal(priceText("Helio", "en", LAST), "US$ 118");
  assert.equal(priceText("Helio", "en", AFTER), "US$ 179");
  assert.equal(priceText("Gold", "br", LAST), "R$ 38,25 por arma");
  assert.equal(priceText("DMZ Mastery Bundle", "en", LAST), "US$ 254");
  assert.equal(priceText("DMZ Mastery Bundle", "en", AFTER), "US$ 349");
});

test("toda opcao da lista tem preco, menos a que a equipe responde", () => {
  const noPrice = new Set();
  for (const lang of ["br", "en"]) for (const type of ["camo", "package"]) {
    const list = type === "camo" ? modeReply({ lang, type, mode: "all" }) : ticketMessage({ type, userId: "1", lang });
    for (const { value } of row(list)[0].options) if (!priceText(value, lang, LAST)) noPrice.add(value);
  }
  assert.deepEqual([...noPrice].sort(), ["Not sure yet", "Não sei ainda", "Pyroclast"]);
});

test("so o DMZ tem preco de pacote, os outros somam", () => {
  assert.equal(priceText("Pacote de Maestria DMZ", "br", LAST), "R$ 1.104");
  assert.equal(priceText("Pacote de Maestria Multiplayer", "br", LAST), "R$ 1.059");
  assert.equal(priceText("Warzone Mastery Bundle", "en", LAST), "US$ 226");
  assert.equal(priceText("Warzone Mastery Bundle", "en", AFTER), "US$ 317");
});

test("total do zero soma a Divergence e as anteriores, igual ao site", () => {
  assert.equal(fromZeroText("Chiral", "br", LAST), "R$ 1.400");
  assert.equal(fromZeroText("Orion Reforged", "br", LAST), "R$ 2.079");
  assert.equal(fromZeroText("Helio", "br", LAST), "R$ 2.123");
  assert.equal(fromZeroText("Pacote de Maestria DMZ", "br", LAST), "R$ 2.123");
  assert.equal(fromZeroText("Helio", "en", LAST), "US$ 453");
  assert.equal(fromZeroText("Helio", "en", AFTER), "US$ 584");
  assert.equal(fromZeroText("Gold", "br", LAST), "");
});

const said = (m) => [m.content, ...m.embeds.map((e) => `${e.data.title ?? ""} ${e.data.description ?? ""} ${e.data.footer?.text ?? ""}`)].join(" ");
const row = (m) => m.components?.flatMap((r) => r.toJSON().components) ?? [];

test("camo solta fecha o pedido em 3 passos, com o valor certo", () => {
  const pick = pickReply({ lang: "br", type: "camo", name: "Orion Reforged" });
  assert.match(said(pick), /2 de 3 · Orion Reforged, R\$ 424 \(antes R\$ 499\)[\s\S]*a Divergence, a Mercurial Drift e a Polyatomic Reforged[\s\S]*Você já tem\?/);
  assert.deepEqual(row(pick).map((c) => c.label), ["Sim, tenho todas", "Só a Divergence", "Nenhuma", "Não sei"]);
  const value = (answer, name = "Orion Reforged") => said(baseReply({ lang: "br", answer, name })).match(/Valor: \*\*(.+?)\*\*/)[1];
  assert.equal(value("yes"), "R$ 424");
  assert.equal(value("no"), "R$ 2.079");
  assert.equal(value("div"), "R$ 1.059"); // quem ja tem a Divergence nao ve o preco do zero
  assert.equal(value("div", "Ripple Tide"), "R$ 805");
  assert.equal(value("div", "Helio"), "R$ 1.104"); // as tres do DMZ saem pelo pacote
  assert.match(said(baseReply({ lang: "br", answer: "div", name: "Ripple Tide" })), /Já inclui fazer a Chiral\./);
  assert.equal(value("unsure"), "de R$ 424 a R$ 2.079");
  assert.equal(value("no", "Chiral"), "R$ 1.400");
  assert.equal(value("no", "Pacote de Maestria DMZ"), "R$ 2.123");
  assert.equal(value("5", "Gold"), "5 armas, R$ 191");
  assert.equal(value("team", "Gold"), "R$ 38,25 por arma");
  assert.equal(value("no", "Divergence nas 33 armas"), "R$ 1.019");
  assert.equal(value("team", "Pyroclast"), "a equipe te passa aqui");
});

test("o pacote do DMZ so e oferecido para quem escolhe a Chiral", () => {
  const offers = (name, answer = "yes") => row(baseReply({ lang: "br", answer, name })).filter((c) => c.custom_id.startsWith("ticketsee:")).map((c) => c.label);
  assert.deepEqual(offers("Chiral"), ["Ver as 3 do DMZ por R$ 1.104"]);
  for (const name of ["Ripple Tide", "Helio", "Orion Reforged", "Pacote de Maestria DMZ"]) assert.deepEqual(offers(name), []);
  // Do zero, o botao mostra o total do zero: R$ 1.104 ao lado de R$ 1.400 viraria R$ 2.123 no toque seguinte.
  assert.deepEqual(offers("Chiral", "no"), ["Ver as 3 do DMZ por R$ 2.123"]);
  assert.deepEqual(offers("Chiral", "unsure"), []);
});

test("quem pede pacote so ve pacote, ate quando nao sabe qual", () => {
  const m = ticketMessage({ type: "package", userId: "1", lang: "br" });
  assert.equal(m.files[0].name, "pacotes.jpg");
  assert.deepEqual(row(m)[0].options.map((o) => o.value), ["Pacote de Maestria DMZ", "Pacote de Maestria Multiplayer", "Pacote de Maestria Warzone", "Divergence nas 33 armas", "Não sei ainda"]);
  assert.deepEqual(pickReply({ lang: "br", type: "package", name: "Pacote de Maestria DMZ" }).files.map((f) => f.name), ["pacote-de-maestria-dmz.jpg"]);
  assert.match(said(modeReply({ lang: "br", type: "package", mode: "Warzone" })), /Pacote de Maestria Warzone, R\$ 1\.017 \(antes R\$ 1\.197\)/);
  assert.deepEqual(row(modeReply({ lang: "br", type: "camo", mode: "DMZ" })).map((c) => c.label), ["Chiral, R$ 381", "Ripple Tide, R$ 424", "Helio, R$ 466"]);
});

test("pedido feito chama a equipe e so fala da plataforma da pessoa", () => {
  const order = (...roleNames) => orderReply({ lang: "br", answer: "yes", name: "Chiral", roleNames, teamIds: ["5"] });
  assert.match(said(order("🎮・PlayStation")), /<@&5>[\s\S]*Pedido feito![\s\S]*R\$ 381\*\*\nPlataforma: \*\*PlayStation\*\*[\s\S]*print[\s\S]*QR Code/);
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
      const m = check(step === "ticketsee" ? pickReply({ lang, type, name: a }) : step === "ticketmode" ? modeReply({ lang, type, mode: a }) : baseReply({ lang, answer: a, name: b }), step === "ticketbase" ? 70 : 55);
      if (step === "ticketbase") assert.match(said(m), /receber a parte que falta|get back the part that's left/);
      assert.ok(row(m).length, `sem saida: ${id}`);
      for (const c of row(m)) follow(c.custom_id);
    };
    const first = check(ticketMessage({ type, userId: "1", lang }));
    const list = type === "camo" ? check(modeReply({ lang, type, mode: "all" })) : first;
    for (const { value } of row(list)[0].options) for (const c of row(check(pickReply({ lang, type, name: value })))) follow(c.custom_id);
    const before = orders;
    if (type === "camo") for (const c of row(first)) if (!c.custom_id.endsWith(":all:camo")) follow(c.custom_id);
    assert.equal(orders, before); // os botoes de modo levam aos mesmos pedidos da lista
    // camo: 3 maestrias x 3, 6 com anterior x 4, 3 por arma x 5, Pyroclast e o pacote do DMZ x 3. pacote: 3 x 3 e a Divergence x 2.
    assert.equal(orders, type === "camo" ? 52 : 11);
  }
});

test("miniatura entra no menu quando existe", () => {
  const { options } = row(modeReply({ lang: "br", type: "camo", mode: "all", emojis: { chiral: "55" } }))[0];
  assert.equal(options[0].value, "Chiral");
  assert.equal(options[0].emoji.id, "55");
  assert.equal(options[1].emoji, undefined);
});

test("15% de Natal some sozinho depois do dia 05/01", () => {
  const texts = () => ["br", "en"].flatMap((lang) => [
    said(ticketMessage({ type: "camo", userId: "1", lang })), JSON.stringify(row(modeReply({ lang, type: "camo", mode: "all" }))),
    said(pickReply({ lang, type: "camo", name: "Chiral" })), said(baseReply({ lang, answer: "yes", name: "Chiral" })),
    said(orderReply({ lang, answer: "yes", name: "Chiral", roleNames: [], teamIds: [] })), nudgeText({ lang, userId: "1", type: "camo" }), nudgeText({ lang, userId: "1", type: "package" }),
  ]);
  for (const t of texts()) assert.match(t, /15%|antes R\$|was US\$/);
  assert.match(nudgeText({ lang: "br", userId: "1", type: "camo" }), /A Chiral sai de R\$ 449 por R\$ 381/);
  assert.match(nudgeText({ lang: "br", userId: "1", type: "package" }), /O Pacote de Maestria DMZ sai de R\$ 1\.299 por R\$ 1\.104/);
  mock.timers.setTime(AFTER);
  for (const t of texts()) assert.doesNotMatch(t, /15%|antes R\$|was US\$|undefined/);
  assert.match(said(pickReply({ lang: "br", type: "camo", name: "Chiral" })), /Chiral, R\$ 449 /);
  assert.doesNotMatch(said(baseReply({ lang: "br", answer: "team", name: "Pyroclast" })), /15%/);
});

test("camo solta comeca pelo modo e mostra no maximo 4 camos por vez", () => {
  const first = row(ticketMessage({ type: "camo", userId: "1", lang: "br" }));
  assert.deepEqual(first.map((c) => c.label), ["DMZ", "Multiplayer", "Warzone", "Gold e outras", "Ver todas", "Equipe • Staff"]);
  const shown = ["DMZ", "Multiplayer", "Warzone", "base"].flatMap((mode) => {
    const camos = row(modeReply({ lang: "br", type: "camo", mode })).map((c) => c.custom_id.split(":")[2]);
    assert.ok(camos.length <= 4);
    return camos;
  });
  const all = row(modeReply({ lang: "br", type: "camo", mode: "all" }))[0].options.map((o) => o.value);
  assert.deepEqual([...shown, "Não sei ainda"], all); // nenhuma camo se perde
});

test("Platinum e Harmonic Break avisam a base antes de Fazer pedido", async () => {
  const { baseReply } = await import("../src/ticket-ui.js");
  const says = (lang, name, answer) => baseReply({ lang, name, answer }).embeds[0].data.description;
  for (const answer of ["1", "10", "team"]) {
    assert.match(says("br", "Platinum", answer), /Gold na classe toda/);
    assert.match(says("en", "Harmonic Break", answer), /Platinum on all 33 weapons/);
  }
  assert.doesNotMatch(says("br", "Gold", "1"), /já tem/);
});

test("quem nao sabe se tem a base ve do menor ao maior valor, em toda maestria e pacote", () => {
  mock.timers.setTime(LAST);
  const seen = (name, lang) => said(baseReply({ lang, answer: "unsure", name }));
  assert.match(seen("Chiral", "br"), /de R\$ 381 a R\$ 1\.400/);
  assert.match(seen("Chiral", "en"), /US\$ 75 to US\$ 275/);
  for (const lang of ["br", "en"]) for (const name of [...Object.keys(PRICES), lang === "br" ? "Pacote de Maestria DMZ" : "DMZ Mastery Bundle"]) {
    assert.ok(seen(name, lang).includes(fromZeroText(name, lang)) && fromZeroText(name, lang), name);
  }
});

test("quem ja comecou a maestria le que paga so o que falta; camo por arma nao", () => {
  for (const answer of ["yes", "div", "no"]) {
    assert.match(said(baseReply({ lang: "br", answer, name: "Ripple Tide" })), /Já começou[^?]*\? Paga só o que falta\./);
    assert.match(said(baseReply({ lang: "en", answer, name: "Ripple Tide" })), /Already started[^?]*\? You only pay for what's left\./);
  }
  for (const [name, answer] of [["Gold", "3"], ["Pyroclast", "team"]]) assert.doesNotMatch(said(baseReply({ lang: "br", answer, name })), /Já começou/);
});

test("onde vale o preco de pacote, o chat nao promete pagar so o que falta", () => {
  const text = (name, answer) => said(baseReply({ lang: "br", answer, name }));
  for (const [name, answer] of [["Helio", "div"], ["Helio", "no"], ["Pacote de Maestria DMZ", "no"]]) {
    assert.doesNotMatch(text(name, answer), /Paga só o que falta/);
    assert.match(text(name, answer), /Já começou\? A equipe te passa o valor certo\./);
  }
  assert.match(text("Ripple Tide", "div"), /Já inclui fazer a Chiral\. Já começou\? Paga só o que falta\./);
});
