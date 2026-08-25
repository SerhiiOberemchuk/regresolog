/**
 * Скрол-анімації на GSAP + ScrollTrigger.
 *
 * Правило, від якого не відступаємо: анімація ніколи не є умовою видимості
 * контенту. Приховані стани живуть під класом `.js`, і якщо цей модуль
 * упаде — `motion-failed` розкриє все назад (див. global.css).
 */

import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

const EASE = "expo.out";

/** Header: прозорий над героєм, щільний після скролу. */
function initHeader() {
  const header = document.querySelector<HTMLElement>("[data-header]");
  if (!header) return;

  ScrollTrigger.create({
    start: "top -80",
    end: 99999,
    onUpdate: (self) => {
      header.classList.toggle("is-solid", self.scroll() > 80);
      // Ховаємо при скролі вниз, повертаємо при скролі вгору
      header.classList.toggle("is-hidden", self.direction === 1 && self.scroll() > 400);
    },
  });
}

/**
 * Герой анімується одразу після завантаження, а не по скролу.
 * ScrollTrigger тут не годиться: кнопка «Записатися» лежить біля межі
 * першого екрана і при start:"top 88%" просто не встигає розкритись —
 * головний CTA залишався б невидимим, доки користувач не проскролить.
 */
function initIntro() {
  const scope = document.querySelector<HTMLElement>("[data-intro]");
  if (!scope) return;

  const lines = scope.querySelectorAll<HTMLElement>('[data-reveal="line"] > *');
  const fades = scope.querySelectorAll<HTMLElement>('[data-reveal="fade"]');
  const ups = scope.querySelectorAll<HTMLElement>('[data-reveal="up"]');

  const tl = gsap.timeline({ defaults: { ease: EASE } });

  tl.to(fades, { opacity: 1, duration: 1, stagger: 0.1 }, 0)
    .to(lines, { opacity: 1, y: 0, duration: 1.3, stagger: 0.11 }, 0.12)
    .to(ups, { opacity: 1, y: 0, duration: 1.1, stagger: 0.09 }, 0.45);
}

/** Порядкова поява блоків. */
function initReveals() {
  // Усе, що всередині [data-intro], вже показав initIntro
  const outsideIntro = (el: HTMLElement) => !el.closest("[data-intro]");

  document.querySelectorAll<HTMLElement>('[data-reveal="up"]').forEach((el) => {
    if (!outsideIntro(el)) return;
    gsap.to(el, {
      opacity: 1,
      y: 0,
      duration: 1.1,
      ease: EASE,
      scrollTrigger: { trigger: el, start: "top 88%", once: true },
    });
  });

  document.querySelectorAll<HTMLElement>('[data-reveal="fade"]').forEach((el) => {
    if (!outsideIntro(el)) return;
    gsap.to(el, {
      opacity: 1,
      duration: 1.2,
      ease: "power2.out",
      scrollTrigger: { trigger: el, start: "top 90%", once: true },
    });
  });

  // Заголовки: рядки виїжджають по черзі з-під невидимої маски
  document.querySelectorAll<HTMLElement>('[data-reveal="line"]').forEach((el) => {
    if (!outsideIntro(el)) return;
    gsap.to(el.children, {
      opacity: 1,
      y: 0,
      duration: 1.2,
      ease: EASE,
      stagger: 0.09,
      scrollTrigger: { trigger: el, start: "top 88%", once: true },
    });
  });

  // Картки в сітках — з невеликим зсувом одна за одною
  document.querySelectorAll<HTMLElement>("[data-stagger]").forEach((grid) => {
    const items = grid.querySelectorAll<HTMLElement>("[data-stagger-item]");
    if (!items.length) return;
    gsap.to(items, {
      opacity: 1,
      y: 0,
      duration: 1,
      ease: EASE,
      stagger: 0.07,
      scrollTrigger: { trigger: grid, start: "top 85%", once: true },
    });
  });
}

/** Лічильники в герої: 95%, 10+ років. */
function initCounters() {
  document.querySelectorAll<HTMLElement>("[data-count]").forEach((el) => {
    const target = Number(el.dataset.count ?? 0);
    if (!Number.isFinite(target)) return;
    const state = { value: 0 };
    gsap.to(state, {
      value: target,
      duration: 1.8,
      ease: "power2.out",
      scrollTrigger: { trigger: el, start: "top 92%", once: true },
      onUpdate: () => {
        el.textContent = String(Math.round(state.value));
      },
    });
  });
}

/** Легкий паралакс портрета — глибина без відчуття «дешевого» ефекту. */
function initParallax() {
  document.querySelectorAll<HTMLElement>("[data-parallax]").forEach((el) => {
    const strength = Number(el.dataset.parallax ?? 12);
    gsap.fromTo(
      el,
      { yPercent: -strength / 2 },
      {
        yPercent: strength / 2,
        ease: "none",
        scrollTrigger: { trigger: el, start: "top bottom", end: "bottom top", scrub: 0.6 },
      },
    );
  });
}

/**
 * Етапи сеансу: на десктопі секція пінується і чотири кроки їдуть
 * горизонтально; на мобільному — звичайний вертикальний список.
 */
function initProcessTrack() {
  const section = document.querySelector<HTMLElement>("[data-process]");
  const track = document.querySelector<HTMLElement>("[data-process-track]");
  const progress = document.querySelector<HTMLElement>("[data-process-progress]");
  if (!section || !track) return;

  const mm = gsap.matchMedia();

  mm.add("(min-width: 1024px) and (prefers-reduced-motion: no-preference)", () => {
    const distance = () => track.scrollWidth - window.innerWidth + 160;

    const tween = gsap.to(track, {
      x: () => -distance(),
      ease: "none",
      scrollTrigger: {
        trigger: section,
        start: "top top",
        end: () => `+=${distance()}`,
        pin: true,
        scrub: 0.8,
        invalidateOnRefresh: true,
        anticipatePin: 1,
        onUpdate: (self) => {
          if (progress) progress.style.transform = `scaleX(${self.progress})`;
        },
      },
    });

    return () => {
      tween.scrollTrigger?.kill();
      tween.kill();
      gsap.set(track, { clearProps: "transform" });
    };
  });
}

export function initMotion() {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  initHeader();

  if (reduced) {
    // Рух вимкнено користувачем — лишаємо статику, але контент має бути видимим
    document.documentElement.classList.add("motion-failed");
    return;
  }

  initIntro();
  initReveals();
  initCounters();
  initParallax();
  initProcessTrack();

  // Шрифти міняють висоту блоків — тригери треба перерахувати після їх підвантаження
  document.fonts?.ready.then(() => ScrollTrigger.refresh());
}
