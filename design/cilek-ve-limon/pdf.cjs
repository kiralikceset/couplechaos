const { go } = require("./qa.cjs"),
  fs = require("fs");
(async () => {
  const { p, browser } = await go();
  try {
    await p.emulateMedia({ media: "print" });
    const links = await p.evaluate(() => {
      let out = [];
      function add(name, sel, to, num = 0) {
        const s = document.getElementById(name);
        const el = s.querySelectorAll(sel)[num];
        if (!el) throw Error(name + " " + sel);
        const r = el.getBoundingClientRect(),
          t = s.getBoundingClientRect();
        out.push([
          name,
          [r.left - t.left, r.top - t.top, r.right - t.left, r.bottom - t.top],
          to,
        ]);
      }
      const pages = [...document.querySelectorAll(".screen")].map(s => s.id);
      for (let [i, name] of pages.entries()) {
        let section = document.getElementById(name);
        if (section.querySelector(".head .round"))
          add(
            name,
            ".head .round",
            {
              how: "welcome",
              bet: "host",
              waiting: "host",
              result: "home",
              miss: "home",
              store: "home",
              badges: "profile",
            }[name] || "home"
          );
        if (section.querySelector("nav.dock"))
          ["home", "album", "ranking", "profile"].forEach((d, i) =>
            add(name, "nav.dock button", d, i)
          );
        if (section.querySelector(".head .avatar"))
          add(name, ".head .avatar", "profile");
        if (section.querySelector(".head .coin"))
          add(name, ".head .coin", "store");
      }
      add("welcome", ".gold", "home");
      add("welcome", ".btn", "how", 1);
      add("how", ".gold", "home");
      add("home", "header .avatar", "profile");
      add("home", "header .coin", "badges");
      add("home", "header .coin", "store", 1);
      add("home", "header .round", "premium");
      add("home", ".feature", "host");
      add("home", ".modes>.card", "together");
      add("home", ".modes>.card", "solo", 1);
      add("home", ".day", "daily");
      add("host", ".wager", "bet");
      for (let n of ["solo", "host"]) {
        add(n, ".premiumrow", "premium");
        add(
          n,
          ".premiumrow + .btn.gold, .btn.gold",
          n === "solo" ? "draw" : "waiting"
        );
      }
      add("bet", ".gold", "host");
      add("bet", ".tabs button", "premium", 1);
      add("waiting", ".gold", "clue");
      add("waiting", ".ticket", "clue");
      add("clue", ".gold", "watch");
      add("read", ".waitbar", "draw");
      add("draw", ".gold", "judge");
      add("watch", ".board", "judge");
      add("judge", ".steps", "result");
      for (let name of ["result", "miss"]) add(name, ".gold", "host");
      add("result", ".betinfo", "miss");
      add("daily", ".gold", "waiting");
      add("daily", ".head .round", "ranking", 1);
      add("ranking", ".gold", "daily");
      add("album", ".print", "result");
      add("album", ".print", "miss", 1);
      add("album", ".movie", "premium");
      add("profile", ".upgrade", "premium");
      add("profile", ".prefs .row", "album");
      add("profile", ".prefs .row", "badges", 1);
      return [...new Set(out.map(a => JSON.stringify(a)))].map(x =>
        JSON.parse(x)
      );
    });
    fs.writeFileSync("nav.json", JSON.stringify(links));
    await p.pdf({
      preferCSSPageSize: true,
      path: "pages.pdf",
      printBackground: true,
      tagged: true,
    });
  } finally {
    await browser.close();
  }
})();
