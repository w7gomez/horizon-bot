// Historico do ticket: salva tudo no canal de logs ANTES de apagar. Qualquer falha lanca erro e o canal fica.
import { AttachmentBuilder, EmbedBuilder } from "discord.js";

export async function fetchAll(channel) {
  const all = [];
  let before;
  for (;;) {
    const page = [...(await channel.messages.fetch({ limit: 100, ...(before && { before }) })).values()];
    all.push(...page);
    if (page.length < 100) break;
    before = page.at(-1).id;
  }
  return all.sort((a, b) => a.createdTimestamp - b.createdTimestamp);
}

export function transcriptText(messages) {
  return messages.map((m) => {
    const embeds = m.embeds.flatMap((e) => [e.title, e.description, ...(e.fields || []).map((f) => `${f.name}: ${f.value}`)]);
    const files = [...m.attachments.values()].map((a) => `[anexo ${a.name}]`);
    return `[${new Date(m.createdTimestamp).toISOString()}] ${m.author.tag}: ${[m.content, ...embeds, ...files].filter(Boolean).join(" | ")}`;
  }).join("\n");
}

export async function saveTicket({ channel, logs, closedBy, reason }) {
  if (!logs) throw new Error("canal de logs nao encontrado");
  const messages = await fetchAll(channel);
  // Um anexo por mensagem: o limite do Discord e por envio.
  for (const m of messages) {
    for (const a of m.attachments.values()) {
      const res = await fetch(a.url);
      if (!res.ok) throw new Error(`anexo ${a.name} nao baixou (${res.status})`);
      await logs.send({
        content: `Anexo de ${channel.name}, enviado por ${m.author.tag}`,
        files: [new AttachmentBuilder(Buffer.from(await res.arrayBuffer()), { name: a.name })],
        allowedMentions: { parse: [] },
      });
    }
  }
  // O resumo vai por ultimo: o painel do elojob conta 1 ticket por resumo, mesmo se alguem repetir depois de uma falha.
  const summary = new EmbedBuilder().setTitle("Ticket fechado").setColor(0x7c3aed).addFields(
    { name: "Canal", value: channel.name, inline: true },
    { name: "Aberto por", value: channel.topic || "-", inline: true },
    { name: "Fechado por", value: closedBy, inline: true },
    { name: "Motivo", value: reason, inline: true },
  );
  await logs.send({ embeds: [summary], files: [new AttachmentBuilder(Buffer.from(transcriptText(messages), "utf8"), { name: "transcript.txt" })] });
}
