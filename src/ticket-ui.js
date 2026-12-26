// Visual e formulario dos tickets. Portugues primeiro, ingles em segundo.
import {
  ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder, LabelBuilder, ModalBuilder,
  StringSelectMenuBuilder, TextInputBuilder, TextInputStyle,
} from "discord.js";

const PURPLE = 0x7c3aed;
const PLATFORM = { id: "platform", label: "Plataforma • Platform", options: ["PlayStation", "PC (Steam)", "PC (Battle.net)", "PC (Xbox / Game Pass)", "Xbox"], required: true };
const ORDER_FIELDS = [
  PLATFORM,
  { id: "weapons", label: "Arma(s) • Weapon(s)", hint: "M4, Kastov 762, full mastery", required: true },
  { id: "camo", label: "Camo desejada • Camo you want", hint: "Gold, Chiral, Ripple Tide", required: true },
  { id: "progress", label: "Progresso atual • Current progress", hint: "Gold em 12 armas • Gold on 12 weapons", required: true },
  { id: "notes", label: "Prazo ou obs • Deadline or notes", hint: "Não envie senha aqui • Don't send passwords here", required: false, long: true },
];
const SUPPORT_FIELDS = [{ id: "question", label: "Como podemos ajudar? • How can we help?", hint: "Não envie senha aqui • Don't send passwords here", required: true, long: true }];
const fieldsFor = (type) => (type === "support" ? SUPPORT_FIELDS : ORDER_FIELDS);
const TITLES = { camo: "Uma camo • Single camo", package: "Pacote • Bundle", support: "Suporte • Support" };
const titleFor = (type) => TITLES[type] || TITLES.camo;

const ACCESS = {
  PlayStation: ["Login por QR Code: escaneie com o celular, sem senha", "QR Code login: scan it with your phone, no password"],
  "PC (Steam)": ["Login por QR Code: escaneie com o app da Steam, sem senha", "QR Code login: scan it with the Steam app, no password"],
  other: ["Acesso: combinamos aqui no ticket", "Access: we agree on it here in the ticket"],
};

export const CLOSE_REASONS = { delivered: "Entregue", price: "Achou caro", ghost: "Sumiu", platform: "Plataforma", other: "Outro" };

function input(f) {
  if (f.options) {
    return new LabelBuilder().setLabel(f.label).setStringSelectMenuComponent(
      new StringSelectMenuBuilder().setCustomId(f.id).setRequired(f.required).addOptions(f.options.map((o) => ({ label: o, value: o }))),
    );
  }
  return new LabelBuilder().setLabel(f.label).setTextInputComponent(
    new TextInputBuilder()
      .setCustomId(f.id)
      .setPlaceholder(f.hint)
      .setRequired(f.required)
      .setMaxLength(f.long ? 500 : 100)
      .setStyle(f.long ? TextInputStyle.Paragraph : TextInputStyle.Short),
  );
}

export function ticketModal(type) {
  return new ModalBuilder().setCustomId(`ticketform:${type}`).setTitle(titleFor(type)).addLabelComponents(...fieldsFor(type).map(input));
}

export function readAnswers(type, fields) {
  return fieldsFor(type)
    .map((f) => ({ name: f.label, value: (f.options ? fields.getStringSelectValues(f.id)[0] : fields.getTextInputValue(f.id)).trim() }))
    .filter((f) => f.value);
}

export function ticketMessage({ type, userId, channelId, answers }) {
  const support = type === "support";
  const platform = answers.find((a) => a.name === PLATFORM.label)?.value;
  const [pt, en] = ACCESS[platform] || ACCESS.other;
  const steps = support ? [] : [
    { name: "Próximos passos", value: `1. Orçamento\n2. Pagamento: PIX, PayPal ou cartão\n3. ${pt}\n4. A gente joga, na mão\n5. Entrega com prints ou vídeo` },
    { name: "Next steps", value: `1. Quote\n2. Payment: PayPal or card\n3. ${en}\n4. We play, by hand\n5. Delivery with screenshots or video` },
  ];
  const embed = new EmbedBuilder()
    .setColor(PURPLE)
    .setTitle(titleFor(type))
    .setDescription(support
      ? "A equipe recebeu sua mensagem e responde por aqui.\nThe team got your message and will reply here."
      : "A equipe recebeu seu pedido e responde aqui com o orçamento.\nThe team got your request and will reply here with your quote.")
    .addFields(...answers, ...steps)
    .setFooter({ text: "Pagamento e acesso só dentro deste ticket • Pay and share access only here" });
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
