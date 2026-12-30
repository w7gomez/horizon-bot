// Visual dos tickets. Muita gente nunca comprou pelo Discord: o pedido sai em 3 passos, so tocando.
// Em cada passo a foto vem primeiro e a pergunta fica colada nos botoes que respondem a ela.
import { fileURLToPath } from "node:url";
import {
  ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder, StringSelectMenuBuilder,
} from "discord.js";
import { MODES, PRICES, basesFor, bundleCamos, fromDivergenceText, fromZeroText, fullPriceText, isArsenal, isPerWeapon, priceText, saleOn, weaponsText } from "./prices.js";

const PURPLE = 0x7c3aed;
// As que ja entregamos em menos de 2 dias (ESTADO.md da central). Helio nao entra: demora mais.
const FAST = ["Chiral", "Ripple Tide"];
// Entregas reais em #proofs, com o nome do cliente borrado.
// shortcut: link posto na mao, acrescentar quando sair a primeira entrega de outra camo.
const PROOFS = { Chiral: "1584997833524777060", "Ripple Tide": "1584997842840322071", Helio: "1585351095734247436" };
const proofUrl = (name) => PROOFS[name] && `https://discord.com/channels/1170774977738448930/1583516790833545297/${PROOFS[name]}`;
// DMZ primeiro: e o que entregamos mais rapido e muita gente nem conhece.
const MODE_ORDER = ["DMZ", "Multiplayer", "Warzone"];
const BASES = ["Gold", "Platinum", "Harmonic Break", "Pyroclast"];
const CAMOS = [...MODE_ORDER.flatMap((m) => MODES[m]), ...BASES];
// Grupos da primeira pergunta: 3 ou 4 camos por vez, em vez de 14 de uma vez. "all" abre a lista inteira.
const groupCamos = (group) => MODES[group] || BASES;
const WEAPON_COUNTS = ["1", "3", "5", "10"];

const TEXT = {
  br: {
    hello: (user) => `E aí, ${user}! Esse chat é só seu e da nossa equipe.`,
    ask: {
      camo: ["1 de 3 · O que você joga?", "Toca no modo e vê as camos, com o preço."],
      all: ["1 de 3 · Qual camo você quer?", "Toca em **Escolher camo** aqui embaixo."],
      package: ["1 de 3 · Qual pacote você quer?", "Toca em **Escolher pacote** aqui embaixo."],
      support: ["Qual é a sua dúvida?", "Escreve aqui que a equipe te responde."],
    },
    footer: "Nunca mande sua senha aqui.",
    menu: { camo: "Escolher camo", package: "Escolher pacote" },
    overview: { camo: "todas", package: "pacotes" },
    packages: [...MODE_ORDER.map((m) => `Pacote de Maestria ${m}`), "Divergence nas 33 armas"],
    fast: "já entregamos em menos de 2 dias",
    groups: { base: "Gold e outras", all: "Ver todas" },
    unsure: "Não sei ainda",
    whichMode: ["Sem problema. O que você mais joga?", "Toca no modo e a gente te mostra as opções."],
    whichOne: ["Qual dessas você quer?", "Toca no nome dela."],
    fastOnes: "Chiral e Ripple Tide: já entregamos em menos de 2 dias.",
    step2: (name, price) => `2 de 3 · ${name}${price ? `, ${price}` : ""}`,
    proof: (url) => `Já entregamos essa camo: [ver a entrega](${url}).\n\n`,
    base: (list) => `Pra isso, sua conta precisa ter **${list}**.\n\n**Você já tem?**`,
    baseButtons: (many) => (many ? { yes: "Sim, tenho todas", div: "Só a Divergence", no: "Nenhuma", unsure: "Não sei" } : { yes: "Sim, já tenho", no: "Não tenho", unsure: "Não sei" }),
    article: "a ",
    weapons: "**Em quantas armas você quer?**",
    weaponButton: (n) => (n === "1" ? "1 arma" : `${n} armas`), more: "Outra quantidade",
    needs: {
      Platinum: "Pra quem já tem Gold na classe toda. Se falta, a equipe soma.",
      "Harmonic Break": "Pra quem já tem Platinum nas 33 armas. Se falta, a equipe soma.",
    },
    arsenal: "O que você já fez sai do preço.\n\n**Você já fez uma parte das armas?**",
    arsenalButtons: { no: "Não, vou do zero", unsure: "Sim, já fiz uma parte" },
    onRequest: "O preço depende da arma e de onde você parou.\n\n**Quer que a equipe veja o valor pra você?**",
    onRequestButton: "Sim, quero o valor",
    step3: "3 de 3 · Confere seu pedido",
    range: (min, max) => `de ${min} a ${max}`, upTo: (price) => `até ${price}`, byTeam: "a equipe te passa aqui",
    value: "Valor", platform: "Plataforma",
    includes: (list) => `Já inclui fazer ${list}.`, left: "Já começou? Paga só o que falta.", leftByTeam: "Já começou? A equipe te passa o valor certo.",
    started: (name) => `Já começou a ${name}? Paga só o que falta.`,
    teamChecks: "A equipe olha o que falta na sua conta e te passa o valor certo.",
    confirm: "**Está certo? Toca em Fazer pedido.** Você só paga depois de combinar com a equipe.",
    late: "Se passar do prazo combinado, você escolhe: esperar ou receber a parte que falta.",
    priceChanged: "O preço mudou desde que você abriu. Confere o valor novo.",
    order: "Fazer pedido", again: "Escolher outra", bundle: (price) => `Ver as 3 do DMZ por ${price}`,
    done: "Pedido feito!",
    next: "Agora só falta uma coisa: **manda aqui um print da sua tela de camos**. A equipe confere e combina o pagamento com você.",
    access: {
      "🎮・PlayStation": "No PlayStation você não passa senha: a gente manda um QR Code e você escaneia com o celular.",
      "💻・PC": "Na Steam você não passa senha, é só escanear um QR Code. Na Battle.net a gente combina por aqui.",
      "🟢・Xbox": "No Xbox a gente combina o acesso por aqui.",
    },
    whichPlatform: "E me fala: você joga no PlayStation, PC ou Xbox?",
    sale: "Tudo com **15% de desconto** até 5 de janeiro.", saleIncluded: "Já com 15% de desconto.",
    before: (price) => ` (antes ${price})`,
    nudge: (user, wanted) => `E aí, ${user}, ainda quer ${wanted === "package" ? "o pacote" : "a camo"}?`,
    nudgeSale: (name, before, price) => `Até 5 de janeiro tá tudo com 15% de desconto na Horizon. ${name} sai de ${before} por ${price}, pra conta que já tem a Divergence. É só escolher aqui em cima.`,
    nudgeHelp: "Se ficou alguma dúvida, me fala aqui.",
  },
  en: {
    hello: (user) => `Hey ${user}! This chat is just you and our team.`,
    ask: {
      camo: ["1 of 3 · What do you play?", "Tap a mode to see its camos and prices."],
      all: ["1 of 3 · Which camo do you want?", "Tap **Choose a camo** below."],
      package: ["1 of 3 · Which bundle do you want?", "Tap **Choose a bundle** below."],
      support: ["What's your question?", "Type it here and the team will answer you."],
    },
    footer: "Never send your password here.",
    menu: { camo: "Choose a camo", package: "Choose a bundle" },
    overview: { camo: "todas", package: "bundles" },
    packages: [...MODE_ORDER.map((m) => `${m} Mastery Bundle`), "Divergence on all 33 weapons"],
    fast: "we've done it in under 2 days",
    groups: { base: "Gold and others", all: "See all" },
    unsure: "Not sure yet",
    whichMode: ["No worries. What do you play most?", "Tap a mode and we'll show you the options."],
    whichOne: ["Which one do you want?", "Tap its name."],
    fastOnes: "Chiral and Ripple Tide: we've done them in under 2 days.",
    step2: (name, price) => `2 of 3 · ${name}${price ? `, ${price}` : ""}`,
    proof: (url) => `We've delivered this one: [see the proof](${url}).\n\n`,
    base: (list) => `For this one, your account needs **${list}**.\n\n**Do you have that already?**`,
    baseButtons: (many) => (many ? { yes: "Yes, all of them", div: "Only Divergence", no: "None of them", unsure: "Not sure" } : { yes: "Yes, I have it", no: "No, I don't", unsure: "Not sure" }),
    article: "",
    weapons: "**How many weapons do you want it on?**",
    weaponButton: (n) => (n === "1" ? "1 weapon" : `${n} weapons`), more: "Another number",
    needs: {
      Platinum: "For accounts with Gold on the whole class. If not, we add what's missing.",
      "Harmonic Break": "For accounts with Platinum on all 33 weapons. If not, we add what's missing.",
    },
    arsenal: "Anything you've already done comes off the price.\n\n**Have you done some of the weapons?**",
    arsenalButtons: { no: "No, from zero", unsure: "Yes, some of them" },
    onRequest: "The price depends on the weapon and how far you got.\n\n**Want the team to check the price for you?**",
    onRequestButton: "Yes, get me a price",
    step3: "3 of 3 · Check your order",
    range: (min, max) => `${min} to ${max}`, upTo: (price) => `up to ${price}`, byTeam: "the team will tell you here",
    value: "Price", platform: "Platform",
    includes: (list) => `This includes doing ${list}.`, left: "Already started? You only pay for what's left.", leftByTeam: "Already started? The team will give you the exact price.",
    started: (name) => `Already started ${name}? You only pay for what's left.`,
    teamChecks: "The team will check what's missing on your account and give you the exact price.",
    confirm: "**All good? Tap Place order.** You only pay after talking to the team.",
    late: "If we go past the agreed date, you choose: wait, or get back the part that's left.",
    priceChanged: "The price changed since you opened this. Check the new one.",
    order: "Place order", again: "Pick another one", bundle: (price) => `See all 3 DMZ camos for ${price}`,
    done: "Order placed!",
    next: "Just one thing left: **send a screenshot of your camo screen here**. The team will check it and sort out payment with you.",
    access: {
      "🎮・PlayStation": "On PlayStation you don't share a password: we send a QR Code and you scan it with your phone.",
      "💻・PC": "On Steam you don't share a password, you just scan a QR Code. On Battle.net we sort out access here.",
      "🟢・Xbox": "On Xbox we sort out access here.",
    },
    whichPlatform: "And tell us: do you play on PlayStation, PC or Xbox?",
    sale: "Everything is **15% off** until January 5.", saleIncluded: "15% off included.",
    before: (price) => ` (was ${price})`,
    nudge: (user, wanted) => `Hey ${user}, still want the ${wanted === "package" ? "bundle" : "camo"}?`,
    nudgeSale: (name, before, price) => `Everything at Horizon is 15% off until January 5. ${name} goes from ${before} to ${price}, for accounts that already have Divergence. Just pick yours above.`,
    nudgeHelp: "If you have any questions, just ask here.",
  },
};

export const CLOSE_REASONS = { delivered: "Entregue", price: "Achou caro", ghost: "Sumiu", platform: "Plataforma", other: "Outro" };
// Botoes e menus do pedido. Enquanto um deles esta na tela, o cliente ainda nao terminou.
export const STEPS = ["ticketpick:", "ticketsee:", "ticketmode:", "ticketbase:", "ticketorder:", "ticketagain:"];

const slug = (name) => name.toLowerCase().replaceAll(" ", "-");
const photo = (name) => ({ attachment: fileURLToPath(new URL(`./images/${slug(name)}.jpg`, import.meta.url)), name: `${slug(name)}.jpg` });
const buttons = (...list) => new ActionRowBuilder().addComponents(list.map(([id, label, style = ButtonStyle.Secondary]) => new ButtonBuilder().setCustomId(id).setLabel(label).setStyle(style)));
const box = (title, description) => new EmbedBuilder().setColor(PURPLE).setTitle(title).setDescription(description);
// Foto em cima, pergunta embaixo, botoes logo depois.
const withPhoto = (name, question, ...components) => ({
  embeds: [new EmbedBuilder().setColor(PURPLE).setImage(`attachment://${slug(name)}.jpg`), question], files: [photo(name)], components,
});
// "R$ 381 (antes R$ 449)" na promocao; so o preco fora dela.
const dealText = (name, lang) => { const full = fullPriceText(name, lang); return priceText(name, lang) + (full && TEXT[lang].before(full)); };
const joined = (lang, names) => new Intl.ListFormat(lang === "br" ? "pt-BR" : "en").format(names.map((n) => TEXT[lang].article + n));

function menuRow({ type, lang, emojis }) {
  const text = TEXT[lang];
  return new ActionRowBuilder().addComponents(new StringSelectMenuBuilder().setCustomId(`ticketpick:${lang}`).setPlaceholder(text.menu[type])
    .addOptions([...(type === "camo" ? CAMOS : text.packages), text.unsure].map((name) => {
      const mode = MODE_ORDER.find((m) => MODES[m].includes(name));
      const description = [mode, bundleCamos(name).join(", "), dealText(name, lang), FAST.includes(name) && text.fast].filter(Boolean).join(" · ");
      const emoji = emojis[slug(bundleCamos(name)[0] || (isArsenal(name) ? "Divergence" : name))];
      return { label: name, value: name, ...(description && { description }), ...(emoji && { emoji: { id: emoji } }) };
    })));
}

const firstStep = (lang, key, photoName, row) => {
  const text = TEXT[lang], [title, how] = text.ask[key];
  return withPhoto(photoName, box(title, [saleOn() && text.sale, how].filter(Boolean).join("\n")).setFooter({ text: text.footer }), row);
};

// Passo 1: camo solta comeca pelo modo de jogo; pacote sao poucos e vai direto na lista.
export function chooseMessage({ type, lang, emojis = {} }) {
  const text = TEXT[lang];
  if (type === "package") return firstStep(lang, type, text.overview.package, menuRow({ type, lang, emojis }));
  const groups = [...MODE_ORDER.map((m) => [m, m, ButtonStyle.Primary]), ["base", text.groups.base, ButtonStyle.Primary], ["all", text.groups.all]];
  return firstStep(lang, "camo", text.overview.camo, buttons(...groups.map(([key, label, style]) => [`ticketmode:${lang}:${key}:camo`, label, style])));
}

export function ticketMessage({ type, userId, lang, emojis }) {
  const text = TEXT[lang], content = text.hello(`<@${userId}>`), team = buttons(["ticketteam", "Equipe • Staff"]);
  if (type === "support") return { content, embeds: [box(...text.ask.support).setFooter({ text: text.footer })], components: [team] };
  const choose = chooseMessage({ type, lang, emojis });
  return { content, ...choose, components: [...choose.components, team] };
}

// Um botao so na tela do cliente; as acoes da equipe abrem aqui, visiveis so para quem clicou.
export const teamMenu = (messageId, channelId, claimed) => buttons(
  ...(claimed ? [] : [[`ticketclaim:${messageId}`, "Assumir", ButtonStyle.Primary]]), [`ticketclose:${channelId}`, "Fechar"],
);

// Passo 2: a unica pergunta que muda o preco daquela escolha.
export function pickReply({ lang, name, type }) {
  const text = TEXT[lang];
  if (name === text.unsure) {
    return { embeds: [box(...text.whichMode)], components: [buttons(...MODE_ORDER.map((m) => [`ticketmode:${lang}:${m}:${type}`, m, ButtonStyle.Primary]))] };
  }
  const answer = (key, label) => [`ticketbase:${lang}:${key}:${name}`, label, ButtonStyle.Primary];
  const ask = (question, ...row) => withPhoto(isArsenal(name) ? "Divergence" : name, box(text.step2(name, dealText(name, lang)), (proofUrl(name) ? text.proof(proofUrl(name)) : "") + question), buttons(...row));
  if (name === "Pyroclast") return ask(text.onRequest, answer("team", text.onRequestButton));
  if (isPerWeapon(name)) return ask(text.weapons, ...WEAPON_COUNTS.map((n) => answer(n, text.weaponButton(n))), answer("team", text.more));
  const options = isArsenal(name) ? text.arsenalButtons : text.baseButtons(basesFor(name).length > 1);
  return ask(isArsenal(name) ? text.arsenal : text.base(joined(lang, basesFor(name))), ...Object.entries(options).map(([key, label]) => answer(key, label)));
}

// Escolheu o modo: ve so as camos dele e toca numa.
export function modeReply({ lang, mode, type, emojis = {} }) {
  const text = TEXT[lang];
  if (type === "package") return pickReply({ lang, name: text.packages[MODE_ORDER.indexOf(mode)], type });
  if (mode === "all") return firstStep(lang, "all", text.overview.camo, menuRow({ type, lang, emojis }));
  const [title, how] = text.whichOne, names = groupCamos(mode);
  return {
    embeds: [box(title, [mode === "DMZ" && text.fastOnes, how].filter(Boolean).join("\n"))], files: names.map(photo),
    components: [buttons(...names.map((name) => [`ticketsee:${lang}:${name}`, [name, priceText(name, lang)].filter(Boolean).join(", "), ButtonStyle.Primary]))],
  };
}

// Valor e explicacao de uma resposta do passo 2.
function quote({ lang, name, answer }) {
  const text = TEXT[lang], price = priceText(name, lang);
  if (isPerWeapon(name)) {
    const known = Number(answer), note = text.needs[name] || (!known && text.teamChecks);
    return [known ? `${text.weaponButton(answer)}, ${weaponsText(name, known, lang)}` : price, note];
  }
  if (answer === "team" || !price) return [text.byTeam];
  if (isArsenal(name)) return answer === "no" ? [price] : [text.upTo(price), text.teamChecks];
  if (answer === "yes") return [price];
  if (answer === "unsure") return [text.range(price, fromZeroText(name, lang)), text.teamChecks];
  const camos = bundleCamos(name);
  const bases = camos.length ? ["Divergence"] : basesFor(name);
  const included = answer === "div" ? bases.slice(1) : bases;
  const total = (answer === "div" ? fromDivergenceText : fromZeroText)(name, lang);
  // As tres do DMZ saem por preco de pacote: quem comecou pouco nao paga menos, entao a frase nao promete.
  const trio = name === "Helio" || camos.includes("Helio");
  return total ? [total, `${text.includes(joined(lang, included))} ${trio ? text.leftByTeam : text.left}`] : [text.byTeam];
}

// Passo 3: resumo com um botao verde.
export function baseReply({ lang, answer, name, priceChanged }) {
  const text = TEXT[lang], [value, note] = quote({ lang, name, answer });
  const bundle = text.packages[0], bundlePrice = name === "Chiral" && { yes: priceText, no: fromZeroText }[answer]?.(bundle, lang);
  return {
    embeds: [box(text.step3, [priceChanged && text.priceChanged, `**${name}**\n${text.value}: **${value}**${saleOn() && priceText(name, lang) ? `\n${text.saleIncluded}` : ""}`, note, answer === "yes" && name in PRICES && text.started(name), text.late, text.confirm].filter(Boolean).join("\n\n"))],
    components: [buttons(
      [`ticketorder:${lang}:${answer}:${name}`, text.order, ButtonStyle.Success], [`ticketagain:${lang}`, text.again],
      ...(bundlePrice ? [[`ticketsee:${lang}:${bundle}`, text.bundle(bundlePrice)]] : []),
    )],
  };
}

// O passo 3 pode ter ficado aberto de um dia para o outro: a promocao acaba e o valor que a pessoa leu nao vale mais.
export const sawCurrentPrice = ({ lang, answer, name }, description = "") => description.includes(`${TEXT[lang].value}: **${quote({ lang, name, answer })[0]}**`);

// Pedido feito: chama a equipe e pede so o print. Sem "fields" no embed: e assim que o bot sabe que alguem assumiu.
export function orderReply({ lang, answer, name, roleNames, teamIds }) {
  const text = TEXT[lang], [value] = quote({ lang, name, answer });
  const platform = Object.keys(text.access).find((role) => roleNames.includes(role));
  return {
    content: teamIds.map((id) => `<@&${id}>`).join(" "), allowedMentions: { roles: teamIds },
    embeds: [box(text.done, `**${name}**\n${text.value}: **${value}**${platform ? `\n${text.platform}: **${platform.split("・")[1]}**` : ""}${saleOn() && priceText(name, lang) ? `\n${text.saleIncluded}` : ""}\n\n${text.next}\n\n${platform ? text.access[platform] : text.whichPlatform}`)],
  };
}

export function nudgeText({ lang, userId, type }) {
  const text = TEXT[lang], name = type === "package" ? text.packages[0] : "Chiral";
  const deal = saleOn() ? text.nudgeSale((lang === "br" ? (type === "package" ? "O " : "A ") : "") + name, fullPriceText(name, lang), priceText(name, lang)) : text.nudgeHelp;
  return `${text.nudge(`<@${userId}>`, type)} ${deal}`;
}

// Tira botoes ou menus da mensagem e mantem o resto.
export function componentsWithout(message, ...prefixes) {
  return message.components
    .map((row) => ({ type: 1, components: row.components.filter((c) => !prefixes.some((p) => c.customId?.startsWith(p))).map((c) => c.toJSON()) }))
    .filter((row) => row.components.length);
}

export function closeMenu(channelId) {
  return new ActionRowBuilder().addComponents(
    new StringSelectMenuBuilder().setCustomId(`ticketconfirm:${channelId}`).setPlaceholder("Motivo do fechamento")
      .addOptions(Object.entries(CLOSE_REASONS).map(([value, label]) => ({ label, value }))),
  );
}
