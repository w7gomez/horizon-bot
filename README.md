# Horizon Camo Bot

Bot próprio da Horizon (substitui o Horizon Ticket Site, que está off):

- **Tickets**: botões no `🇧🇷・peça-sua-camo` e `🇺🇸・order-your-camo` criam na hora, sem formulário, um canal privado em `🎨・ORDERS / PEDIDOS`.
  Só a equipe fecha, com motivo. O histórico e os anexos vão para `📝・logs-ticket` antes de apagar o canal.
- **Analytics**: entradas, respostas, saídas e tickets em `📊・analytics`.
- Idioma e plataforma: Onboarding nativo do Discord.

## Rodar

```bat
start-bot.bat
```

ou `npm start`. Token vem do `.env` na pasta acima do projeto (mesmo `.env` dos scripts).

## 24/7

O bot só fica online enquanto o processo roda neste PC. Pra ficar 24/7: deixar o PC ligado
com `start-bot.bat`, ou subir num VPS/Render/Railway com `npm start` (manter o `.env`).

## Opcional (transcript completo)

No Discord Developer Portal do app do bot, deixar ativos **Server Members Intent** (o bot não liga sem ele) e **Message Content Intent**, que completa o texto
das mensagens no transcript. Sem isso, o transcript sai com autor/horário/anexos, mas o conteúdo
de mensagens de terceiros pode vir vazio. Botões e cargos funcionam sem ela.
