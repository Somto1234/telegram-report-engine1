# Telegram Report Engine

Self-hosted case-management app with persistent JSON storage and optional Telegram bot notifications.

## Run
1. Install Node.js 18+.
2. Copy `.env.example` to `.env`.
3. Set a strong `ADMIN_PASSWORD` and `SESSION_SECRET`.
4. Optional: create a bot with BotFather; set `TELEGRAM_BOT_TOKEN` and `TELEGRAM_ADMIN_CHAT_ID`.
5. Run `npm start`, then open `http://localhost:3000`.

No npm packages are needed. The app stores cases in `data/reports.json`.

## Bot commands
Message your bot from the configured admin chat: `/start`, `/help`, `/status`, `/recent`.
The bot sends notifications when a new case is logged.

## Hosting
Use a Node.js host with persistent disk. Set environment variables in the host's secret/config panel, enable HTTPS, and back up `data/reports.json`. Never expose the bot token in frontend code.

This app records genuine abuse-report cases and sends admin notifications. It does not submit reports to Telegram, automate mass-reporting, or ban accounts. Telegram decides enforcement independently.
