// Edita os posts dos forums de camo com texto mais natural (sem molde repetido).
// Estrutura: titulo = nome da camo, cor = categoria, descricao com paragrafos PT/EN separados por bandeira.
// Uso: node src/edit-forum-posts.mjs

import { readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { Client, GatewayIntentBits, EmbedBuilder, AttachmentBuilder, ChannelType, Events } from "discord.js";

function loadEnv() {
  const here = dirname(fileURLToPath(import.meta.url));
  const candidates = [
    join(process.cwd(), ".env"),
    join(process.cwd(), "..", ".env"),
    join(here, "..", ".env"),
    join(here, "..", "..", ".env"),
  ];
  for (const path of candidates) {
    if (!existsSync(path)) continue;
    const env = {};
    for (const line of readFileSync(path, "utf8").split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z_][A-Z0-9_]*)\s*=\s*(.+?)\s*$/i);
      if (m) env[m[1]] = m[2].replace(/^["']|["']$/g, "");
    }
    if (env.DISCORD_TOKEN && env.DISCORD_TOKEN !== "COLE_SEU_TOKEN_AQUI") return env;
  }
  process.exit(1);
}

const env = loadEnv();
const GUILD_ID = env.GUILD_ID || "1170774977738448930";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Nota padrao das masteries, varia por forum pra nao repetir o mesmo texto em todo post.
const NOTES = {
  multiplayer: {
    pt: "Feito jogando na sua conta, via PlayStation. O que você já desbloqueou abate no valor final.",
    en: "Done by playing on your account via PlayStation. Anything you've already unlocked comes off the final price.",
  },
  warzone: {
    pt: "Login por QR Code, sem senha. O que já estiver feito abate no valor final.",
    en: "QR Code login, no password needed. Whatever's already done comes off the final price.",
  },
  dmz: {
    pt: "Fazemos na sua conta pelo PlayStation. Seu progresso atual entra no abatimento.",
    en: "Done on your account through PlayStation. Your current progress counts toward the discount.",
  },
};

// Posts com observacao propria (nao e pre-requisito generico).
const POSTS = {
  "Gold": {
    ptPrice: "R$ 45 por arma · US$ 9",
    enPrice: "US$ 9 per weapon",
    ptNote: "É a base pra Platinum. O que já tiver feito conta e abate no preço.",
    enNote: "This is the base for Platinum. Progress you already have counts and comes off the price.",
  },
  "Platinum": {
    ptPrice: "R$ 20 por arma · US$ 4",
    enPrice: "US$ 4 per weapon",
    ptNote: "Exige Gold em todas as armas da classe. A gente confere o que falta antes de fechar o valor.",
    enNote: "Requires Gold on every weapon in the class. We'll check what's left before quoting you.",
  },
  "Harmonic Break": {
    ptPrice: "R$ 15 por arma · US$ 3",
    enPrice: "US$ 3 per weapon",
    ptNote: "Exige Platinum no arsenal todo. Se faltar alguma arma, a gente te avisa no ticket.",
    enNote: "Requires Platinum across the whole arsenal. If anything's missing, we'll flag it in the ticket.",
  },
  "Divergence": {
    ptPrice: "R$ 1.199 · pacote do arsenal todo · US$ 235",
    enPrice: "US$ 235 · full arsenal package",
    ptNote: "Fecha o arsenal inteiro. Seu progresso entra no cálculo — você não paga de novo pelo que já fez.",
    enNote: "Closes out the whole arsenal. Your existing progress is factored in — no paying twice for what's done.",
  },
  "Pyroclast": {
    ptPrice: "Preço sob consulta",
    enPrice: "Price on request",
    ptNote: "Prestígio de arma (Pyroclast, Terminus, Scatter, Cascade). O valor muda por arma/etapa, então passamos no ticket.",
    enNote: "Weapon prestige (Pyroclast, Terminus, Scatter, Cascade). Price varies by weapon/stage, so we'll quote it in the ticket.",
  },
  "Mercurial Drift":   { ptPrice: "R$ 299 · US$ 59", enPrice: "US$ 59" },
  "Polyatomic Reforged": { ptPrice: "R$ 449 · US$ 89", enPrice: "US$ 89" },
  "Orion Reforged":    { ptPrice: "R$ 649 · US$ 129", enPrice: "US$ 129" },
  "Parallax":          { ptPrice: "R$ 349 · US$ 69", enPrice: "US$ 69" },
  "Damascus Reforged": { ptPrice: "R$ 349 · US$ 69", enPrice: "US$ 69" },
  "Empyros":           { ptPrice: "R$ 649 · US$ 129", enPrice: "US$ 129" },
  "Chiral":            { ptPrice: "R$ 449 · US$ 89", enPrice: "US$ 89" },
  "Ripple Tide":       { ptPrice: "R$ 549 · US$ 109", enPrice: "US$ 109" },
  "Helio":             { ptPrice: "R$ 699 · US$ 139", enPrice: "US$ 139" },
};

function forumKey(name = "") {
  const n = name.toLowerCase();
  if (n.includes("multiplayer")) return "multiplayer";
  if (n.includes("warzone")) return "warzone";
  if (n.includes("dmz")) return "dmz";
  return "base";
}
const COLORS = { multiplayer: 0xf59e0b, warzone: 0x3b82f6, dmz: 0x22c55e, base: 0xa855f7 };

// Foto da arma com cada camo aplicada, baixada em assets/camoweapons/.
const CAMO_DIR = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "assets", "camoweapons");
const CAMO_IMAGES = {
  "Gold": "gold.png",
  "Platinum": "platinum.png",
  "Harmonic Break": "harmonic-break.png",
  "Divergence": "divergence.webp",
  "Pyroclast": "pyroclast.jpg",
  "Mercurial Drift": "mercurial-drift.jpg",
  "Polyatomic Reforged": "polyatomic-reforged.jpg",
  "Orion Reforged": "orion-reforged.jpg",
  "Parallax": "parallax.png",
  "Damascus Reforged": "damascus-reforged.png",
  "Empyros": "empyros.png",
  "Chiral": "chiral.jpg",
  "Ripple Tide": "ripple-tide.jpg",
  "Helio": "helio.jpg",
};

const client = new Client({ intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages] });

client.once(Events.ClientReady, async () => {
  try {
    const guild = await client.guilds.fetch(GUILD_ID);
    await guild.channels.fetch().catch(() => {});
    const forums = guild.channels.cache.filter((c) => c.type === ChannelType.GuildForum);
    let threads = guild.channels.cache.filter((c) => c.isThread() && forums.has(c.parentId));
    if (!threads.size) {
      try {
        const active = await guild.threads.fetchActive();
        threads = active.threads.filter((t) => forums.has(t.parentId));
      } catch (e) { console.log("fetchActive falhou:", e.message); }
    }
    console.log(`Threads encontradas: ${threads.size}`);

    const order = guild.channels.cache.find((c) => c.name === "🧾・order-camo");
    const orderMention = order ? `<#${order.id}>` : "#order-camo";
    let ok = 0, fail = 0;
    for (const thread of threads.values()) {
      const p = POSTS[thread.name];
      if (!p) { console.log(`= sem texto definido: ${thread.name}`); continue; }
      const key = forumKey(forums.get(thread.parentId)?.name || "");
      const note = p.ptNote ? { pt: p.ptNote, en: p.enNote } : NOTES[key];
      if (!note) { console.log(`= sem nota p/ ${thread.name}`); continue; }
      const desc = [
        "🇧🇷",
        p.ptPrice,
        note.pt,
        `Pra pedir: abre um ticket em ${orderMention} e manda arma(s), classe e onde você parou o progresso.`,
        "",
        "🇺🇸",
        p.enPrice,
        note.en,
        `To order: open a ticket in ${orderMention} and send the weapon(s), class and your current progress.`,
      ].join("\n");
      try {
        const starter = await thread.fetchStarterMessage();
        if (!starter || starter.author.id !== client.user.id) { console.log(`= starter de outro autor: ${thread.name}`); continue; }
        const imageFile = CAMO_IMAGES[thread.name];
        if (!imageFile) { console.log(`= sem foto definida: ${thread.name}`); continue; }
        const imagePath = join(CAMO_DIR, imageFile);
        if (!existsSync(imagePath)) { console.log(`= arquivo da foto nao encontrado: ${imagePath}`); fail++; continue; }
        const embed = new EmbedBuilder()
          .setTitle(thread.name)
          .setColor(COLORS[key])
          .setDescription(desc)
          .setImage(`attachment://${imageFile}`);
        await starter.edit({ content: "", embeds: [embed], files: [new AttachmentBuilder(imagePath, { name: imageFile })] });
        console.log(`+ editado c/ foto: ${thread.name} -> ${p.ptPrice} [${imageFile}]`);
        ok++;
      } catch (e) {
        console.log(`⚠️ falhou ${thread.name}: ${e.message}`);
        fail++;
      }
      await sleep(400);
    }
    console.log(`Fim: ${ok} editados, ${fail} falhas, ${threads.size} threads`);
  } catch (e) {
    console.error("ERRO:", e.message);
  } finally {
    client.destroy();
    process.exit(0);
  }
});

client.login(env.DISCORD_TOKEN).catch((e) => { console.error("Falha login:", e.message); process.exit(1); });
