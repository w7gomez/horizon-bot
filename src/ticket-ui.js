// Visual e formulario dos tickets. Ingles primeiro, portugues em segundo.
import {
  ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder, ModalBuilder, TextInputBuilder, TextInputStyle,
} from "discord.js";

const PURPLE = 0x7c3aed;
const ORDER_FIELDS = [
  { id: "weapons", label: "Weapon(s) • Arma(s)", hint: "M4, Kastov 762... / full mastery", required: true },
  { id: "camo", label: "Camo you want • Camo desejada", hint: "Gold, Platinum, Chiral, Ripple Tide...", required: true },
  { id: "progress", label: "Current progress • Progresso atual", hint: "Ex: Gold on 12 weapons", required: true },
  { id: "notes", label: "Deadline / notes • Prazo / obs", hint: "Never send passwords • Nunca envie senha", required: false, long: true },
];
const SUPPORT_FIELDS = [{ id: "question", label: "How can we help? • Como ajudar?", hint: "Never send passwords • Nunca envie senha", required: true, long: true }];
const fieldsFor = (type) => (type === "support" ? SUPPORT_FIELDS : ORDER_FIELDS);
const TITLES = { camo: "Single camo order", package: "Bundle order", support: "Support" };

export function ticketModal(type) {
  const rows = fieldsFor(type).map((f) =>
    new ActionRowBuilder().addComponents(
      new TextInputBuilder()
        .setCustomId(f.id)
        .setLabel(f.label)
        .setPlaceholder(f.hint)
        .setRequired(f.required)
        .setMaxLength(f.long ? 500 : 100)
        .setStyle(f.long ? TextInputStyle.Paragraph : TextInputStyle.Short),
    ),
  );
  return new ModalBuilder().setCustomId(`ticketform:${type}`).setTitle(TITLES[type] || TITLES.camo).addComponents(...rows);
}

export function readAnswers(type, getValue) {
  return fieldsFor(type)
    .map((f) => ({ name: f.label, value: getValue(f.id).trim().slice(0, 1024) }))
    .filter((f) => f.value);
}

export function ticketMessage({ type, userId, channelId, answers, iconURL }) {
  const steps = type === "support"
    ? "We reply right here.\n*Respondemos por aqui.*"
    : "**1.** Quote • *Orçamento*\n**2.** Payment (PayPal / Stripe) • *Pagamento*\n**3.** QR Code login, no password • *Login sem senha*\n**4.** Manual progress • *Progresso manual*\n**5.** Delivery with screenshots • *Entrega com prints*";
  const embed = new EmbedBuilder()
    .setColor(PURPLE)
    .setTitle(`${TITLES[type] || TITLES.camo} • Ticket`)
    .setDescription(`Thanks, <@${userId}>! The team got your request.\n*Valeu! A equipe recebeu seu pedido.*`)
    .addFields(...answers, { name: "Next steps • Próximos passos", value: steps })
    .setFooter({ text: "Horizon • Private ticket • We never ask for your password" });
  if (iconURL) embed.setThumbnail(iconURL);
  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId("ticketclaim").setLabel("Claim (staff)").setEmoji("🙋").setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId(`ticketclose:${channelId}`).setLabel("Close • Fechar").setEmoji("🔒").setStyle(ButtonStyle.Secondary),
  );
  return { content: `<@${userId}>`, embeds: [embed], components: [row] };
}
