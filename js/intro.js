/**
 * =============================================================================
 * HAPPY ELECTRONICS — LIVE INTRO ANIMATION OVERLAY (HOMEPAGE)
 * =============================================================================
 * - Displays a slow-medium typewriter animation: "Welcome To HappyElectronic Shop"
 * - Smooth dual-row sliding showcase of items in the background
 * - Reveals the live homepage cleanly once the writing animation finishes
 * - Runs once per browser session (sessionStorage) so internal navigation stays fast
 * - Respects prefers-reduced-motion and provides a subtle Skip button
 */

(() => {
  "use strict";

  const SESSION_KEY = "he_intro_seen_v1";
  const FULL_TEXT = "Welcome To HappyElectronic Shop";
  const HIGHLIGHT_START = FULL_TEXT.indexOf("HappyElectronic");
  const HIGHLIGHT_END = HIGHLIGHT_START + "HappyElectronic".length;

  const ROW_ONE_IMAGES = [
    "assets/images/ac-split.jpg",
    "assets/images/fridge-side-by-side.jpg",
    "assets/images/washer-front-load.jpg",
    "assets/images/acc-stabilizer.jpg",
    "assets/images/ac-window.jpg",
    "assets/images/cooler-desert.jpg"
  ];

  const ROW_TWO_IMAGES = [
    "assets/images/acc-extension.jpg",
    "assets/images/fridge-double-door.jpg",
    "assets/images/washer-top-load.jpg",
    "assets/images/ac-heavy-duty.jpg",
    "assets/images/fridge-single-door.jpg",
    "assets/images/washer-semi-auto.jpg"
  ];

  function shouldSkip() {
    try {
      if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        return true;
      }
      // Allow replaying via ?intro=1 if desired
      if (new URLSearchParams(window.location.search).get("intro") === "1") {
        return false;
      }
      return sessionStorage.getItem(SESSION_KEY) === "1";
    } catch {
      return false;
    }
  }

  function markSeen() {
    try { sessionStorage.setItem(SESSION_KEY, "1"); } catch {}
  }

  function buildTrack(images) {
    const doubled = [...images, ...images];
    return doubled
      .map((src) => `<div class="he-intro__tile"><img src="${src}" alt="" loading="eager" /></div>`)
      .join("");
  }

  function renderTypedText(count) {
    const before = FULL_TEXT.slice(0, Math.min(count, HIGHLIGHT_START));
    const mid =
      count > HIGHLIGHT_START
        ? FULL_TEXT.slice(HIGHLIGHT_START, Math.min(count, HIGHLIGHT_END))
        : "";
    const after = count > HIGHLIGHT_END ? FULL_TEXT.slice(HIGHLIGHT_END, count) : "";
    return `${before}${mid ? `<span class="he-intro__accent">${mid}</span>` : ""}${after}`;
  }

  function startIntro() {
    if (shouldSkip()) return;

    const overlay = document.createElement("div");
    overlay.className = "he-intro";
    overlay.id = "heIntroOverlay";
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-label", "Welcome To HappyElectronic Shop");

    overlay.innerHTML = `
      <div class="he-intro__bg" aria-hidden="true">
        <div class="he-intro__row he-intro__row--left">
          <div class="he-intro__track">${buildTrack(ROW_ONE_IMAGES)}</div>
        </div>
        <div class="he-intro__row he-intro__row--right">
          <div class="he-intro__track">${buildTrack(ROW_TWO_IMAGES)}</div>
        </div>
      </div>

      <div class="he-intro__scrim" aria-hidden="true"></div>
      <div class="he-intro__glow he-intro__glow--one" aria-hidden="true"></div>
      <div class="he-intro__glow he-intro__glow--two" aria-hidden="true"></div>

      <div class="he-intro__center">
        <div class="he-intro__logo">
          <svg viewBox="0 0 48 48" width="60" height="60" aria-hidden="true">
            <defs>
              <linearGradient id="heIntroLogoGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stop-color="#0f2f5f" />
                <stop offset="100%" stop-color="#0ea5e9" />
              </linearGradient>
            </defs>
            <rect x="2" y="2" width="44" height="44" rx="13" fill="url(#heIntroLogoGrad)" />
            <path d="M26 11L15 26h8l-1 11 11-15h-8l1-11z" fill="#38bdf8" />
            <path d="M13 33c3.2 4.2 7.2 6 11 6s7.8-1.8 11-6" fill="none" stroke="#ffffff" stroke-width="2.6" stroke-linecap="round" />
          </svg>
        </div>

        <div class="he-intro__pill">Palanpur, Gujarat &bull; Electronics &amp; Electricals</div>

        <h1 class="he-intro__title">
          <span id="heIntroTyped"></span><span class="he-intro__cursor" aria-hidden="true"></span>
        </h1>

        <div class="he-intro__progress" aria-hidden="true">
          <div class="he-intro__progress-bar" id="heIntroProgress"></div>
        </div>
      </div>

      <button type="button" class="he-intro__skip" id="heIntroSkipBtn">
        Skip Intro &rarr;
      </button>
    `;

    document.body.appendChild(overlay);
    document.body.classList.add("he-intro-lock");

    const typedEl = overlay.querySelector("#heIntroTyped");
    const progressEl = overlay.querySelector("#heIntroProgress");
    const skipBtn = overlay.querySelector("#heIntroSkipBtn");

    let index = 0;
    let closed = false;
    let stepTimer = null;
    let closeTimer = null;

    const finishIntro = () => {
      if (closed) return;
      closed = true;
      markSeen();
      if (stepTimer) window.clearTimeout(stepTimer);
      if (closeTimer) window.clearTimeout(closeTimer);
      overlay.classList.add("is-leaving");
      document.body.classList.remove("he-intro-lock");
      window.setTimeout(() => {
        overlay.remove();
      }, 760);
    };

    skipBtn.addEventListener("click", finishIntro);

    const CHAR_DELAY_MS = 92; // Smooth slow-medium typing speed
    const HOLD_AFTER_MS = 950; // Brief graceful pause after completing sentence

    const tick = () => {
      if (closed) return;
      index += 1;
      typedEl.innerHTML = renderTypedText(index);
      const pct = Math.min(100, Math.round((index / FULL_TEXT.length) * 100));
      progressEl.style.width = `${pct}%`;

      if (index < FULL_TEXT.length) {
        // Gentle micro-pause after spaces for natural human-like writing rhythm
        const ch = FULL_TEXT[index - 1];
        const delay = ch === " " ? CHAR_DELAY_MS + 40 : CHAR_DELAY_MS;
        stepTimer = window.setTimeout(tick, delay);
      } else {
        overlay.classList.add("is-typed");
        closeTimer = window.setTimeout(finishIntro, HOLD_AFTER_MS);
      }
    };

    // Start typing right after soft entrance fade
    stepTimer = window.setTimeout(tick, 320);
  }

  startIntro();
})();
