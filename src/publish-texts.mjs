// Fonte unica dos textos do servidor (precos, how-it-works, ticket, rules, faq e os 14 posts).
// So edita mensagens que ja existem. Uso: node src/publish-texts.mjs [--dry-run] [--regular]
// --regular: tabela de preco depois do Founders price (2027-01-05). Nao liga o bot, usa so REST.
import { readFileSync, writeFileSync } from "node:fs";
import { REST, Routes } from "discord.js";
import { PRICES, DMZ_TRIO } from "./prices.js";

const DRY = process.argv.includes("--dry-run");
const REGULAR = process.argv.includes("--regular");
// --only=painel: publica so as mensagens com esse trecho no nome.
const ONLY = process.argv.find((x) => x.startsWith("--only="))?.slice(7);

const env = Object.fromEntries(readFileSync(new URL("../../.env", import.meta.url), "utf8")
  .split(/\r?\n/).map((l) => l.match(/^\s*(\w+)\s*=\s*["']?(.+?)["']?\s*$/)).filter(Boolean).map((m) => [m[1], m[2]]));
const G = env.GUILD_ID || "1170774977738448930";
const rest = new REST().setToken(env.DISCORD_TOKEN);
const ART = new URL("../../assets/banners-v3/", import.meta.url);
const COLOR = 0x7c3aed;

const PROOFS = "1583516790833545297";
// Um canal por idioma. Quem nao escolheu idioma ve os dois.
const BR = { how: "1583519395941064764", prices: "1583519398344532140", ticket: "1170774978782830683", rules: "1583516768348151838" };
const EN = { how: "1586477476828287047", prices: "1586477481618047046", ticket: "1586477490879209666", rules: "1586477493685067927" };
const FORUM = { mp: "1583519404124278897", wz: "1583519407735447622", dmz: "1583519411548065883", base: "1583519414102397098" };
const link = (label, id) => ({ type: 2, style: 5, label, url: `https://discord.com/channels/${G}/${id}` });
const row = (...components) => ({ type: 1, components });

// nome: [post no forum, capa, R$, US$ ate 05/01, US$ regular]
const CAMOS = {
  mp: {
    "Mercurial Drift": ["1583519592414969974", "mercurial-drift", ...PRICES["Mercurial Drift"]],
    "Polyatomic Reforged": ["1583519599662469131", "polyatomic-reforged", ...PRICES["Polyatomic Reforged"]],
    "Orion Reforged": ["1583519603454251140", "orion-reforged", ...PRICES["Orion Reforged"]],
  },
  wz: {
    Parallax: ["1583519610005626921", "parallax", ...PRICES["Parallax"]],
    "Damascus Reforged": ["1583519614086811671", "damascus-reforged", ...PRICES["Damascus Reforged"]],
    Empyros: ["1583519618797142289", "empyros", ...PRICES["Empyros"]],
  },
  dmz: {
    Chiral: ["1583519623587045528", "chiral", ...PRICES["Chiral"]],
    "Ripple Tide": ["1583519627336491210", "ripple-tide", ...PRICES["Ripple Tide"]],
    Helio: ["1583519631358828545", "helio", ...PRICES["Helio"]],
  },
};
const MODE = { mp: "Multiplayer", wz: "Warzone", dmz: "DMZ" };
const usd = (founder, regular) => (REGULAR && regular === null ? "On request" : REGULAR || !regular ? `US$ ${REGULAR && regular ? regular : founder}` : `US$ ${founder} (regular US$ ${regular})`);

// ---------- posts dos foruns ----------
const post = (name, cover, pt, en) => ({
  image: `cover-${cover}.png`,
  embeds: [{
    title: name,
    color: COLOR,
    description: `${pt}\n\nO que você já desbloqueou abate no preço.\nPeça em <#${BR.ticket}>\n\n**English**\n${en}\n\nWhat you already unlocked comes off the price.\nOrder in <#${EN.ticket}>`,
  }],
});
const edits = [];
const edit = (label, channel, message, payload) => edits.push({ label, channel, message, ...payload });
for (const [mode, camos] of Object.entries(CAMOS)) {
  for (const [name, [id, cover, brl, founder, regular]] of Object.entries(camos)) {
    const price = REGULAR ? `**US$ ${regular}**` : `**US$ ${founder}** until January 5, regular US$ ${regular}`;
    edit(name, id, id, post(name, cover,
      `**R$ ${brl}**\nMastery de ${MODE[mode]}, no PlayStation, PC e Xbox\nJogado na mão, na sua conta, com entrega rápida`,
      `${price}\n${MODE[mode]} mastery, on PlayStation, PC and Xbox\nPlayed by hand, on your account, with fast delivery`));
  }
}
const base = (name, id, cover, ptPrice, enPrice, ptNote, enNote, time = ["com entrega rápida", "with fast delivery"]) => edit(name, id, id, post(name, cover,
  `**${ptPrice}**\n${ptNote}\nNo PlayStation, PC e Xbox\nJogado na mão, na sua conta, ${time[0]}`,
  `**${enPrice}**\n${enNote}\nOn PlayStation, PC and Xbox\nPlayed by hand, on your account, ${time[1]}`));
const QUOTED = ["com prazo confirmado no ticket", "with the delivery time confirmed in your ticket"];
base("Gold", "1583519638611034205", "gold", "R$ 45 por arma", "US$ 9 per weapon", "É a base pra Platinum", "This is the base for Platinum");
base("Platinum", "1583519641630679041", "platinum", "R$ 20 por arma", "US$ 4 per weapon", "Exige Gold em todas as armas da classe", "Requires Gold on every weapon in the class");
base("Harmonic Break", "1583519644927529012", "harmonic-break", "R$ 15 por arma", "US$ 3 per weapon", "Exige Platinum no arsenal todo", "Requires Platinum on the whole arsenal");
base("Divergence", "1583519648639492127", "divergence", "R$ 1.199", "US$ 235", "Pacote do arsenal todo", "Full arsenal package", QUOTED);
base("Pyroclast", "1583519654326837279", "pyroclast", "Preço sob consulta", "Price on request", "Pyroclast, Terminus, Scatter, Cascade. O valor muda por arma e etapa", "Pyroclast, Terminus, Scatter, Cascade. Price varies by weapon and stage", QUOTED);

// ---------- prices ----------
const prices = (lang, ids, head, combo, basePrices, labels) => {
  const line = ([name, [, , brl, founder, regular]]) => `**${name}**\n${lang === BR ? `R$ ${brl}` : usd(founder, regular)}`;
  const say = (i, title, description, components) => edit(`prices ${lang === BR ? "br" : "en"} ${i + 1}`, lang.prices, ids[i], { embeds: [{ title, color: COLOR, description }], components: components && [row(...components)] });
  say(0, ...head);
  ["mp", "wz", "dmz"].forEach((mode, i) => say(i + 1, `${MODE[mode]} mastery`,
    [...Object.entries(CAMOS[mode]), ...(mode === "dmz" ? [[combo, [, , ...DMZ_TRIO]]] : [])].map(line).join("\n"), [link(labels[0], FORUM[mode])]));
  say(4, labels[3], basePrices.join("\n"), [link(labels[0], FORUM.base), link(labels[1], lang.ticket), link(labels[2], PROOFS)]);
};
prices(BR, ["1583523309662765146", "1583523314603659484", "1583523319485964380", "1583523323516682476", "1583523328063176825"],
  ["Preços", "PlayStation, PC e Xbox. PIX, PayPal ou cartão.\nO que você já desbloqueou abate no preço.\nEntrega rápida: Chiral e Ripple Tide já saíram em menos de 2 dias. O seu prazo vem com o orçamento."],
  "As três", [
    "**Gold**\nR$ 45 por arma",
    "**Platinum**\nR$ 20 por arma\nPede Gold na classe toda",
    "**Harmonic Break**\nR$ 15 por arma\nPede Platinum no arsenal todo",
    "**Divergence**\nR$ 1.199, arsenal todo",
    "**Pyroclast**\nSob consulta",
  ], ["Detalhes", "Pedir minha camo", "Entregas", "Base e prestígio"]);
prices(EN, ["1586477482339598461", "1586477483975508109", "1586477485573284034", "1586477486647156810", "1586477487611838566"],
  ["Prices", `PlayStation, PC and Xbox. PayPal or card.\nWhat you already unlocked comes off the price.\nFast delivery: we've finished Chiral and Ripple Tide in under 2 days each. Your delivery time comes with your quote.${REGULAR ? "" : "\nFounders price until January 5. Regular price after that."}`],
  "All three", [
    "**Gold**\nUS$ 9 per weapon",
    "**Platinum**\nUS$ 4 per weapon\nNeeds Gold on the whole class",
    "**Harmonic Break**\nUS$ 3 per weapon\nNeeds Platinum on the whole arsenal",
    "**Divergence**\nUS$ 235, whole arsenal",
    "**Pyroclast**\nOn request",
  ], ["Details", "Order my camo", "Proofs", "Base and prestige"]);

// ---------- how-it-works ----------
const embed = (title, description) => ({ title, color: COLOR, description });
edit("como-funciona", BR.how, "1583519462571638939", {
  image: "banner-horizon.png", embedImage: 0,
  embeds: [embed("Como funciona", `Quem joga é a equipe do Axadasz e do Gomez, ex-pros de Warzone.

**1. Escolha a camo.** Os preços estão em <#${BR.prices}>.
**2. Abra um ticket.** Diga plataforma, armas e progresso atual. O orçamento é grátis.
**3. Pague dentro do ticket.** PIX, PayPal ou cartão.
**4. Libere o acesso.**
• PlayStation: mandamos um QR Code do nosso console e você escaneia com o celular. Sem senha.
• PC na Steam: também por QR Code, escaneado com o app da Steam. Sem senha.
• Battle.net e Xbox: combinamos o acesso no ticket.
**5. A gente joga.** Na entrega você recebe prints ou vídeo.

Jogado na mão, na sua conta. Entrega rápida: Chiral e Ripple Tide já saíram em menos de 2 dias.`)],
  components: [row(link("Preços", BR.prices), link("Pedir minha camo", BR.ticket), link("Entregas", PROOFS))],
});
edit("how-it-works", EN.how, "1586477478652809331", {
  image: "banner-horizon.png", embedImage: 0,
  embeds: [embed("How it works", `Your games are played by Axadasz and Gomez's team, ex-pro Warzone players.

**1. Pick your camo.** Prices are in <#${EN.prices}>.
**2. Open a ticket.** Tell us your platform, weapons and current progress. The quote is free.
**3. Pay inside the ticket.** PayPal or card.
**4. Give us access.**
• PlayStation: we send a QR Code from our console and you scan it with your phone. No password.
• PC on Steam: also by QR Code, scanned with the Steam app. No password.
• Battle.net and Xbox: we agree on access in your ticket.
**5. We play.** At delivery you get screenshots or video.

Played by hand, on your account. Fast delivery: we've finished Chiral and Ripple Tide in under 2 days each.`)],
  components: [row(link("Prices", EN.prices), link("Order my camo", EN.ticket), link("Proofs", PROOFS))],
});
const [AX, GZ, VG] = ["<@519200651172118531>", "<@1105526635219927070>", "<@789842067638452276>"];
edit("equipe br", BR.how, "1584994508419104869", {
  image: "banner-team.png", embedImage: 0,
  embeds: [embed("Conheça a equipe", `Ex-pros de Warzone, com anos de campeonatos brasileiros.

**Axadasz** (${AX}), founder
Mais de 10× Top 250, jogou a EWC 2026, final mundial da WSOW 2025, 2º na final LATAM Sul
**Gomez** (${GZ}), founder
3× Top 250, classificatória da EWC 2026, campeonatos brasileiros
**VaghettiWZ** (${VG}), player
1× Top 250, ex-pro de Warzone`), embed("Por que a Horizon", `• Atendemos PlayStation, PC e Xbox
• Progresso na mão, com o jogo rodando normal
• No PlayStation e na Steam, login por QR Code, sem senha
• O que você já desbloqueou abate no preço
• Prints ou vídeo na entrega
• Não começou: 100% de volta. Já começou: reembolso da parte que falta`)],
});
edit("equipe en", EN.how, "1586477479827218527", {
  image: "banner-team.png", embedImage: 0,
  embeds: [embed("Meet the team", `Ex-pro Warzone players, with years of Brazilian tournaments behind them.

**Axadasz** (${AX}), founder
Top 250 more than 10 times, played EWC 2026, WSOW 2025 Global Finals, 2nd at the WSOW 2025 LATAM South Final
**Gomez** (${GZ}), founder
Top 250 3 times, EWC 2026 qualifiers, Brazilian tournament circuit
**VaghettiWZ** (${VG}), player
Top 250 once, ex-pro Warzone`), embed("Why Horizon", `• PlayStation, PC and Xbox
• Played by hand, with the game running normally
• On PlayStation and Steam, QR Code login with no password
• What you already unlocked comes off the price
• Screenshots or video at delivery
• Not started: 100% refund. Already started: refund for the part not done yet`)],
});

// ---------- ticket e proofs ----------
const button = (label, custom_id, style) => ({ type: 2, style, label, custom_id });
edit("painel do ticket br", BR.ticket, "1583520902660890717", {
  image: "banner-horizon.png", embedImage: 0,
  embeds: [embed("Quer uma camo? Pede aqui", "Toque no botão e abre um chat só seu com a nossa equipe.\nVocê escolhe a camo e vê o preço na hora.")],
  components: [row(button("Quero uma camo", "ticket:camo", 1), button("Quero um pacote", "ticket:package", 2), button("Tenho uma dúvida", "ticket:support", 2))],
});
edit("painel do ticket en", EN.ticket, "1586477492317982952", {
  image: "banner-horizon.png", embedImage: 0,
  embeds: [embed("Want a camo? Order here", "Tap a button and a private chat with our team opens.\nPick your camo and see the price right away.")],
  components: [row(button("I want a camo", "ticket:camo", 1), button("I want a bundle", "ticket:package", 2), button("I have a question", "ticket:support", 2))],
});
edit("topo do proofs", PROOFS, "1584990879699968161", {
  image: "banner-horizon.png", embedImage: 0,
  embeds: [{
    title: "Entregas",
    color: COLOR,
    description: "Entregas reais, com o nome do cliente borrado.\nO prazo depende da camo e do seu progresso, e vem junto com o orçamento.\nReembolso: não começou, devolve 100%. Já começou, devolve a parte que falta.\n\n**Proofs**\nReal deliveries. Client names are blurred.\nDelivery time depends on the camo and your progress, and comes with your quote.\nRefunds: not started, 100% back. Already started, you're refunded for the part not done yet.",
  }],
});

// ---------- mensagens longas: troca so o trecho, em cima do texto que esta no ar ----------
const swap = (text, pairs, where) => pairs.reduce((t, [from, to]) => {
  if (t.includes(to)) return t;
  if (!t.includes(from)) throw new Error(`${where}: trecho nao achado: ${from.slice(0, 60)}`);
  return t.replace(from, to);
}, text);
const toEN = (e) => JSON.parse(Object.keys(BR).reduce((t, k) => t.replaceAll(`<#${BR[k]}>`, `<#${EN[k]}>`), JSON.stringify(e)));
const patchLive = (label, channel, message, change, image) => edits.push({ label, channel, message, change, image, embedImage: 0 });
const find = (embeds, re) => { const e = embeds.find((x) => re.test(x.title)); if (!e) throw new Error(`embed nao achado: ${re}`); return e; };

patchLive("regras", BR.rules, "1583519476668694529", (embeds) => {
  const pt = find(embeds, /^Regras/);
  return [
    { ...pt, description: swap(pt.description, [
      ["Antes de tudo, cuidado com golpes. A Horizon nunca pede senha nem código SMS no privado. No PlayStation, o login é por QR Code, sem senha. No PC e no Xbox, o acesso é combinado só dentro do ticket. Se alguém te chamar no privado pedindo isso, é golpe. Avisa a equipe no ticket.",
        "Antes de tudo, cuidado com golpes. A Horizon nunca pede senha nem código SMS no privado. No PlayStation e na Steam, o login é por QR Code, sem senha. Na Battle.net e no Xbox, o acesso é combinado só dentro do ticket. Se alguém te chamar no privado pedindo isso, é golpe. Avisa a equipe no ticket."],
      ["por PIX ou cartão (fora do Brasil: PayPal ou cartão via Stripe)", "por PIX, PayPal ou cartão"],
    ], "rules pt") },
  ];
}, "banner-horizon.png");
patchLive("rules", EN.rules, "1586477494817661040", (embeds) => {
  const en = find(embeds, /^Rules/);
  return [
    { ...en, description: swap(en.description, [
      ["Watch out for scams. Horizon never asks for a password or SMS code in DMs. On PlayStation, login is by QR Code, no password. On PC and Xbox, access is agreed only inside the ticket. If someone DMs you asking for it, it is a scam. Tell staff in your ticket.",
        "Watch out for scams. Horizon never asks for a password or SMS code in DMs. On PlayStation and Steam, login is by QR Code, no password. On Battle.net and Xbox, access is agreed only inside the ticket. If someone DMs you asking for it, it is a scam. Tell staff in your ticket."],
      ["by PayPal or card (Stripe); Brazil: PIX or card.", "by PayPal or card. In Brazil, also PIX."],
    ], "rules en") },
  ];
}, "banner-horizon.png");

const faq = (label, channel, message, title, answers) => patchLive(label, channel, message, ([live]) => {
  const e = channel === "FAQ_EN" ? toEN(live) : live;
  for (const q of Object.keys(answers)) if (!e.fields.some((f) => f.name === q)) throw new Error(`${label}: pergunta nao achada: ${q}`);
  return [{ ...e, title, fields: e.fields.map((f) => ({ ...f, value: answers[f.name] ?? f.value })) }];
}, "banner-horizon.png");
faq("faq br", "FAQ_BR", "1583519480800350380", "Perguntas frequentes", {
  "Quem está por trás da Horizon?": `Ex-pros de Warzone. Os founders **Axadasz** (${AX}), mais de 10× Top 250, EWC 2026 e final mundial da WSOW 2025, e **Gomez** (${GZ}), 3× Top 250. E o player **VaghettiWZ** (${VG}), 1× Top 250.`,
  "Preciso passar minha senha?": "No PlayStation e na Steam, não. A gente manda o QR Code no ticket e você escaneia com o celular. Na Battle.net e no Xbox, o acesso é combinado dentro do ticket. Nunca pedimos senha nem código SMS no privado.",
  "Quanto tempo demora?": "Entrega rápida: Chiral e Ripple Tide já saíram em menos de 2 dias. Depende da camo e do seu progresso, por isso confirmamos no ticket.",
  "Quanto custa e como pago?": "O valor depende da camo e do progresso atual. Pagamento por PIX, PayPal ou cartão, sempre dentro do ticket.",
});
faq("faq en", "FAQ_EN", "1583532330587525302", "Frequently asked questions", {
  "Who is behind Horizon?": `Ex-pro Warzone players. Founders **Axadasz** (${AX}), Top 250 more than 10 times, EWC 2026 and WSOW 2025 Global Finals, and **Gomez** (${GZ}), Top 250 3 times. Plus player **VaghettiWZ** (${VG}), Top 250 once.`,
  "Do I need to share my password?": "On PlayStation and Steam, no. We send the QR Code in your ticket and you scan it with your phone. On Battle.net and Xbox, access is agreed inside the ticket. We never ask for a password or SMS code in DMs.",
  "How long does it take?": "Fast delivery: we've finished Chiral and Ripple Tide in under 2 days each. It depends on the camo and your current progress, so we confirm it in your ticket.",
  "How much is it and how do I pay?": "Price depends on the camo and your current progress. PayPal or card, always inside the ticket. In Brazil, also PIX.",
});

patchLive("anuncio fixado", "NEWS", "1585003000693391487", (embeds) => {
  const pt = find(embeds, /^Quer a camo/), en = toEN(find(embeds, /^Want the camo/));
  return [
    { ...pt, title: "Quer a camo sem o grind?", description: swap(pt.description, [
      ["na sua conta, pelo nosso PlayStation. Somos", "na sua conta, no PlayStation, PC e Xbox. Somos"],
      ["você escolhe a camo, abre um ticket e a gente joga. No PlayStation, você escaneia nosso QR Code com o celular, sem senha. No PC e no Xbox, combinamos o acesso no ticket.",
        "você escolhe a camo, abre um ticket e a gente joga. No PlayStation e na Steam, você escaneia nosso QR Code com o celular, sem senha. Na Battle.net e no Xbox, combinamos o acesso no ticket."],
      ["Uma camo leva até 1 semana.", "Entrega rápida: Chiral e Ripple Tide já saíram em menos de 2 dias."],
    ], "anuncio pt") },
    { ...en, title: "Want the camo without the grind?", description: swap(en.description, [
      ["on your account, from our PlayStation. We're", "on your account, on PlayStation, PC and Xbox. We're"],
      ["choose your camo, open a ticket, and we play. On PlayStation, you scan our QR Code with your phone, no password. On PC and Xbox, we agree on access in your ticket.",
        "choose your camo, open a ticket, and we play. On PlayStation and Steam, you scan our QR Code with your phone, no password. On Battle.net and Xbox, we agree on access in your ticket."],
      ["A single camo takes up to 1 week.", "Fast delivery: we've finished Chiral and Ripple Tide in under 2 days each."],
    ], "anuncio en") },
  ];
}, "banner-horizon.png");

// ---------- aplica ----------
const channels = await rest.get(Routes.guildChannels(G));
const NAMED = { FAQ_BR: "🇧🇷・faq", FAQ_EN: "🇺🇸・faq", NEWS: "📢・announcements" };
const channelId = (key) => {
  if (!NAMED[key]) return key;
  const c = channels.find((x) => x.name === NAMED[key]);
  if (!c) throw new Error(`canal nao achado: ${NAMED[key]}`);
  return c.id;
};
const clean = ({ title, description, color, fields, footer }) => ({ title, description, color, fields, footer: footer && { text: footer.text } });

const chosen = edits.filter((e) => !ONLY || e.label.includes(ONLY));
if (!chosen.length) throw new Error(`nada com "${ONLY}" no nome`);
// Primeiro monta tudo, depois publica: se um trecho nao bater, nada vai pela metade.
const live = await Promise.all(chosen.map((e) => rest.get(Routes.channelMessage(channelId(e.channel), e.message))));
if (!DRY) writeFileSync(new URL(`../../asset-backups/textos-${Date.now()}.json`, import.meta.url), JSON.stringify(live, null, 1));
const ready = chosen.map((e, i) => {
  const embeds = (e.change ? e.change(live[i].embeds) : e.embeds).map(clean);
  if (e.image && e.embedImage === 0) embeds[0].image = { url: `attachment://${e.image}` };
  const body = { embeds, attachments: e.image ? [{ id: 0, filename: e.image }] : [], allowed_mentions: { parse: [] } };
  if (e.components) body.components = e.components;
  body.content = ""; // limpa o marcador usado ao criar os canais em ingles
  const files = e.image ? [{ name: e.image, data: readFileSync(new URL(e.image, ART)) }] : [];
  for (const x of embeds) if ((x.description?.length ?? 0) > 4096) throw new Error(`${e.label}: texto longo demais`);
  return { ...e, body, files };
});
const results = await Promise.allSettled(ready.map(async (e) => {
  if (!DRY) await rest.patch(Routes.channelMessage(channelId(e.channel), e.message), { body: e.body, files: e.files });
  console.log(DRY ? "[dry]" : "[ok] ", e.label);
}));
const DESCRIPTION = "Camos de MW4, Warzone e DMZ feitas na mão por ex-pros. Camos by ex-pro players. PlayStation, PC, Xbox.";
if (!DRY && !ONLY) await rest.patch(Routes.guild(G), { body: { description: DESCRIPTION } });
const failed = results.flatMap((r, i) => (r.status === "rejected" ? [`${ready[i].label}: ${r.reason.message}`] : []));
if (failed.length) { console.error("FALHOU:\n" + failed.join("\n")); process.exit(1); }
