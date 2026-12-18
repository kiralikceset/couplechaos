function wiggle() {
  let state = 316814;
  const rng = () => (state = (state * 16807) % 2147483647) / 2147483647 - 0.5;
  const saved = new Map();
  for (let p of document.querySelectorAll(".art path")) {
    let d = p.getAttribute("d");
    if (saved.has(d)) {
      p.setAttribute("d", saved.get(d));
      continue;
    }
    let points = [],
      total = p.getTotalLength();
    for (let n = 0; n < total + 1.7; n += 1.7) {
      const a = p.getPointAtLength(Math.min(total, n));
      points.push(
        (n ? "L" : "M") +
          (a.x + rng() * 1.11).toFixed(2) +
          " " +
          (a.y + rng() * 1.11).toFixed(2)
      );
    }
    let res = points.join("");
    saved.set(d, res);
    p.setAttribute("d", res);
  }
}
wiggle();
