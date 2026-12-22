# Horizon Camo Bot

Bot próprio da Horizon (substitui o Horizon Ticket Site, que está off):

- **Cargos por botão** no `#welcome`: idioma (🇧🇷 Brasil / 🇺🇸 English) e plataforma
  (🎮 PlayStation / 💻 PC / 🟢 Xbox) — toggle, grupo exclusivo.
- **Tickets**: botões no `#order-camo` (🎨 Camo, ✨ Package/Pacote, ❓ Support/Suporte)
  abrem canal privado em `🎨・ORDERS / PEDIDOS`; botão **Close/Fechar** pede confirmação,
  posta transcript em `📝・logs-ticket` e apaga o canal.

## Rodar

```bat
start-bot.bat
```

ou `npm start`. Token vem do `.env` na pasta acima do projeto (mesmo `.env` dos scripts).

## 24/7

O bot só fica online enquanto o processo roda neste PC. Pra ficar 24/7: deixar o PC ligado
com `start-bot.bat`, ou subir num VPS/Render/Railway com `npm start` (manter o `.env`).

## Opcional (transcript completo)

No Discord Developer Portal do app do bot, ativar **Message Content Intent** completa o texto
das mensagens no transcript. Sem isso, o transcript sai com autor/horário/anexos, mas o conteúdo
de mensagens de terceiros pode vir vazio. Botões e cargos funcionam sem ela.
