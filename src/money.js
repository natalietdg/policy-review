// Money in a change: the amounts a reworded sentence moves, read from its old and new text ("RM 40" → "RM 60").
// Only amounts with a currency in front count; a bare number could be days, seats or a version.
const AMOUNT = /(RM|MYR|SGD|S\$|USD|US\$|EUR|GBP|\$|€|£)\s?(\d{1,3}(?:,\d{3})+|\d+)(\.\d+)?/g;
const amountsIn = (text) => [...String(text ?? '').matchAll(AMOUNT)].map((m) => ({ currency: m[1], value: Number(`${m[2].replace(/,/g, '')}${m[3] ?? ''}`), shown: m[0] }));

// One line per amount that moved, in sentence order. Amounts pair by position, and only when both sentences hold the
// same number of amounts in the same currencies; anything else is left for the reader, never guessed.
export function moneyMoves(changes) {
  const out = [];
  for (const c of changes) {
    if (!c.oldText || !c.newText) continue;
    const was = amountsIn(c.oldText);
    const now = amountsIn(c.newText);
    if (!was.length || was.length !== now.length || was.some((a, i) => a.currency !== now[i].currency)) continue;
    was.forEach((a, i) => {
      if (a.value === now[i].value) return;
      const pct = a.value ? Math.round(((now[i].value - a.value) / a.value) * 100) : null;
      out.push(`${a.shown} → ${now[i].shown}${pct === null ? '' : ` (${pct > 0 ? '+' : ''}${pct}%)`}`);
    });
  }
  return out;
}
