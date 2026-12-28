// Envia as miniaturas das camos como emojis do bot (nao aparecem no servidor). Pula as que ja existem.
//   DISCORD_TOKEN=... node src/upload-emojis.mjs [--dry-run]
import { readFileSync, readdirSync } from "node:fs";
import { REST, Routes } from "discord.js";

const dir = new URL("./images/", import.meta.url);
const rest = new REST().setToken(process.env.DISCORD_TOKEN);
const { id } = await rest.get(Routes.currentApplication());
const have = new Set((await rest.get(Routes.applicationEmojis(id))).items.map((e) => e.name));
for (const file of readdirSync(dir).filter((f) => f.startsWith("emoji-"))) {
  const name = file.slice(6, -4).replaceAll("-", "_");
  if (have.has(name)) { console.log("ja existe:", name); continue; }
  if (!process.argv.includes("--dry-run")) {
    await rest.post(Routes.applicationEmojis(id), { body: { name, image: `data:image/png;base64,${readFileSync(new URL(file, dir), "base64")}` } });
  }
  console.log("enviada:", name);
}
