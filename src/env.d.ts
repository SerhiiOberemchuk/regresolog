/// <reference path="../.astro/types.d.ts" />
/// <reference types="astro/client" />

interface ImportMetaEnv {
  /** Токен бота з @BotFather — до нього надсилаються заявки з форми. */
  readonly TELEGRAM_BOT_TOKEN?: string;
  /** ID чату або каналу, куди бот пише заявки (для приватного чату — число, для каналу — @username). */
  readonly TELEGRAM_CHAT_ID?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

interface Window {
  /** Ставиться після успішного старту GSAP; страховка в Base.astro читає саме це. */
  __motionReady?: boolean;
}
