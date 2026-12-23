// Home page project cards: one dot per card, lit while that card is in view,
// mouse dragging (touch and trackpads scroll natively), and a step to the next
// card every 4 seconds that pauses while the pointer or keyboard focus is on it.
// Clicking a card that only peeks in at the edge scrolls it into view instead of opening it.

const ROTATE_MS = 4000;

document.querySelectorAll("[data-carousel]").forEach((track) => {
  const cards = [...track.children];
  const dotsBox = track.parentElement.querySelector("[data-carousel-dots]");
  if (cards.length < 2 || !dotsBox) return;

  // Where the page column starts and ends inside the track (the track bleeds into the margins).
  const column = () => {
    const rect = track.getBoundingClientRect();
    const pad = parseFloat(getComputedStyle(track).paddingLeft) || 0;
    return { left: rect.left + pad, right: rect.right - pad };
  };

  // Scroll so card i starts at the left edge of the column.
  const goTo = (i) => {
    const offset = cards[i].getBoundingClientRect().left - column().left;
    track.scrollBy({ left: offset, behavior: "smooth" });
  };

  const dots = cards.map((card, i) => {
    const dot = document.createElement("button");
    dot.type = "button";
    const title = card.querySelector("h3")?.textContent.trim() || `Project ${i + 1}`;
    dot.setAttribute("aria-label", `Show ${title}`);
    dot.addEventListener("click", () => { goTo(i); restart(); });
    dotsBox.append(dot);
    return dot;
  });

  // A card counts as in view when its middle is inside the column.
  const inView = () => {
    const { left, right } = column();
    return cards.map((card) => {
      const r = card.getBoundingClientRect();
      const mid = r.left + r.width / 2;
      return mid > left && mid < right;
    });
  };

  const paint = () => {
    inView().forEach((lit, i) => {
      dots[i].classList.toggle("is-lit", lit);
      dots[i].setAttribute("aria-current", lit ? "true" : "false");
    });
  };
  let frame = 0;
  const schedulePaint = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(paint); };
  track.addEventListener("scroll", schedulePaint, { passive: true });
  window.addEventListener("resize", schedulePaint);
  paint();

  // Next step: one card to the right, or back to the first card at the end.
  const next = () => {
    const atEnd = track.scrollLeft >= track.scrollWidth - track.clientWidth - 2;
    if (atEnd) { track.scrollTo({ left: 0, behavior: "smooth" }); return; }
    const first = inView().indexOf(true);
    goTo(Math.min(first + 1, cards.length - 1));
  };

  // Rotation, paused while hovered, focused, dragged, or the tab is hidden.
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let timer = 0;
  let paused = false;
  function restart() {
    clearInterval(timer);
    if (reduceMotion) return;
    timer = setInterval(() => {
      if (!paused && !document.hidden) next();
    }, ROTATE_MS);
  }
  const area = track.parentElement;
  area.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") paused = true; });
  area.addEventListener("pointerleave", () => { paused = false; restart(); });
  area.addEventListener("focusin", () => { paused = true; });
  area.addEventListener("focusout", () => { paused = false; restart(); });
  track.addEventListener("touchstart", restart, { passive: true });
  track.addEventListener("wheel", restart, { passive: true });
  restart();

  // Mouse dragging. A drag longer than a few pixels does not count as a click on a card.
  let startX = 0;
  let startScroll = 0;
  let down = false;
  let dragged = false;
  track.addEventListener("pointerdown", (e) => {
    if (e.pointerType !== "mouse" || e.button !== 0) return;
    down = true;
    dragged = false;
    startX = e.clientX;
    startScroll = track.scrollLeft;
  });
  track.addEventListener("pointermove", (e) => {
    if (!down) return;
    const dx = e.clientX - startX;
    if (!dragged && Math.abs(dx) > 5) {
      dragged = true;
      track.classList.add("is-dragging");
      track.setPointerCapture(e.pointerId);
    }
    if (dragged) track.scrollLeft = startScroll - dx;
  });
  const endDrag = () => {
    if (!down) return;
    down = false;
    if (!dragged) return;
    // Snap to the card nearest the column's left edge.
    const { left } = column();
    let nearest = 0;
    cards.forEach((card, i) => {
      if (Math.abs(card.getBoundingClientRect().left - left) <
          Math.abs(cards[nearest].getBoundingClientRect().left - left)) nearest = i;
    });
    const target = track.scrollLeft + cards[nearest].getBoundingClientRect().left - left;
    track.classList.remove("is-dragging");
    track.scrollTo({ left: target, behavior: "smooth" });
    restart();
  };
  track.addEventListener("pointerup", endDrag);
  track.addEventListener("pointercancel", endDrag);
  track.addEventListener("click", (e) => {
    if (dragged) { e.preventDefault(); e.stopPropagation(); dragged = false; return; }
    const i = cards.indexOf(e.target.closest("[data-carousel] > *"));
    if (i >= 0 && !inView()[i]) {
      e.preventDefault();
      e.stopPropagation();
      goTo(i);
      restart();
    }
  }, true);
});
