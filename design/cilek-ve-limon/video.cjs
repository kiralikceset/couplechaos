const fs = require("fs"),
  { launch } = require("./qa.cjs");
fs.mkdirSync("frames", { recursive: true });
const fps = 24,
  n = 25 * fps;
(async () => {
  let b = await launch();
  try {
    async function run(start, stop) {
      let p = await b.newPage({
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 2,
      });
      p.on("pageerror", err => console.log(err.message));
      await p.goto(
        require("url").pathToFileURL(__dirname + "/index.html").href
      );
      await p.evaluate(async () => {
        await document.fonts.ready;
        await Promise.all([...document.images].map(e => e.decode()));
        let sprite = new Image();
        sprite.src = "items.png";
        await sprite.decode();
      });
      await p.addStyleTag({
        content:
          "html,body{background:var(--strawberry);overflow:hidden}section.screen{display:none;position:absolute;inset:0;} .screen .os,.bar{opacity:1}.screen{will-change:transform}",
      });
      await p.addScriptTag({ path: "motion.js" });
      for (let i = start; i < stop; i++) {
        let path = "frames/" + ("0000" + i).slice(-4) + ".jpg";
        await p.evaluate(t => window.frameAt(t), i / fps);
        await p.screenshot({ type: "jpeg", quality: 95, path, timeout: 10000 });
        if (i % 50 === 0) console.log(new Date().toTimeString(), i);
      }
      await p.close();
    }
    await Promise.all([run(0, 200), run(200, 400), run(400, n)]);
  } finally {
    await b.close();
  }
})();
