// Visual dos tickets.
import {
  ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder, StringSelectMenuBuilder,
} from "discord.js";

const PURPLE = 0x7c3aed;
// O ticket abre com um clique; as perguntas ficam na conversa, no idioma do canal onde a pessoa clicou.
const OPENING = {
  br: {
    camo: ["Ticket aberto", "Escreva aqui, do seu jeito:\n\n• Qual camo você quer e em quais armas\n• Onde joga: PlayStation, Xbox ou PC (Steam, Battle.net ou Game Pass)\n• O que já tem feito, pode ser um print\n\nNão sabe algum? Sem problema, a gente te ajuda. Respondemos aqui com o preço e o prazo."],
    form: {
      camo: ["Qual camo você quer?", "Vi no formulário que você quer uma camo. Escreve o nome dela aqui, pode ser só isso.\n\nNão sabe qual? Escreve \"não sei\" que a gente te ajuda a escolher. Respondemos com o valor e o prazo, sem compromisso."],
      package: ["Quais camos você quer?", "Vi no formulário que você quer um pacote. Escreve quais camos aqui, ou só o modo: Multiplayer, Warzone ou DMZ.\n\nNão sabe quais? Escreve \"não sei\" que a gente te ajuda a escolher. Respondemos com o valor e o prazo, sem compromisso."],
    },
    support: ["Ticket aberto", "Conte aqui o que você precisa. A equipe responde neste ticket."],
    footer: "Pagamento e acesso só dentro deste ticket. Não escreva sua senha aqui.",
  },
  en: {
    camo: ["Ticket open", "Tell us here, in your own words:\n\n• Which camo you want, and on which weapons\n• Where you play: PlayStation, Xbox or PC (Steam, Battle.net or Game Pass)\n• What you already have done, a screenshot is fine\n\nNot sure about something? No problem, we'll help. We reply here with the price and delivery time."],
    form: {
      camo: ["Which camo do you want?", "You told us you want a camo. Just type its name here.\n\nNot sure which one? Type \"not sure\" and we'll help you pick. We reply with the price and delivery time, no obligation."],
      package: ["Which camos do you want?", "You told us you want a bundle. Type which camos here, or just the mode: Multiplayer, Warzone or DMZ.\n\nNot sure which ones? Type \"not sure\" and we'll help you pick. We reply with the price and delivery time, no obligation."],
    },
    support: ["Ticket open", "Tell us what you need. The team will reply in this ticket."],
    footer: "Pay and share access only inside this ticket. Don't type your password here.",
  },
};

export const CLOSE_REASONS = { delivered: "Entregue", price: "Achou caro", ghost: "Sumiu", platform: "Plataforma", other: "Outro" };

export function ticketMessage({ type, userId, channelId, lang, auto }) {
  const text = OPENING[lang];
  const [title, description] = auto ? text.form[type] : type === "support" ? text.support : text.camo;
  const embed = new EmbedBuilder().setColor(PURPLE).setTitle(title).setDescription(description).setFooter({ text: text.footer });
  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId("ticketclaim").setLabel("Assumir (equipe)").setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId(`ticketclose:${channelId}`).setLabel("Fechar (equipe)").setStyle(ButtonStyle.Secondary),
  );
  return { content: `<@${userId}>`, embeds: [embed], components: [row] };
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
