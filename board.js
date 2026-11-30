// Drawing boards as HTML. A move list is [[row, col], ...] with X first.

/**
 * @param {Array} moves        moves to draw, X first
 * @param {Object} opts
 *   rows, cols    board size (default 5x5)
 *   small         smaller cells, no move numbers (for tutorial pictures)
 *   newest        indices of moves to outline as "new"
 *   pending       indices of moves to draw hidden (revealed later by animation)
 *   highlight     list of [r, c] squares to shade (e.g. a winning line)
 *   id            element id
 */
function boardHTML(moves, opts = {}) {
  const rows = opts.rows || 5, cols = opts.cols || 5;
  const cells = {};
  moves.forEach(([r, c], i) => { cells[`${r},${c}`] = i; });
  const hi = new Set((opts.highlight || []).map(([r, c]) => `${r},${c}`));
  let html = `<div class="board${opts.small ? " small" : ""}" ${opts.id ? `id="${opts.id}"` : ""}
                style="--rows:${rows};--cols:${cols}">`;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const i = cells[`${r},${c}`];
      const classes = ["cell"];
      if (hi.has(`${r},${c}`)) classes.push("win-line");
      let inner = "";
      if (i !== undefined) {
        const p = i % 2 === 0 ? "X" : "O";
        classes.push(`piece-${p}`);
        if ((opts.newest || []).includes(i)) classes.push("newest");
        if ((opts.pending || []).includes(i)) classes.push("pending");
        inner = `${p}<span class="num">${i + 1}</span>`;
      }
      html += `<div class="${classes.join(" ")}" data-move="${i ?? ""}">${inner}</div>`;
    }
  }
  return html + "</div>";
}

/** Build a move list from explicit X and O squares (for tutorial pictures). */
function interleave(xs, os) {
  const out = [];
  for (let i = 0; i < Math.max(xs.length, os.length); i++) {
    if (i < xs.length) out.push(xs[i]);
    if (i < os.length) out.push(os[i]);
  }
  return out;
}
