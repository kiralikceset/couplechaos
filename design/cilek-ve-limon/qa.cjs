const { chromium } = require("playwright"),
  fs = require("fs");
const launch = () =>
  chromium.launch({
    headless: true,
    ...(process.env.CHROMIUM_PATH
      ? { executablePath: process.env.CHROMIUM_PATH }
      : {}),
  });
const go = async (w = 390, scale = 2) => {
  let browser = await launch();
  let p = await browser.newPage({
    viewport: { width: w, height: w === 390 ? 844 : 740 },
    deviceScaleFactor: scale,
  });
  p.on("pageerror", e => console.log(e.message));
  await p.goto(require("url").pathToFileURL(__dirname + "/index.html").href);
  await p.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.images].map(e => e.decode()));
    let sprite = new Image();
    sprite.src = "items.png";
    await sprite.decode();
  });
  return { browser, p };
};
module.exports = { go, launch };
if (require.main === module)
  (async () => {
    let sm = process.env.SMALL,
      dir = sm ? "small" : "proof",
      { browser, p } = await go(sm ? 360 : 390);
    try {
      fs.mkdirSync(dir, { recursive: true });
      const ids = await p
        .locator("section.screen")
        .evaluateAll(a => a.map(s => s.id));
      for (let id of process.argv.length > 2 ? process.argv.slice(2) : ids) {
        const t = p.locator("#" + id);
        const bad = await t.evaluate(s => {
          let r = s.getBoundingClientRect();
          return [...s.querySelectorAll("*")].flatMap(el => {
            let b = el.getBoundingClientRect();
            return (el.localName === "button" ||
              (el.children.length === 0 &&
                el.textContent.trim() &&
                el.namespaceURI.includes("xhtml"))) &&
              (b.left < r.left - 0.5 ||
                b.right > r.right + 0.5 ||
                b.bottom > r.bottom - 20 ||
                b.top < r.top ||
                (el.clientWidth && el.scrollWidth > el.clientWidth + 3))
              ? [
                  el.localName +
                    "." +
                    el.className +
                    " " +
                    el.textContent.slice(0, 24) +
                    " " +
                    Math.round(b.bottom - r.top),
                ]
              : [];
          });
        });
        if (bad.length) console.log(id, bad);
        await t.screenshot({ path: dir + "/" + id + ".png", timeout: 10000 });
      }
      if (!sm && process.argv.length === 2)
        fs.writeFileSync("pages.json", JSON.stringify(ids));
      console.log(ids.join(" "));
    } finally {
      await browser.close();
    }
  })();
