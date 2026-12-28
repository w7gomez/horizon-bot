// Visual dos tickets.
import {
  ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder, StringSelectMenuBuilder,
} from "discord.js";
import { basesFor, priceText } from "./prices.js";

const PURPLE = 0x7c3aed;
// O ticket abre com um clique; as perguntas ficam na conversa, no idioma do canal onde a pessoa clicou.
const OPENING = {
  br: {
    hello: (user) => `E aí, ${user}! Que bom ter você aqui. Sou o bot da Horizon e já chamei a equipe pra te atender.`,
    pick: "Escolha aqui",
    unsure: "Não sei ainda",
    packages: ["As três do DMZ", "Camos do Multiplayer", "Camos do Warzone", "Arsenal todo (Divergence)"],
    picked: (name, proofs, price, bases) => `Anotado: **${name}**${price && `, ${price}`}.${price && (bases ? ` Esse valor é pra quem já tem ${bases}. Se ainda falta, a equipe soma a parte que falta e te passa o total antes de fechar.` : " Se faltar alguma base pra essa camo, a equipe te avisa antes de fechar o valor.")}\n\nJá começou essa? Manda um print do progresso, porque o que já está feito abate no preço. Se está do zero, é só escrever "do zero".${proofs && `\n\nEnquanto a equipe chega, olha umas entregas nossas em ${proofs}.`}`,
    help: (proofs) => `Tranquilo, a gente te ajuda a escolher. O que você mais joga: Multiplayer, Warzone ou DMZ?${proofs && `\n\nSe quiser ver como ficam, tem entrega nossa em ${proofs}.`}`,
    nudge: (user) => `E aí, ${user}, ficou alguma dúvida? Pode perguntar aqui sobre preço, prazo ou como funciona o acesso à conta. Se não for a hora, sem problema, é só avisar que a gente fecha o ticket.`,
    camo: ["Ticket aberto", "Escreva aqui, do seu jeito:\n\n• Qual camo você quer e em quais armas\n• Onde joga: PlayStation, Xbox ou PC (Steam, Battle.net ou Game Pass)\n• O que já tem feito, pode ser um print\n\nNão sabe algum? Sem problema, a gente te ajuda. Respondemos aqui com o preço e o prazo."],
    form: {
      camo: ["Qual camo você quer?", "Escolhe na lista aqui embaixo ou escreve do seu jeito. Respondemos neste ticket com o valor e o prazo, sem compromisso.\n\nSe for de madrugada, a resposta pode vir de manhã."],
      package: ["Quais camos você quer?", "Escolhe na lista aqui embaixo ou escreve do seu jeito. Respondemos neste ticket com o valor e o prazo, sem compromisso.\n\nSe for de madrugada, a resposta pode vir de manhã."],
    },
    support: ["Ticket aberto", "Conte aqui o que você precisa. A equipe responde neste ticket."],
    footer: "Pagamento e acesso só dentro deste ticket. Não escreva sua senha aqui.",
  },
  en: {
    hello: (user) => `Hey ${user}, good to have you here. I'm the Horizon bot, and I just called the team to help you.`,
    pick: "Pick here",
    unsure: "Not sure yet",
    packages: ["All three DMZ camos", "Multiplayer camos", "Warzone camos", "Whole arsenal (Divergence)"],
    picked: (name, proofs, price, bases) => `Got it: **${name}**${price && `, ${price}`}.${price && (bases ? ` That price is for accounts that already have ${bases}. If yours doesn't, we add the missing part and give you the total before you pay.` : " If your account is missing something this camo needs, we'll tell you before locking the price.")}\n\nAlready started it? Send a screenshot of your progress, because what's done comes off the price. If you're starting fresh, just type "from zero".${proofs && `\n\nWhile the team gets here, you can see our deliveries in ${proofs}.`}`,
    help: (proofs) => `No problem, we'll help you pick. What do you play most: Multiplayer, Warzone or DMZ?${proofs && `\n\nIf you want to see how they look, our deliveries are in ${proofs}.`}`,
    nudge: (user) => `Hey ${user}, any questions? Ask here about price, delivery time or how account access works. If it's not the right time, no problem, just tell us and we'll close the ticket.`,
    camo: ["Ticket open", "Tell us here, in your own words:\n\n• Which camo you want, and on which weapons\n• Where you play: PlayStation, Xbox or PC (Steam, Battle.net or Game Pass)\n• What you already have done, a screenshot is fine\n\nNot sure about something? No problem, we'll help. We reply here with the price and delivery time."],
    form: {
      camo: ["Which camo do you want?", "Pick one from the list below or just type it. We reply in this ticket with the price and delivery time, no obligation.\n\nWe're in Brazil, so if it's late night there, the reply may come in the morning."],
      package: ["Which camos do you want?", "Pick from the list below or just type it. We reply in this ticket with the price and delivery time, no obligation.\n\nWe're in Brazil, so if it's late night there, the reply may come in the morning."],
    },
    support: ["Ticket open", "Tell us what you need. The team will reply in this ticket."],
    footer: "Pay and share access only inside this ticket. Don't type your password here.",
  },
};

const CAMOS = ["Mercurial Drift", "Polyatomic Reforged", "Orion Reforged", "Parallax", "Damascus Reforged", "Empyros", "Chiral", "Ripple Tide", "Helio", "Gold", "Platinum", "Harmonic Break", "Pyroclast"];

export const CLOSE_REASONS = { delivered: "Entregue", price: "Achou caro", ghost: "Sumiu", platform: "Plataforma", other: "Outro" };

export function ticketMessage({ type, userId, channelId, lang, auto }) {
  const text = OPENING[lang];
  const [title, description] = auto ? text.form[type] : type === "support" ? text.support : text.camo;
  const embed = new EmbedBuilder().setColor(PURPLE).setTitle(title).setDescription(description).setFooter({ text: text.footer });
  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId("ticketclaim").setLabel("Assumir (equipe)").setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId(`ticketclose:${channelId}`).setLabel("Fechar (equipe)").setStyle(ButtonStyle.Secondary),
  );
  const names = type === "camo" ? CAMOS : text.packages;
  const menu = new StringSelectMenuBuilder().setCustomId(`ticketpick:${lang}`).setPlaceholder(text.pick)
    .addOptions([...names, text.unsure].map((name) => ({ label: name, value: name })));
  return {
    content: text.hello(`<@${userId}>`), embeds: [embed],
    components: type === "support" ? [row] : [new ActionRowBuilder().addComponents(menu), row],
  };
}

export function pickReply({ lang, name, proofs }) {
  const text = OPENING[lang];
  const bases = new Intl.ListFormat(lang === "br" ? "pt-BR" : "en").format(basesFor(name));
  return name === text.unsure ? text.help(proofs) : text.picked(name, proofs, priceText(name, lang), bases);
}

export const nudgeText = (lang, userId) => OPENING[lang].nudge(`<@${userId}>`);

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
