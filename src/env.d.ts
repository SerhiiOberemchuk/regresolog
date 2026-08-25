/// <reference path="../.astro/types.d.ts" />
/// <reference types="astro/client" />

interface Window {
  /** Ставиться після успішного старту GSAP; страховка в Base.astro читає саме це. */
  __motionReady?: boolean;
}
