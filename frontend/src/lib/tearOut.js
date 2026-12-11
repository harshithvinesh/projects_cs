// Tear-out delete: the row is torn out along a ragged edge, crumples into a paper ball that drops
// off the screen, and the gap closes. Styles in src/components/ui/tearOut.css.

const rand = (a, b) => a + Math.random() * (b - a);

/** A clip-path polygon with a torn edge along the top and bottom of a strip. */
export function jaggedClip(random = rand) {
  const top = [];
  const bottom = [];
  for (let x = 0; x <= 100; x += 4) {
    top.push(`${x}% ${random(0, 5).toFixed(1)}px`);
    bottom.push(`${100 - x}% calc(100% - ${random(0, 5).toFixed(1)}px)`);
  }
  return `polygon(${top.join(',')},${bottom.join(',')})`;
}

/**
 * Tear `row` out of the page. With `animate` false it resolves at once. Otherwise a copy of the row
 * becomes the scrap and the row itself collapses; resolves once the gap has closed (about 0.7 s),
 * while the ball keeps falling on its own.
 */
export function tearOut(row, { animate = true } = {}) {
  if (!animate || !row?.animate) return Promise.resolve();
  const r = row.getBoundingClientRect();
  const scrap = row.cloneNode(true);
  scrap.classList.add('tear-scrap');
  scrap.setAttribute('aria-hidden', 'true');
  Object.assign(scrap.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`, clipPath: jaggedClip() });
  document.body.append(scrap);
  row.style.visibility = 'hidden';

  const closed = row
    .animate(
      [{ height: `${r.height}px` }, { height: '0px', paddingTop: '0px', paddingBottom: '0px', borderBottomWidth: '0px' }],
      { duration: 380, delay: 320, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'forwards' },
    )
    .finished.catch(() => {});

  (async () => {
    await scrap.animate([{ transform: 'none' }, { transform: 'translateY(-10px) rotate(-1.6deg)' }], { duration: 200, easing: 'ease-out', fill: 'forwards' }).finished;
    scrap.style.clipPath = 'none';
    scrap.classList.add('tear-scrap--ball');
    const s = 34;
    const cx = r.left + r.width * 0.62 - s / 2;
    const cy = r.top + r.height / 2 - s / 2;
    await scrap.animate(
      [
        { left: `${r.left}px`, top: `${r.top - 10}px`, width: `${r.width}px`, height: `${r.height}px`, borderRadius: '3px', transform: 'rotate(-1.6deg)' },
        { left: `${cx + 20}px`, top: `${cy - 6}px`, width: `${s * 2.2}px`, height: `${s * 1.2}px`, borderRadius: '30%', transform: 'rotate(60deg)', offset: 0.55 },
        { left: `${cx}px`, top: `${cy}px`, width: `${s}px`, height: `${s}px`, borderRadius: '46% 54% 50% 48%', transform: 'rotate(170deg)' },
      ],
      { duration: 420, easing: 'cubic-bezier(.5,0,.3,1)', fill: 'forwards' },
    ).finished;
    const fall = window.innerHeight - cy + 60;
    await scrap.animate(
      [
        { transform: 'translate(0,0) rotate(170deg)' },
        { transform: 'translate(16px,-26px) rotate(240deg)', offset: 0.18, easing: 'cubic-bezier(.5,0,1,.6)' },
        { transform: `translate(70px,${fall}px) rotate(560deg)` },
      ],
      { duration: 900, fill: 'forwards' },
    ).finished;
  })()
    .catch(() => {})
    .finally(() => scrap.remove());

  return closed;
}
