const http = require("http");

function loadEnv(path) {
  const fs = require("fs");

  if (!fs.existsSync(path)) return;

  for (const line of fs.readFileSync(path, "utf8").split(/\r?\n/)) {
    const match = line.match(/^\s*([^#=\s]+)\s*=\s*(.*?)\s*$/);
    if (match && process.env[match[1]] === undefined) {
      process.env[match[1]] = match[2].replace(/^(['"])(.*)\1$/, "$2");
    }
  }
}

loadEnv(".env");

const token = process.env.TELEGRAM_BOT_TOKEN || process.env.BOT_TOKEN;
const port = Number(process.env.PORT || 3000);
let chatId = process.env.TELEGRAM_CHAT_ID || "";

if (!token) {
  console.error("Укажите TELEGRAM_BOT_TOKEN в файле .env");
  process.exit(1);
}

const apiUrl = `https://api.telegram.org/bot${token}`;
let updateOffset = 0;

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function firstValue(payload, names) {
  for (const name of names) {
    if (payload[name] !== undefined && payload[name] !== null && payload[name] !== "") {
      return payload[name];
    }
  }
  return "";
}

function formatAddress(address) {
  if (typeof address === "string") return address;
  if (!address || typeof address !== "object") return "";

  return [
    firstValue(address, ["country", "city", "countryCode"]),
    firstValue(address, ["region", "state"]),
    firstValue(address, ["street", "address", "addressLine"]),
    firstValue(address, ["house", "building"]),
    firstValue(address, ["apartment", "flat"]),
    firstValue(address, ["postalCode", "zip"]),
  ].filter(Boolean).join(", ");
}

function formatItems(items) {
  if (typeof items === "string") return items;
  if (!Array.isArray(items)) return items ? String(items) : "Не указано";

  return items.map((item, index) => {
    if (typeof item === "string") return `${index + 1}. ${item}`;
    if (!item || typeof item !== "object") return `${index + 1}. ${String(item)}`;

    const name = firstValue(item, ["name", "title", "product", "position"]);
    const quantity = firstValue(item, ["quantity", "qty", "count", "amount"]);
    const price = firstValue(item, ["price", "cost", "total"]);

    let line = `${index + 1}. ${name || "Позиция"}`;
    if (quantity !== "") line += ` - ${quantity} шт.`;
    if (price !== "") line += ` - ${price}`;
    return line;
  }).join("\n");
}

function formatTime(value) {
  if (value) {
    const date = new Date(value);
    if (!Number.isNaN(date.getTime())) {
      const datePart = date.toLocaleDateString("ru-RU", { timeZone: "Europe/Moscow" });
      const timePart = date.toLocaleTimeString("ru-RU", {
        timeZone: "Europe/Moscow",
        hour: "2-digit",
        minute: "2-digit",
      });
      return `${datePart} (${timePart})`;
    }
    return String(value);
  }

  const date = new Date();
  const datePart = date.toLocaleDateString("ru-RU", { timeZone: "Europe/Moscow" });
  const timePart = date.toLocaleTimeString("ru-RU", {
    timeZone: "Europe/Moscow",
    hour: "2-digit",
    minute: "2-digit",
  });
  return `${datePart} (${timePart})`;
}

async function telegram(method, body) {
  const response = await fetch(`${apiUrl}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  const data = await response.json();
  if (!response.ok || !data.ok) {
    throw new Error(data.description || `Telegram API error: ${response.status}`);
  }
  return data.result;
}

async function sendOrder(payload) {
  if (!chatId) {
    throw new Error("Получатель не установлен. Отправьте боту /chatid.");
  }

  const address = firstValue(payload, ["address", "deliveryAddress", "shippingAddress"]);
  const payment = firstValue(payload, ["payment", "paymentMethod", "paymentType"]);
  const items = firstValue(payload, ["items", "positions", "orderItems", "products"]);
  const total = firstValue(payload, ["total", "totalPrice", "cost", "amount", "sum"]);
  const time = firstValue(payload, ["time", "createdAt", "created_at", "timestamp"]);
  const phone = firstValue(payload, ["phone", "phoneNumber", "telephone", "tel", "customerPhone"]);

  const message =
    "<b>Поступила новая заявка</b>\n\n" +
    `<b>Время оставления заявки:</b>\n${escapeHtml(formatTime(time))}\n\n` +
    `<b>Номер телефона:</b>\n${escapeHtml(phone) || "Не указан"}\n\n` +
    `<b>Заказанные позиции:</b>\n${escapeHtml(formatItems(items))}\n\n` +
    `<b>Адрес куда отправлять:</b>\n${escapeHtml(formatAddress(address)) || "Не указан"}\n\n` +
    `<b>Выбранный способ оплаты:</b>\n${escapeHtml(payment) || "Не указан"}\n\n` +
    `<b>Стоимость заказа:</b> ${escapeHtml(total) || "Не указана"}`;

  await telegram("sendMessage", {
    chat_id: chatId,
    text: message,
    parse_mode: "HTML",
  });
}

async function readJson(request) {
  let body = "";

  for await (const chunk of request) {
    body += chunk;
    if (body.length > 1_000_000) throw new Error("Payload too large");
  }

  if (!body) return {};
  const payload = JSON.parse(body);
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw new Error("JSON must be an object");
  }
  return payload;
}

async function pollUpdates() {
  while (true) {
    try {
      const updates = await telegram("getUpdates", {
        offset: updateOffset,
        timeout: 25,
        allowed_updates: ["message"],
      });

      for (const update of updates) {
        updateOffset = update.update_id + 1;
        const message = update.message;
        if (!message) continue;

        if (message.text === "/chatid" || message.text === "/start") {
          chatId = String(message.chat.id);
          await telegram("sendMessage", {
            chat_id: chatId,
            text: "Этот чат установлен для получения заявок.",
          });
        }
      }
    } catch (error) {
      console.error("Telegram polling error:", error.message);
      await new Promise(resolve => setTimeout(resolve, 3000));
    }
  }
}

const server = http.createServer(async (request, response) => {
  response.setHeader("Content-Type", "application/json; charset=utf-8");
  response.setHeader("Access-Control-Allow-Origin", "*");
  response.setHeader("Access-Control-Allow-Headers", "Content-Type");
  response.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");

  if (request.method === "OPTIONS") {
    response.writeHead(204);
    response.end();
    return;
  }

  if (request.method === "GET" && request.url === "/health") {
    response.end(JSON.stringify({ ok: true }));
    return;
  }

  if (request.method === "POST" && ["/", "/order", "/api/orders"].includes(request.url)) {
    try {
      await sendOrder(await readJson(request));
      response.writeHead(200);
      response.end(JSON.stringify({ ok: true }));
    } catch (error) {
      console.error("Order error:", error.message);
      response.writeHead(error.message.startsWith("Получатель") ? 503 : 400);
      response.end(JSON.stringify({ ok: false, error: error.message }));
    }
    return;
  }

  response.writeHead(404);
  response.end(JSON.stringify({ ok: false, error: "Not found" }));
});

server.listen(port, () => {
  console.log(`Сервер заявок запущен на http://localhost:${port}`);
  pollUpdates();
});
