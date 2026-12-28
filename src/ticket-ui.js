// Visual dos tickets. Muita gente nunca comprou pelo Discord: uma pergunta por vez, e a resposta e um toque.
import { fileURLToPath } from "node:url";
import {
  ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder, StringSelectMenuBuilder,
} from "discord.js";
import { MODES, basesFor, bundleCamos, dmzDeal, fromZeroText, isArsenal, isPerWeapon, priceText } from "./prices.js";

const PURPLE = 0x7c3aed;
const slug = (name) => name.toLowerCase().replaceAll(" ", "-");
const photos = (names) => names.map((name) => ({ attachment: fileURLToPath(new URL(`./images/${slug(name)}.jpg`, import.meta.url)), name: `${slug(name)}.jpg` }));
export const PANEL_IMAGE = "attachment://todas.jpg";
// As que ja entregamos em menos de 2 dias (ESTADO.md da central). Helio nao entra: demora mais.
const FAST = ["Chiral", "Ripple Tide"];
const TEXT = {
  br: {
    hello: (user) => `E aí, ${user}! Esse chat é só seu e da nossa equipe.`,
    ask: {
      camo: ["Qual camo você quer?", "Toca em **Escolher camo** aqui embaixo e já vê o preço."],
      package: ["Qual pacote você quer?", "Toca em **Escolher pacote** aqui embaixo e já vê o preço."],
      support: ["Qual é a sua dúvida?", "Escreve aqui que a equipe te responde."],
    },
    footer: "Nunca mande sua senha aqui.",
    placeholder: { camo: "Escolher camo", package: "Escolher pacote" },
    packages: ["Pacote DMZ", "Pacote Multiplayer", "Pacote Warzone", "Divergence nas 33 armas"],
    fast: "já entregamos em menos de 2 dias",
    tryChiral: (price) => `Já viu a **Chiral**, do DMZ? Sai por ${price} e já entregamos em menos de 2 dias.`,
    seeChiral: "Ver a Chiral",
    tryBundle: ({ together, apart }) => `As três do DMZ juntas saem por **${together}**. Separadas, ${apart}.`,
    seeBundle: "Quero as três",

    unsure: "Não sei ainda",
    whichMode: "Ou me diz: o que você mais joga?",
    modeList: (list) => `${list}\n\nQual você curtiu mais?`,
    needs: (bases) => `Esse valor é pra quem já tem ${bases}. Você já tem?`,
    article: "a ",
    weapons: "Em quantas armas você quer?",
    arsenal: "São as 33 armas, e o que você já fez sai do preço. Manda um print da sua tela de camos?",
    onRequest: (name) => `**${name}**: o preço depende da arma e de onde você parou. Qual arma você quer?`,
    noPrice: "A equipe te passa o preço por aqui.",
    proofs: "Ver entregas",
    answers: { yes: "Já tenho", no: "Ainda não", unsure: "Não sei" },
    yes: (price) => `Boa! Então fica **${price}**. Manda um print da sua tela de camos pra gente confirmar.`,
    no: (total) => `Sem problema, a gente faz essa parte também. ${total ? `Do zero, tudo sai por **${total}**. Se você já fez um pedaço, fica menos.\n\n` : ""}Manda um print da sua tela de camos que a gente te passa o valor certo.`,
    unsureBase: "Tranquilo, a gente vê pra você. Manda um print da sua tela de camos.",
    access: {
      "🎮・PlayStation": "No PlayStation você não passa senha: a gente manda um QR Code e você escaneia com o celular.",
      "💻・PC": "Na Steam você não passa senha, é só escanear um QR Code. Na Battle.net a gente combina por aqui.",
      "🟢・Xbox": "No Xbox a gente combina o acesso por aqui.",
    },
    whichPlatform: "Você joga no PlayStation, PC ou Xbox?",
    nudge: (user) => `E aí, ${user}, ainda quer a camo? Se ficou alguma dúvida, me fala aqui.`,
  },
  en: {
    hello: (user) => `Hey ${user}! This chat is just you and our team.`,
    ask: {
      camo: ["Which camo do you want?", "Tap **Choose a camo** below to see the price."],
      package: ["Which bundle do you want?", "Tap **Choose a bundle** below to see the price."],
      support: ["What's your question?", "Type it here and the team will answer you."],
    },
    footer: "Never send your password here.",
    placeholder: { camo: "Choose a camo", package: "Choose a bundle" },
    packages: ["DMZ Bundle", "Multiplayer Bundle", "Warzone Bundle", "Divergence on all 33 weapons"],
    fast: "we've done it in under 2 days",
    tryChiral: (price) => `Seen **Chiral**, from DMZ? It's ${price}, and we've done it in under 2 days.`,
    seeChiral: "Show me Chiral",
    tryBundle: ({ together, apart }) => `All three DMZ camos together are **${together}**. Separately, ${apart}.`,
    seeBundle: "I want all three",

    unsure: "Not sure yet",
    whichMode: "Or tell us: what do you play most?",
    modeList: (list) => `${list}\n\nWhich one do you like best?`,
    needs: (bases) => `That's the price if you already have ${bases}. Do you?`,
    article: "",
    weapons: "How many weapons do you want it on?",
    arsenal: "That's all 33 weapons, and anything you've already done comes off the price. Can you send a screenshot of your camo screen?",
    onRequest: (name) => `**${name}**: the price depends on the weapon and how far you got. Which weapon do you want?`,
    noPrice: "The team will send you the price here.",
    proofs: "See deliveries",
    answers: { yes: "I have it", no: "Not yet", unsure: "Not sure" },
    yes: (price) => `Nice! Then it's **${price}**. Send a screenshot of your camo screen so we can confirm.`,
    no: (total) => `No problem, we do that part too. ${total ? `From zero, everything comes to **${total}**. If you've done some of it, you pay less.\n\n` : ""}Send a screenshot of your camo screen and we'll give you the exact price.`,
    unsureBase: "No worries, we'll check for you. Send a screenshot of your camo screen.",
    access: {
      "🎮・PlayStation": "On PlayStation you don't share a password: we send a QR Code and you scan it with your phone.",
      "💻・PC": "On Steam you don't share a password, you just scan a QR Code. On Battle.net we sort out access here.",
      "🟢・Xbox": "On Xbox we sort out access here.",
    },
    whichPlatform: "Do you play on PlayStation, PC or Xbox?",
    nudge: (user) => `Hey ${user}, still want the camo? If you have any questions, just ask here.`,
  },
};

// DMZ primeiro: e o que entregamos mais rapido e muita gente nem conhece.
const MODE_ORDER = ["DMZ", "Multiplayer", "Warzone"];
const CAMOS = [...MODE_ORDER.flatMap((m) => MODES[m]), "Gold", "Platinum", "Harmonic Break", "Pyroclast"];

export const CLOSE_REASONS = { delivered: "Entregue", price: "Achou caro", ghost: "Sumiu", platform: "Plataforma", other: "Outro" };

const buttons = (...list) => new ActionRowBuilder().addComponents(list.map(([id, label, style = ButtonStyle.Secondary]) => new ButtonBuilder().setCustomId(id).setLabel(label).setStyle(style)));

export function ticketMessage({ type, userId, lang, emojis = {} }) {
  const text = TEXT[lang];
  const [title, description] = text.ask[type];
  const embed = new EmbedBuilder().setColor(PURPLE).setTitle(title).setDescription(description).setFooter({ text: text.footer });
  const team = buttons(["ticketteam", "Equipe • Staff"]);
  const names = type === "camo" ? CAMOS : text.packages;
  const menu = new StringSelectMenuBuilder().setCustomId(`ticketpick:${lang}`).setPlaceholder(text.placeholder[type] ?? "-")
    .addOptions([...names, text.unsure].map((name) => {
      const mode = MODE_ORDER.find((m) => MODES[m].includes(name));
      const description = [mode, bundleCamos(name).join(", "), priceText(name, lang), FAST.includes(name) && text.fast].filter(Boolean).join(" · ");
      const emoji = emojis[slug(bundleCamos(name)[0] || (isArsenal(name) ? "Divergence" : name))];
      return { label: name, value: name, ...(description && { description }), ...(emoji && { emoji: { id: emoji } }) };
    }));
  if (type !== "support") embed.setImage(PANEL_IMAGE);
  return {
    content: text.hello(`<@${userId}>`), embeds: [embed], files: type === "support" ? [] : photos(["todas"]),
    components: type === "support" ? [team] : [new ActionRowBuilder().addComponents(menu), team],
  };
}

// Um botao so na tela do cliente; as acoes da equipe abrem aqui, visiveis so para quem clicou.
export const teamMenu = (messageId, channelId, claimed) => buttons(
  ...(claimed ? [] : [[`ticketclaim:${messageId}`, "Assumir", ButtonStyle.Primary]]), [`ticketclose:${channelId}`, "Fechar"],
);

const see = (lang, name, label) => buttons([`ticketsee:${lang}:${name}`, label]);

export function pickReply({ lang, name, proofsUrl }) {
  const text = TEXT[lang], chiral = text.tryChiral(priceText("Chiral", lang));
  if (name === text.unsure) {
    return {
      content: `${chiral}\n${text.whichMode}`, files: photos(["Chiral"]),
      components: [see(lang, "Chiral", text.seeChiral), buttons(...MODE_ORDER.map((m) => [`ticketmode:${lang}:${m}`, m]))],
    };
  }
  const camos = bundleCamos(name), price = priceText(name, lang), title = `**${name}: ${price}**`;
  const files = photos(camos.length ? camos : [isArsenal(name) ? "Divergence" : name]);
  if (name === "Pyroclast") return { content: text.onRequest(name), files };
  if (isPerWeapon(name)) return { content: `${title}\n${text.weapons}`, files };
  if (isArsenal(name)) return { content: `${title}\n${text.arsenal}`, files };
  if (!price) return { content: `**${name}**\n${text.noPrice}`, files };
  const bases = new Intl.ListFormat(lang === "br" ? "pt-BR" : "en").format(basesFor(name).map((b) => text.article + b));
  const row = buttons(...Object.entries(text.answers).map(([key, label]) => [`ticketbase:${lang}:${key}:${name}`, label, key === "yes" ? ButtonStyle.Primary : undefined]));
  if (proofsUrl) row.addComponents(new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel(text.proofs).setURL(proofsUrl));
  // Uma sugestao so: quem ja olha o DMZ ve o pacote, quem olha outro modo conhece a Chiral.
  const deal = MODES.DMZ.includes(name) && dmzDeal(lang);
  const extra = deal ? [text.tryBundle(deal), see(lang, text.packages[0], text.seeBundle)]
    : camos.length || MODES.DMZ.includes(name) ? null : [chiral, see(lang, "Chiral", text.seeChiral)];
  return {
    content: `${title}\n${text.needs(bases)}${extra ? `\n\n${extra[0]}` : ""}`, files,
    components: extra ? [row, extra[1]] : [row],
  };
}

export function modeReply({ lang, mode }) {
  return TEXT[lang].modeList(MODES[mode].map((name) => `**${name}**: ${priceText(name, lang)}`).join("\n"));
}

export function baseReply({ lang, answer, name, roleNames }) {
  const text = TEXT[lang];
  const first = { yes: () => text.yes(priceText(name, lang)), no: () => text.no(fromZeroText(name, lang)), unsure: () => text.unsureBase }[answer]();
  const platform = Object.keys(text.access).find((role) => roleNames.includes(role));
  return `${first}\n\n${platform ? text.access[platform] : text.whichPlatform}`;
}

export const nudgeText = (lang, userId) => TEXT[lang].nudge(`<@${userId}>`);

// Tira um botao ou menu da mensagem e mantem o resto.
export function componentsWithout(message, prefix) {
  return message.components
    .map((row) => ({ type: 1, components: row.components.filter((c) => !c.customId?.startsWith(prefix)).map((c) => c.toJSON()) }))
    .filter((row) => row.components.length);
}

export function closeMenu(channelId) {
  return new ActionRowBuilder().addComponents(
    new StringSelectMenuBuilder().setCustomId(`ticketconfirm:${channelId}`).setPlaceholder("Motivo do fechamento")
      .addOptions(Object.entries(CLOSE_REASONS).map(([value, label]) => ({ label, value }))),
  );
}

export function reviewInvite(url) {
  return {
    content: "Seu pedido na Horizon foi entregue. Se puder, conte como foi no canal de avaliações, com as suas palavras.\n\nYour Horizon order was delivered. If you can, tell us how it went in the reviews channel, in your own words.",
    components: [new ActionRowBuilder().addComponents(new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel("Avaliar • Leave a review").setURL(url))],
  };
}
