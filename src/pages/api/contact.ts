import type { APIRoute } from "astro";
import { CONTACTS, SITE_URL, GEO } from "../../consts.mjs";

// Єдиний маршрут сайту, що виконується на сервері. Решта сторінок — статичний HTML.
export const prerender = false;

const LIMITS = { name: 100, email: 100, phone: 20, message: 1000 } as const;

/** Telegram інколи «підвисає» — без таймауту функція чекала б до ліміту платформи. */
const TELEGRAM_TIMEOUT_MS = 8000;

/**
 * Найпростіший захист від сплеску спаму: одна доставлена заявка з IP на хвилину.
 * Пам'ять живе в межах теплого інстансу, тому це страховка, а не гарантія —
 * основну роботу роблять honeypot і перевірка часу заповнення.
 */
const RATE_WINDOW_MS = 60_000;
const lastDelivered = new Map<string, number>();

function isRateLimited(ip: string): boolean {
  const previous = lastDelivered.get(ip);
  return previous !== undefined && Date.now() - previous < RATE_WINDOW_MS;
}

/**
 * Позначаємо IP лише після успішної доставки. Якщо Telegram відповів помилкою,
 * людина має право одразу спробувати ще раз — інакше збій на нашому боці
 * перетворюється на хвилину блокування для клієнта.
 */
function markDelivered(ip: string): void {
  const now = Date.now();

  // Прибираємо протухлі записи, щоб Map не ріс необмежено на довгоживучому інстансі
  if (lastDelivered.size > 500) {
    for (const [key, time] of lastDelivered) {
      if (now - time > RATE_WINDOW_MS) lastDelivered.delete(key);
    }
  }

  lastDelivered.set(ip, now);
}

/** Дані з форми йдуть у повідомлення з parse_mode: HTML — без екранування розмітка зламається. */
function escapeHtml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function reply(body: object, status: number) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
}

const env = (key: string): string | undefined =>
  (import.meta.env as Record<string, string | undefined>)[key] ?? process.env[key];

export const POST: APIRoute = async ({ request, clientAddress }) => {
  let payload: Record<string, string> = {};
  const contentType = request.headers.get("content-type") ?? "";
  // Форма має action/method, тож без JS браузер надішле form-encoded — приймаємо обидва формати
  const isFormPost = contentType.includes("form");

  try {
    if (isFormPost) {
      payload = Object.fromEntries(await request.formData()) as Record<string, string>;
    } else {
      payload = await request.json();
    }
  } catch {
    return reply({ error: "Некоректний запит." }, 400);
  }

  const name = String(payload.name ?? "").trim();
  const email = String(payload.email ?? "").trim();
  const phone = String(payload.phone ?? "").trim();
  const message = String(payload.message ?? "").trim();
  const honeypot = String(payload.company ?? "").trim();
  const stamp = Number(payload.t ?? 0);

  // Приховане поле заповнене — це бот. Відповідаємо успіхом, щоб не підказувати правило.
  if (honeypot) {
    return isFormPost ? Response.redirect(`${SITE_URL}/dyakuyu`, 303) : reply({ ok: true }, 200);
  }

  // Людина не заповнить три поля за три секунди
  if (stamp && Date.now() - stamp < 3000) {
    return reply({ error: "Спробуйте, будь ласка, ще раз." }, 429);
  }

  if (!name || !phone) {
    return reply({ error: "Заповніть, будь ласка, ім'я та телефон." }, 400);
  }

  // Email необов'язковий: підтверджень поштою більше немає, заявка йде в Telegram.
  if (email && !isValidEmail(email)) {
    return reply({ error: "Перевірте, будь ласка, email." }, 400);
  }

  if (
    name.length > LIMITS.name ||
    email.length > LIMITS.email ||
    phone.length > LIMITS.phone ||
    message.length > LIMITS.message
  ) {
    return reply({ error: "Одне з полів задовге." }, 400);
  }

  const ip = clientAddress ?? "unknown";

  if (isRateLimited(ip)) {
    return reply({ error: "Заявку вже надіслано. Зачекайте, будь ласка, хвилину." }, 429);
  }

  const token = env("TELEGRAM_BOT_TOKEN");
  const chatId = env("TELEGRAM_CHAT_ID");

  if (!token || !chatId) {
    console.error("[contact] TELEGRAM_BOT_TOKEN / TELEGRAM_CHAT_ID не налаштовані");
    return reply(
      { error: "Форма тимчасово недоступна. Напишіть, будь ласка, у Telegram або зателефонуйте." },
      500,
    );
  }

  const sentAt = new Date().toLocaleString("uk-UA", { timeZone: GEO.timezone });

  const lines = [
    "🕯 <b>Нова заявка з regres.com.ua</b>",
    "",
    `<b>Ім'я:</b> ${escapeHtml(name)}`,
    `<b>Телефон:</b> <code>${escapeHtml(phone)}</code>`,
    email ? `<b>Email:</b> <code>${escapeHtml(email)}</code>` : "<b>Email:</b> —",
    "",
    message ? `<b>Запит:</b>\n${escapeHtml(message)}` : "<i>Запит не вказано.</i>",
    "",
    `<i>${escapeHtml(sentAt)} за київським часом</i>`,
  ];

  try {
    const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text: lines.join("\n"),
        parse_mode: "HTML",
        disable_web_page_preview: true,
      }),
      signal: AbortSignal.timeout(TELEGRAM_TIMEOUT_MS),
    });

    if (!response.ok) {
      // Тіло відповіді Telegram пояснює причину (chat not found, bot blocked тощо) — логуємо його
      const detail = await response.text().catch(() => "");
      throw new Error(`Telegram ${response.status}: ${detail.slice(0, 300)}`);
    }
  } catch (error) {
    console.error("[contact] помилка надсилання в Telegram:", error);
    return reply(
      { error: `Не вдалося надіслати. Напишіть, будь ласка, у Telegram: ${CONTACTS.telegram}` },
      502,
    );
  }

  markDelivered(ip);

  return isFormPost
    ? Response.redirect(`${SITE_URL}/dyakuyu`, 303)
    : reply({ ok: true, message: "Повідомлення надіслано." }, 200);
};
