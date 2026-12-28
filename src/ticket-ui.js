// Visual dos tickets. Muita gente nunca comprou pelo Discord: uma pergunta por vez, e a resposta e um toque.
import {
  ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder, StringSelectMenuBuilder,
} from "discord.js";
import { MODES, basesFor, fromZeroText, isArsenal, isPerWeapon, priceText } from "./prices.js";

const PURPLE = 0x7c3aed;
const TEXT = {
  br: {
    hello: (user) => `E aí, ${user}! Esse chat é só seu e da nossa equipe.`,
    ask: {
      camo: ["Qual camo você quer?", "Escolhe na lista e o preço aparece na hora."],
      package: ["Qual pacote você quer?", "Escolhe na lista e o preço aparece na hora."],
      support: ["Qual é a sua dúvida?", "Escreve aqui que a equipe te responde."],
    },
    footer: "Nunca mande sua senha aqui.",
    placeholder: "Toque para escolher",
    packages: ["As 3 do DMZ", "As 3 do Multiplayer", "As 3 do Warzone", "Arsenal todo (Divergence)"],
    unsure: "Não sei ainda",
    whichMode: "Tranquilo. O que você mais joga?",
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
      camo: ["Which camo do you want?", "Pick one from the list and you'll see the price right away."],
      package: ["Which bundle do you want?", "Pick one from the list and you'll see the price right away."],
      support: ["What's your question?", "Type it here and the team will answer you."],
    },
    footer: "Never send your password here.",
    placeholder: "Tap to pick",
    packages: ["All 3 DMZ camos", "All 3 Multiplayer camos", "All 3 Warzone camos", "Whole arsenal (Divergence)"],
    unsure: "Not sure yet",
    whichMode: "No worries. What do you play most?",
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

const CAMOS = [...Object.values(MODES).flat(), "Gold", "Platinum", "Harmonic Break", "Pyroclast"];

export const CLOSE_REASONS = { delivered: "Entregue", price: "Achou caro", ghost: "Sumiu", platform: "Plataforma", other: "Outro" };

const buttons = (...list) => new ActionRowBuilder().addComponents(list.map(([id, label, style = ButtonStyle.Secondary]) => new ButtonBuilder().setCustomId(id).setLabel(label).setStyle(style)));

export function ticketMessage({ type, userId, lang }) {
  const text = TEXT[lang];
  const [title, description] = text.ask[type];
  const embed = new EmbedBuilder().setColor(PURPLE).setTitle(title).setDescription(description).setFooter({ text: text.footer });
  const team = buttons(["ticketteam", "Equipe • Staff"]);
  const names = type === "camo" ? CAMOS : text.packages;
  const menu = new StringSelectMenuBuilder().setCustomId(`ticketpick:${lang}`).setPlaceholder(text.placeholder)
    .addOptions([...names, text.unsure].map((name) => {
      const price = priceText(name, lang);
      return { label: name, value: name, ...(price && { description: price }) };
    }));
  return {
    content: text.hello(`<@${userId}>`), embeds: [embed],
    components: type === "support" ? [team] : [new ActionRowBuilder().addComponents(menu), team],
  };
}

// Um botao so na tela do cliente; as acoes da equipe abrem aqui, visiveis so para quem clicou.
export const teamMenu = (messageId, channelId, claimed) => buttons(
  ...(claimed ? [] : [[`ticketclaim:${messageId}`, "Assumir", ButtonStyle.Primary]]), [`ticketclose:${channelId}`, "Fechar"],
);

export function pickReply({ lang, name, proofsUrl }) {
  const text = TEXT[lang];
  if (name === text.unsure) return { content: text.whichMode, components: [buttons(...Object.keys(MODES).map((m) => [`ticketmode:${lang}:${m}`, m]))] };
  const price = priceText(name, lang), title = `**${name}: ${price}**`;
  if (name === "Pyroclast") return { content: text.onRequest(name) };
  if (isPerWeapon(name)) return { content: `${title}\n${text.weapons}` };
  if (isArsenal(name)) return { content: `${title}\n${text.arsenal}` };
  const bases = new Intl.ListFormat(lang === "br" ? "pt-BR" : "en").format(basesFor(name).map((b) => text.article + b));
  if (!price) return { content: `**${name}**\n${text.noPrice}` };
  const row = buttons(...Object.entries(text.answers).map(([key, label]) => [`ticketbase:${lang}:${key}:${name}`, label, key === "yes" ? ButtonStyle.Primary : undefined]));
  if (proofsUrl) row.addComponents(new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel(text.proofs).setURL(proofsUrl));
  return { content: `${title}\n${text.needs(bases)}`, components: [row] };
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
