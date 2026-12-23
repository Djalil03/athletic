# Показать приложение тестировщикам: `pnpm share`

Собранное приложение работает на этом компьютере, а туннель даёт ему публичный HTTPS-адрес. Это не деплой: адрес работает, пока включены компьютер, Docker и команда. Сервер — [operations.md](operations.md).

```
телефон тестировщика → https://<адрес туннеля> → туннель → vite preview :4173 → /api, /media → API :3000 → Postgres в Docker
```

## Один раз

1. **ngrok** (рекомендуется: постоянный адрес на недели). Запускается в Docker (контейнер `athletic-ngrok`, образ `ngrok/ngrok`), ставить ничего не нужно. Отдельный аккаунт на dashboard.ngrok.com для проекта: Your Authtoken → `NGROK_AUTHTOKEN`, бесплатный постоянный домен из Domains (`….ngrok-free.app` или `.dev`) → `NGROK_URL` в `apps/api/.env.share` (файл создаёт первый запуск `pnpm share`). Другие ваши туннели и глобальный конфиг ngrok это не трогает.

   При первом заходе с браузера бесплатный ngrok показывает страницу-предупреждение — нажать **Visit Site** один раз.

   **Или Cloudflare Quick Tunnel** — без аккаунта, но адрес новый при каждом запуске: `winget install Cloudflare.cloudflared`.

2. Чтобы компьютер не засыпал от сети: `powercfg /change standby-timeout-ac 0`.

## Запуск

```powershell
pnpm db:up
pnpm share              # ngrok в Docker
pnpm share cloudflare   # Cloudflare
```

`pnpm share` собирает проект (`pnpm build`), запускает API и `vite preview`, ждёт готовности API и открывает туннель. В консоли — публичный адрес и код приглашения. Ctrl+C останавливает всё.

После изменений в коде — Ctrl+C и снова `pnpm share`. Если процесс убит без Ctrl+C и контейнер остался — следующий запуск удалит его сам (или `docker rm -f athletic-ngrok`).

## Что важно знать

- **Секреты.** Первый запуск создаёт `apps/api/.env.share` (не в git): свои JWT-секреты и `REGISTRATION_CODE`. Он перекрывает `apps/api/.env`, где секреты из репозитория — с ними любой подделал бы токен админа. Код приглашения тестировщики вводят при регистрации. Новый код — поменять строку в файле и перезапустить.
- **База общая с разработкой** (Postgres из `docker-compose.yml`). Токены `share` и `dev` разные: при переключении нужен повторный вход.
- **Одновременно с `pnpm dev` не работает:** оба занимают порт 3000.
- **Режим API — разработка** (`NODE_ENV` не `production`: локальная база с паролем `athletic` строгие проверки не пройдёт), поэтому `/api/docs` по публичному адресу открыт.
- **Админ:** `pnpm --filter @athletic/api user:role <email> admin`, затем выйти и войти.
- Хосты туннелей разрешены в `server.allowedHosts` в `apps/web/vite.config.ts`; другие Vite отклоняет с 403.
