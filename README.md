# 🤖 Telegram Order Notification Bot

Node.js-сервис для приема заявок с сайта и отправки их в Telegram.

## 🌐 Живая демонстрация (Live Demo)

Видео показывает оформление тестового заказа на сайте и получение уведомления в Telegram:

👉 [**Посмотреть демонстрацию на YouTube**](https://youtu.be/4-Mn7wWx25s)

## 🛠 Технологический стек

- Node.js
- Встроенный модуль HTTP
- Telegram Bot API
- Fetch API

## ⚙️ Как это работает

Сайт отправляет заявку методом `POST` на сервер бота. После получения данных бот формирует сообщение и отправляет его в указанный Telegram-чат:

- время оформления заявки;
- номер телефона;
- заказанные позиции;
- адрес доставки;
- способ оплаты;
- стоимость заказа.

Доступные адреса API:

- `POST /`
- `POST /order`
- `POST /api/orders`
- `GET /health`

## 🚀 Как запустить локально

1. Клонируйте репозиторий:
   ```bash
   git clone https://github.com/vincerids/order-info-bot.git
   cd order-info-bot
   ```

2. Создайте файл `.env` в корне проекта:
   ```env
   TELEGRAM_BOT_TOKEN=ваш_токен
   TELEGRAM_CHAT_ID=ваш_chat_id
   PORT=3000
   ```

3. Запустите сервер:
   ```bash
   node index.js
   ```

Сервер будет доступен по адресу `http://localhost:3000`.

## 🤖 Настройка Telegram

1. Создайте бота через [@BotFather](https://t.me/BotFather) и получите токен.
2. Укажите токен в `TELEGRAM_BOT_TOKEN`.
3. Найдите чат или пользователя, который будет получать заявки.
4. Отправьте боту `/chatid` или `/start`.
5. Укажите полученный числовой chat ID в `TELEGRAM_CHAT_ID`.

Для личного чата можно использовать ID пользователя. Для Telegram-группы chat ID обычно начинается с `-`.

## 🔗 Подключение сайта

После успешного сохранения заказа отправьте данные с сайта методом `POST`:

```javascript
await fetch("https://ваш-домен.ru/api/orders", {
  method: "POST",
  headers: {
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    time: order.createdAt,
    phone: order.phone,
    items: order.items,
    address: order.address,
    payment: order.paymentMethod,
    total: order.total
  })
});
```

Поддерживаемые названия полей:

- время: `time`, `createdAt`, `created_at`, `timestamp`;
- телефон: `phone`, `phoneNumber`, `telephone`, `tel`, `customerPhone`;
- позиции: `items`, `positions`, `orderItems`, `products`;
- адрес: `address`, `deliveryAddress`, `shippingAddress`;
- оплата: `payment`, `paymentMethod`, `paymentType`;
- сумма: `total`, `totalPrice`, `cost`, `amount`, `sum`.

Пример запроса через PowerShell:

```powershell
$body = @{
  time = "2026-12-02T22:13:41+03:00"
  phone = "+7 999 123-45-67"
  items = @(@{
    name = "Тестовый товар"
    quantity = 2
    price = "1500 ₽"
  })
  address = @{
    city = "Москва"
    street = "Тестовая улица"
    house = "1"
  }
  payment = "Карта"
  total = "3000 ₽"
} | ConvertTo-Json -Depth 5

Invoke-RestMethod `
  -Uri "http://localhost:3000/api/orders" `
  -Method Post `
  -ContentType "application/json; charset=utf-8" `
  -Body ([System.Text.Encoding]::UTF8.GetBytes($body))
```

Проверить работу сервера можно по адресу:

```text
http://localhost:3000/health
```

## ☁️ Развертывание

Для работы с реальным сайтом сервер должен быть размещен на постоянном хостинге с HTTPS и доступен с публичного адреса. Запустите бота на сервере:

```bash
node index.js
```

Для постоянной работы рекомендуется менеджер процессов, например PM2:

```bash
npm install -g pm2
pm2 start index.js --name order-info-bot
pm2 save
```

Для защиты endpoint рекомендуется использовать секретный ключ или авторизацию и не принимать внешние заявки от неизвестных источников.

## 🔒 Безопасность

Файл `.env` добавлен в `.gitignore` и не попадает в репозиторий. Не публикуйте токен бота, chat ID и другие секретные данные.

---

## 📫 Контакты

Если у вас есть вопросы или предложения по проекту, пишите мне в Telegram: [@vincerid](https://t.me/vincerid)
