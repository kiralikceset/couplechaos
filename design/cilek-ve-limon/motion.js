const sequence = [
  ["home", 2.5],
  ["host", 2],
  ["waiting", 1.5],
  ["clue", 2.5],
  ["read", 1.5],
  ["draw", 4],
  ["watch", 1.5],
  ["judge", 2],
  ["result", 3.5],
  ["album", 2],
  ["welcome", 2],
];
let duration = 0;
for (const [i, row] of sequence.entries()) {
  let el = document.getElementById(row[0]);
  el.style.zIndex = i + 1;
  row.push(duration, el);
  duration += row[1];
}
const clamp = x => Math.max(0, Math.min(1, x)),
  out = x => 1 - Math.pow(1 - clamp(x), 3),
  smooth = x => clamp(x) ** 2 * (3 - 2 * clamp(x)),
  pop = x => 1 - (1 - clamp(x)) ** 2 * (1 - 2.54 * clamp(x)),
  tr = (el, sty) => (el.style.transform = sty);
let entered = new Set();
window.frameAt = time => {
  let ix = sequence.findLastIndex(r => r[2] <= time);
  for (let i = 0; i < sequence.length; i++) {
    let [id, len, offset, el] = sequence[i],
      t = time - offset;
    const on = i === ix || (i === ix - 1 && time - sequence[ix][2] < 0.375);
    el.style.display = on ? "flex" : "none";
    if (!on) continue;
    const q = s => el.querySelector(s),
      all = s => [...el.querySelectorAll(s)];
    const lift = (e, d, z = 28, scale = 0.95, span = 0.38) => {
      let r = (t - d) / span;
      tr(
        e,
        "translateY(" +
          (1 - out(r)) * z +
          "px) scale(" +
          (scale + (1 - scale) * pop(r)) +
          ")"
      );
      e.style.opacity = out(r * 1.65);
    };
    const stack = (
      s,
      delay = 0.1,
      interval = 0.055,
      z = 25,
      scale = 0.96,
      span = 0.39
    ) =>
      all(s).forEach((e, j) => lift(e, delay + interval * j, z, scale, span));
    const punch = (s, sec) => {
      let v = 0.053 * Math.sin(Math.PI * clamp((t - sec) / 0.19));
      tr(q(s), "scale(" + (1 - v) + ")");
    };
    const settle = out(t / 0.36);
    el.style.transform = "none";
    el.style.opacity = 1;
    el.style.clipPath = "none";
    if (i === ix && i !== 0) {
      if (["judge", "welcome", "clue"].includes(id))
        el.style.clipPath = "circle(" + settle * 115 + "% at 50% 55%)";
      else if (["watch", "read", "result"].includes(id)) {
        el.style.opacity = smooth(t / 0.22);
        el.style.transform = "translateY(" + (1 - settle) * 38 + "px)";
      } else el.style.transform = "translateX(" + (1 - settle) * 100 + "%)";
    } else if (i < ix) {
      let r = out((time - sequence[ix][2]) / 0.36);
      el.style.transform =
        "scale(" + (1 - 0.027 * r) + ") translateX(" + -3 * r + "%)";
      el.style.filter = "brightness(" + (1 - r * 0.12) + ")";
    }
    for (let [j, star] of all(".glint").entries()) {
      tr(star, "scale(" + (1 + 0.26 * Math.sin((j + 1) * 1.7 + t * 4.5)) + ")");
    }
    for (let [j, dot] of all(".dots i").entries())
      tr(dot, "translateY(" + -2.8 * Math.sin(j * 1.6 + 8 * t) + "px)");
    for (let s of all(".scribble path")) {
      s.setAttribute("pathLength", "1");
      s.style.strokeDasharray = out((t - 0.3) / 0.54) + " 1";
    }
    if (id === "home") {
      stack(
        "header,.homeTitle,.feature,.modes .card,.day,.dock",
        -0.1,
        0.058,
        36,
        0.95,
        0.5
      );
      stack(".heroArt", 0.05, 0, 18, 0.73, 0.53);
      if (t > 1.9) punch(".feature .gold", 2.32);
    }
    if (id === "host") {
      stack(".topics button", 0.12, 0.037, 19, 0.86);
      stack(".premiumrow,.wager,.gold,.two", 0.37, 0.054);
      q(".topics .chosen").style.outlineWidth =
        3 * pop((t - 0.72) / 0.25) + "px";
      stack(".topics .check", 0.78, 0, 4, 0.15, 0.28);
      if (t > 1.6) punch(".gold", 1.83);
    }
    if (id === "waiting") {
      stack(".await,.ticket,.betnote,.gold,.btn:not(.gold)", 0.1, 0.047);
      stack(".code b", 0.25, 0.064, 9, 0.7, 0.28);
    }
    if (id === "read" || id === "clue") {
      stack(
        ".phase,.secret,.readyNote,.readhero,.cluegroup>.row,.typing,.waitbar,.ready,.compose",
        0.08,
        0.031,
        16
      );
      stack(
        ".bubble",
        id === "clue" ? 0.67 : 0.27,
        id === "clue" ? 0.55 : 0.23,
        17,
        0.8,
        0.32
      );
      if (id === "read")
        q(".track i").style.width = 42 + 58 * clamp(t / 1.5) + "%";
      if (id === "clue") punch(".gold", len - 0.17);
    }
    if (id === "draw" || id === "watch") {
      stack(
        ".phase,.from,.word,.board,.current,.pens,.guess,.ready,.compose",
        0.06,
        0.023,
        17,
        0.99,
        0.36
      );
      stack(".hints span", 0.15, 0.067, 10, 0.85, 0.3);
      stack(".answers button", 0.22, 0.047, 13, 0.91, 0.38);
      if (id === "draw") {
        const paths = all(".art path"),
          lengths = paths.map(p => p.getTotalLength()),
          total = lengths.reduce((a, b) => a + b, 0);
        let until = clamp((t - 0.43) / 2.82) * total;
        paths.forEach((path, k) => {
          let f = clamp(until / lengths[k]);
          path.style.strokeDasharray = f + " 2";
          path.style.opacity = f > 0 ? 1 : 0;
          until -= lengths[k];
        });
        const sel = q(".answers button:nth-child(2)");
        sel.classList.toggle("sel", t > 2.68);
        sel.querySelector("svg").style.display = t > 2.68 ? "block" : "none";
        if (t > 2.6) punch(".answers button:nth-child(2)", 2.62);
        punch(".gold", len - 0.175);
      } else stack(".current b", 0.38, 0, 9, 0.8, 0.3);
    }
    if (id === "judge") {
      stack(".judgeHead,.artwork", 0.11, 0.06, 28, 0.94, 0.42);
      stack(".steps>.row", 0.31, 0.44, 8, 0.98, 0.36);
      tr(q(".steps .row:last-child svg"), "rotate(" + t * 380 + "deg)");
    }
    if (id === "result") {
      stack(
        ".head,.resultTitle h1,.entry,.answerTag,.betinfo,.endrow",
        0.08,
        0.105,
        18,
        0.95,
        0.4
      );
      stack(".response .muse", 0.38, 0, 11, 0.65, 0.42);
      let f = out((t - 0.42) / 0.95),
        ring = q(".ring");
      ring.querySelector("b").textContent = Math.round(94 * f);
      ring
        .querySelector(".arc")
        .setAttribute("stroke-dasharray", 94 * f + " 100");
      tr(
        ring,
        "scale(" +
          (1 + 0.1 * Math.sin(Math.PI * clamp((t - 1.22) / 0.32))) +
          ")"
      );
      q(".response .hand").style.clipPath =
        "inset(0 " + (1 - out((t - 0.72) / 0.66)) * 100 + "% 0 0)";
      for (let [j, w] of all(".wave i").entries()) {
        tr(w, "scaleY(" + (0.8 + 0.45 * Math.sin(t * 12 + 2 * j)) + ")");
      }
    }
    if (id === "album") {
      stack(
        ".albumTitle,.movie,.albumSub,.print,.dock",
        0.09,
        0.071,
        22,
        0.92,
        0.42
      );
    }
    if (id === "welcome") {
      stack(
        ".titleMark,.splash .halo,.splash>div:last-child,.gold,.btn:not(.gold)",
        0.12,
        0.094,
        24,
        0.9,
        0.44
      );
    }
  }
};
