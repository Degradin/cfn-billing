# Инструкция по настройке VPN Cost Tracker Bot

## Шаг 1: Получение Telegram Bot Token

1. Откройте Telegram и найдите бота **@BotFather**
2. Отправьте команду `/newbot`
3. Следуйте инструкциям:
   - Введите имя бота (например, "VPN Cost Tracker")
   - Введите username бота (должен заканчиваться на "_bot")
4. Скопируйте полученный токен (выглядит как `123456:ABC-DEF1234ghIkl-zyx57W2v1u123ew11`)

## Шаг 2: Настройка API курсов валют

Бот использует бесплатный API курсов валют (https://github.com/fawazahmed0/exchange-api) без ограничений и без необходимости в API ключе. Никаких дополнительных действий не требуется!

## Шаг 3: Получение Chat ID

1. Отправьте боту @userinfobot любое сообщение
2. Бот ответит с вашим User ID (это и есть Chat ID)
3. Скопируйте этот ID

## Шаг 4: Настройка .env файла

Откройте файл `.env` в корне проекта и заполните:

```
TELEGRAM_BOT_TOKEN=your_bot_token_here
REPORT_CHAT_ID=your_chat_id_here
```

Замените:
- `your_bot_token_here` на токен от @BotFather
- `your_chat_id_here` на ваш Chat ID

## Шаг 5: Запуск бота

```bash
npm start
```

Бот должен вывести сообщение:
```
Connected to SQLite database
Database initialized
Exchange rates updated
Report scheduler started
Bot started successfully
```

## Шаг 6: Тестирование

1. Найдите вашего бота в Telegram по username
2. Отправьте команду `/start`
3. Вы должны увидеть главное меню с 4 кнопками

## Решение проблем

Если бот не запускается или не отвечает, см. **TROUBLESHOOTING.md** для подробной диагностики.

### Быстрая проверка:

1. **Убедитесь, что .env файл существует и заполнен:**
```bash
cat .env
```

Должно быть:
```
TELEGRAM_BOT_TOKEN=your_actual_token
REPORT_CHAT_ID=your_chat_id
```

2. **Проверьте логи при запуске:**
```bash
npm start
```

Вы должны увидеть:
```
🚀 Запуск бота...
✅ База данных инициализирована
✅ Курсы валют обновлены
✅ Бот успешно запущен!
```

3. **Если видите ошибку:**
- `TELEGRAM_BOT_TOKEN не установлен` → отредактируйте .env
- `Неверный TELEGRAM_BOT_TOKEN` → проверьте токен от @BotFather
- Интернет ошибки → проверьте соединение

### Полный список проблем и решений

Смотрите файл **TROUBLESHOOTING.md** для:
- Бот не запускается
- Бот не отвечает на /start
- Ошибки модулей
- Ошибки базы данных
- И другие проблемы

## Развёртывание на сервер

Для запуска бота на сервере рекомендуется использовать:

### Вариант 1: PM2 (рекомендуется)
```bash
npm install -g pm2
pm2 start src/bot.js --name "vpn-cost-tracker"
pm2 save
pm2 startup
```

### Вариант 2: systemd (Linux)
Создайте файл `/etc/systemd/system/vpn-cost-tracker.service`:
```ini
[Unit]
Description=VPN Cost Tracker Bot
After=network.target

[Service]
Type=simple
User=your_user
WorkingDirectory=/path/to/cfn-billing
ExecStart=/usr/bin/node src/bot.js
Restart=always
RestartSec=10

[Install]
WantedBy=multi-user.target
```

Затем:
```bash
sudo systemctl enable vpn-cost-tracker
sudo systemctl start vpn-cost-tracker
```

### Вариант 3: Docker
Создайте `Dockerfile`:
```dockerfile
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
CMD ["npm", "start"]
```

Запуск:
```bash
docker build -t vpn-cost-tracker .
docker run -d --name vpn-tracker -e TELEGRAM_BOT_TOKEN=... -e EXCHANGE_RATE_API_KEY=... -e REPORT_CHAT_ID=... vpn-cost-tracker
```
