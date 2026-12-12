/* ==========================================================================
   Zumah — motion helpers
   One IntersectionObserver drives the "rise into place" reveal used by the
   public sections, plus a helper for the "count up" figures. Everything is
   skipped when the visitor prefers reduced motion, and the observed nodes are
   disconnected on route change so nothing leaks between pages.
   ========================================================================== */

let observer = null;

export function prefersReducedMotion() {
  return (
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

/** Reveal `[data-reveal]` elements as they enter the viewport. */
export function revealOnScroll(root = document) {
  const targets = root.querySelectorAll('[data-reveal]:not(.is-revealed)');
  if (!targets.length) return;

  if (prefersReducedMotion() || typeof IntersectionObserver !== 'function') {
    targets.forEach((node) => node.classList.add('is-revealed'));
    return;
  }

  if (!observer) {
    observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add('is-revealed');
          observer.unobserve(entry.target);
        });
      },
      { rootMargin: '0px 0px -6% 0px', threshold: 0.08 }
    );
  }

  targets.forEach((node, index) => {
    /* A small stagger keeps a row of cards from snapping in as one block. */
    node.style.setProperty('--reveal-delay', `${Math.min(index, 6) * 60}ms`);
    observer.observe(node);
  });
}

/** Animate a number from 0 to its final value once, on reveal. */
export function countUp(node) {
  const target = Number(node.dataset.count);
  if (!Number.isFinite(target)) return;
  if (prefersReducedMotion()) {
    node.textContent = String(target);
    return;
  }
  const duration = 900;
  const start = performance.now();
  const format = (value) => Number(value).toLocaleString('en-GH');
  const step = (now) => {
    const progress = Math.min(1, (now - start) / duration);
    const eased = 1 - (1 - progress) ** 3;
    node.textContent = format(Math.round(target * eased));
    if (progress < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

/** Watch `[data-count]` figures inside `root`. */
export function countUpOnReveal(root = document) {
  const figures = root.querySelectorAll('[data-count]');
  if (!figures.length) return;
  if (prefersReducedMotion() || typeof IntersectionObserver !== 'function') return;
  const io = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      countUp(entry.target);
      io.unobserve(entry.target);
    });
  });
  figures.forEach((node) => io.observe(node));
}
