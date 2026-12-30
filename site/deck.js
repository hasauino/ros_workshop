for (const deck of document.querySelectorAll('.deck')) {
  const count = Number(deck.dataset.count);
  const texts = JSON.parse(deck.querySelector('script').textContent);
  const img = deck.querySelector('img');
  const range = deck.querySelector('input');
  const output = deck.querySelector('output');
  const buttons = Object.fromEntries([...deck.querySelectorAll('[data-go]')].map((b) => [b.dataset.go, b]));
  const src = (n) => `slides/${n}.webp`;
  let current = 1;

  function show(n, updateHash = true) {
    current = Math.min(count, Math.max(1, n));
    img.src = src(current);
    img.alt = `Slide ${current}: ${texts[current - 1]}`;
    range.value = current;
    output.textContent = `${current} / ${count}`;
    buttons.prev.disabled = current === 1;
    buttons.next.disabled = current === count;
    for (const n of [current + 1, current - 1]) if (n >= 1 && n <= count) new Image().src = src(n);
    if (updateHash) history.replaceState(null, '', `#slide-${current}`);
  }

  buttons.prev.addEventListener('click', () => show(current - 1));
  buttons.next.addEventListener('click', () => show(current + 1));
  range.addEventListener('input', () => show(Number(range.value)));
  if (deck.requestFullscreen) {
    buttons.full.addEventListener('click', () =>
      document.fullscreenElement ? document.exitFullscreen() : deck.requestFullscreen());
  } else {
    buttons.full.hidden = true;
  }
  img.addEventListener('click', (e) => {
    const { left, width } = img.getBoundingClientRect();
    show(current + (e.clientX < left + width / 3 ? -1 : 1));
  });
  deck.addEventListener('keydown', (e) => {
    if (e.target === range || e.altKey || e.ctrlKey || e.metaKey) return;
    const to = { ArrowRight: current + 1, PageDown: current + 1, ArrowLeft: current - 1, PageUp: current - 1, Home: 1, End: count }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    show(to);
  });

  deck.querySelector('.controls').hidden = false;
  const fromHash = location.hash.match(/^#slide-(\d+)$/);
  show(fromHash ? Number(fromHash[1]) : 1, false);
  if (fromHash) deck.scrollIntoView();
}

// Open a collapsed file when something links to it.
function openTarget() {
  const target = document.getElementById(location.hash.slice(1));
  if (target?.matches('details')) {
    target.open = true;
    target.scrollIntoView();
  }
}
addEventListener('hashchange', openTarget);
openTarget();
