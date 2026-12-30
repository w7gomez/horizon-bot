// Opiniao do cliente sem expor quem comprou: ele escreve no privado, a equipe confere e o bot publica sem nome.
// Outras lojas chamam os clientes que aparecem em avaliacao publica.
import {
  ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder, Events, MessageFlags, ModalBuilder, TextInputBuilder, TextInputStyle,
} from "discord.js";

const PURPLE = 0x7c3aed;
const button = (id, label, style) => new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId(id).setLabel(label).setStyle(style));

export const feedbackInvite = () => ({
  content: "Seu pedido na Horizon foi entregue. Conta pra gente como foi? Só a equipe vê quem escreveu.\n\nYour Horizon order was delivered. Tell us how it went? Only our team sees who wrote it.",
  components: [button("feedbackwrite", "Contar como foi • Tell us", ButtonStyle.Primary)],
});

export const feedbackForm = () => new ModalBuilder().setCustomId("feedbacksend").setTitle("Como foi? • How was it?").addComponents(
  new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId("text").setStyle(TextInputStyle.Paragraph)
    .setLabel("Pode ser publicado, sem o seu nome").setPlaceholder("May be posted without your name. Please don't include usernames.").setMinLength(3).setMaxLength(1000)),
);

export const feedbackForTeam = (text, userId) => ({
  content: `Opinião de <@${userId}>. Antes de publicar, confira se o texto não tem nome nem nick. Publique também as que não são perfeitas.`,
  embeds: [new EmbedBuilder().setColor(PURPLE).setDescription(text)],
  components: [button("feedbackpost", "Publicar sem o nome", ButtonStyle.Success)],
  allowedMentions: { parse: [] },
});

export const feedbackPublic = (text) => ({
  embeds: [new EmbedBuilder().setColor(PURPLE).setTitle("Cliente da Horizon • Horizon customer").setDescription(text)
    .setFooter({ text: "Palavras do cliente. O nome fica escondido pra proteger quem compra. • Customer's own words, name hidden for privacy." })],
});

export function startFeedback(client, { guildId, logsChannel, reviewsChannel, isStaff }) {
  client.on(Events.InteractionCreate, async (interaction) => {
    const { customId } = interaction;
    if (!["feedbackwrite", "feedbacksend", "feedbackpost"].includes(customId)) return;
    try {
      if (customId === "feedbackwrite") return void await interaction.showModal(feedbackForm());
      const guild = client.guilds.cache.get(guildId);
      if (customId === "feedbacksend") {
        await logsChannel(guild).send(feedbackForTeam(interaction.fields.getTextInputValue("text"), interaction.user.id));
        await interaction.reply("Recebemos, valeu! • Got it, thank you!");
        return;
      }
      if (!isStaff(interaction)) return void await interaction.reply({ content: "Só a equipe • Staff only", flags: MessageFlags.Ephemeral });
      const { message } = interaction, { components } = message; // guarda antes: o update tira os botoes tambem da mensagem em memoria
      await interaction.update({ components: [] }); // antes de publicar: dois cliques nao publicam duas vezes
      await reviewsChannel(guild).send(feedbackPublic(message.embeds[0].description)).catch(async (e) => {
        await message.edit({ components });
        throw e;
      });
    } catch (e) {
      console.error("Erro na opiniao do cliente:", e.message);
      const sorry = { content: "Algo deu errado, tenta de novo • Something went wrong, try again", flags: MessageFlags.Ephemeral };
      await (interaction.replied || interaction.deferred ? interaction.followUp(sorry) : interaction.reply(sorry)).catch(() => {});
    }
  });
}
