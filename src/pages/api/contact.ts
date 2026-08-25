import type { APIRoute } from "astro";
import nodemailer from "nodemailer";
import { BRAND, CONTACTS, SITE_URL } from "../../consts.mjs";

// Єдиний маршрут сайту, що виконується на сервері. Решта сторінок — статичний HTML.
export const prerender = false;

const LIMITS = { name: 100, email: 100, phone: 20, message: 1000 } as const;

/** Дані з форми йдуть у HTML листа — без екранування це готова HTML-ін'єкція. */
function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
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

export const POST: APIRoute = async ({ request }) => {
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

  // Людина не заповнить чотири поля за три секунди
  if (stamp && Date.now() - stamp < 3000) {
    return reply({ error: "Спробуйте, будь ласка, ще раз." }, 429);
  }

  if (!name || !email || !phone) {
    return reply({ error: "Заповніть, будь ласка, обов'язкові поля." }, 400);
  }

  if (!isValidEmail(email)) {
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

  const user = import.meta.env.EMAIL_USER ?? process.env.EMAIL_USER;
  const pass = import.meta.env.EMAIL_PASSWORD ?? process.env.EMAIL_PASSWORD;

  if (!user || !pass) {
    console.error("[contact] EMAIL_USER / EMAIL_PASSWORD не налаштовані");
    return reply({ error: "Пошта тимчасово недоступна. Напишіть, будь ласка, у месенджер." }, 500);
  }

  const transporter = nodemailer.createTransport({
    host: "smtp.gmail.com",
    port: 465,
    secure: true,
    auth: { user, pass },
  });

  const safe = {
    name: escapeHtml(name),
    email: escapeHtml(email),
    phone: escapeHtml(phone),
    message: escapeHtml(message),
  };

  const sentAt = new Date().toLocaleString("uk-UA", { timeZone: "Europe/Kyiv" });

  const shell = (inner: string) => `
    <div style="font-family:Georgia,serif;max-width:600px;margin:0 auto;padding:32px;
                background:#0d0b14;color:#ede8f0;border-radius:16px;">
      ${inner}
      <p style="margin-top:32px;padding-top:20px;border-top:1px solid #2a2333;
                font-family:Arial,sans-serif;font-size:12px;color:#9c93a8;">
        ${escapeHtml(BRAND)} · <a href="${SITE_URL}" style="color:#e0c089;">regres.com.ua</a>
      </p>
    </div>`;

  try {
    await Promise.all([
      // Підтвердження клієнту
      transporter.sendMail({
        from: `"${BRAND}" <${user}>`,
        to: email,
        replyTo: CONTACTS.email,
        subject: `Дякую за звернення | ${BRAND}`,
        html: shell(`
          <h2 style="color:#e0c089;font-weight:400;">Дякую за звернення</h2>
          <p>Вітаю, <strong>${safe.name}</strong>!</p>
          <p>Я отримала ваше повідомлення та зв'яжуся з вами найближчим часом.</p>
          <p style="font-family:Arial,sans-serif;font-size:14px;color:#9c93a8;">
            Ваші контакти: ${safe.phone} · ${safe.email}
          </p>
          ${safe.message ? `<p style="font-family:Arial,sans-serif;font-size:14px;">«${safe.message}»</p>` : ""}
        `),
      }),

      // Сповіщення власниці
      transporter.sendMail({
        from: `"Форма сайту" <${user}>`,
        to: CONTACTS.email,
        replyTo: email,
        subject: `Нова заявка з сайту — ${name}`,
        html: shell(`
          <h2 style="color:#e0c089;font-weight:400;">Нова заявка</h2>
          <p style="font-family:Arial,sans-serif;font-size:13px;color:#9c93a8;">${sentAt}</p>
          <ul style="font-family:Arial,sans-serif;font-size:15px;line-height:1.9;">
            <li><strong>Ім'я:</strong> ${safe.name}</li>
            <li><strong>Телефон:</strong> ${safe.phone}</li>
            <li><strong>Email:</strong> ${safe.email}</li>
          </ul>
          ${
            safe.message
              ? `<p style="font-family:Arial,sans-serif;"><strong>Запит:</strong><br>${safe.message}</p>`
              : `<p style="font-family:Arial,sans-serif;color:#9c93a8;">Запит не вказано.</p>`
          }
        `),
      }),
    ]);
  } catch (error) {
    console.error("[contact] помилка надсилання:", error);
    return reply({ error: "Не вдалося надіслати. Напишіть, будь ласка, у месенджер." }, 502);
  }

  return isFormPost
    ? Response.redirect(`${SITE_URL}/dyakuyu`, 303)
    : reply({ ok: true, message: "Повідомлення надіслано." }, 200);
};
