import { still } from '../engine.js';

const row = document.querySelector('.cards'), cards = [...row.children], areas = document.querySelector('.areas'), title = document.getElementById('shelf');
const arrows = [...document.querySelectorAll('.arrows button')], glide = still ? 'instant' : 'smooth';

/** An arrow is dimmed when there is nothing further that way. */
const ends = () => { const left = row.scrollLeft, most = row.scrollWidth - row.clientWidth; arrows[0].disabled = left < 8; arrows[1].disabled = left > most - 8; };
row.addEventListener('scroll', ends, { passive: true });
new ResizeObserver(ends).observe(row); ends();

// Moves by as many whole cards as fit.
for (const arrow of arrows) arrow.addEventListener('click', () => {
  const [a, b] = cards.filter((c) => !c.hidden), step = b ? b.offsetLeft - a.offsetLeft : row.clientWidth;
  row.scrollBy({ left: arrow.dataset.way * step * Math.max(1, Math.floor(row.clientWidth / step)), behavior: glide });
});

areas.addEventListener('click', (e) => {
  const picked = e.target.closest('button'); if (!picked || picked.getAttribute('aria-pressed') === 'true') return;
  for (const b of areas.querySelectorAll('button')) b.setAttribute('aria-pressed', b === picked);
  for (const c of cards) c.hidden = picked.value !== '' && c.dataset.area !== picked.value;
  title.textContent = picked.querySelector('span').textContent;
  row.scrollTo({ left: 0, behavior: 'instant' }); ends();
  if (!still) row.animate([{ opacity: 0, transform: 'translateX(4rem)' }, { opacity: 1, transform: 'none' }], { duration: 600, easing: 'cubic-bezier(0.28, 0.11, 0.32, 1)' });
});

// The poster you clicked morphs into the project page.
row.addEventListener('click', (e) => {
  const link = e.target.closest('a'), art = link?.querySelector('.poster'); if (!art) return;
  row.querySelectorAll('.poster').forEach((el) => { el.style.viewTransitionName = 'none'; });
  art.style.viewTransitionName = `poster-${link.getAttribute('href').slice(8, -5)}`;
});
