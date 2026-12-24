// The phone's back swipe, and the browser's back button, close whatever was opened last: a menu, a sheet, the page editor, then the book. Only on the bare shelf do they leave the app.
// The browser's history is kept exactly as deep as what is open. Nothing else has to know about it.
import { $ } from './util.js';
let ways = [], timer = 0, moving = 0, known = 0; const depth = () => history.state?.carrel || 0;
const open = () => ways.reduce((n, w) => n + w.count(), 0);
// Something opened: the history grows at once. Something closed: wait a moment, since another sheet often takes its place.
function settle() { clearTimeout(timer); if (!moving && open() > depth()) return match(); timer = setTimeout(match, 70); }
function match() {
  if (moving) return settle(); const want = open(), have = depth(); try {
    if (want > have) for (let i = have + 1; i <= want; i++) history.pushState({ carrel: known = i }, '');
    else if (want < have) { moving = setTimeout(() => { moving = 0; settle(); }, 600); known = want; history.go(want - have); }
    else known = have;
  } catch {}
}
function onpop() {
  if (moving) { clearTimeout(moving); moving = 0; return settle(); }
  // One step for each swipe, however much was opened that the history has not heard of yet
  const d = depth(), was = known; known = d; if (d < was) ways.find(w => w.count())?.back(); settle();
}
// Listed from the top of the pile down: how many steps each has open, and how to take one back
export function initNav(list, watched) {
  ways = list; addEventListener('popstate', onpop); const o = new MutationObserver(settle); for (const q of watched) o.observe($(q), { attributes: true, attributeFilter: ['hidden', 'data-at', 'data-deep'], childList: q === '#bench' }); settle();
}
