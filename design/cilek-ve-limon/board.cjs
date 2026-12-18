const { go } = require("./qa.cjs"),
  fs = require("fs");
(async () => {
  const { p, browser } = await go();
  try {
    await p.setViewportSize({ width: 1350, height: 967 });
    await p.evaluate(() => {
      const s = ["home", "draw", "result"].map(id =>
        document.getElementById(id)
      );
      document.body.replaceChildren(...s);
    });
    await p.addStyleTag({
      content: `
body{display:flex;align-items:center;justify-content:center;gap:42px;height:967px;overflow:hidden;background:radial-gradient(ellipse at 70% 80%,var(--blush),transparent 65%),var(--powder)}
.screen{border-radius:48px;box-shadow:0 0 0 7px var(--ink),0 0 0 9px rgba(42,14,61,.35),0 27px 43px -16px rgba(42,14,61,.37),0 12px 20px -10px rgba(42,14,61,.22)}
.os:after{content:"";position:absolute;top:11px;left:50%;transform:translateX(-50%);width:104px;height:26px;border-radius:40px;background:var(--board)}
.os{padding:4px 13px 0}.home,.result{margin-bottom:17px}.draw{margin-top:17px}
`,
    });
    const buf = await p.screenshot({ type: "png" });
    const sharp = require("sharp");
    fs.mkdirSync("out", { recursive: true });
    await sharp(buf)
      .resize(2160)
      .jpeg({ quality: 95, chromaSubsampling: "4:4:4" })
      .toFile("out/CoupleChaos-Onizleme.jpg");
  } finally {
    await browser.close();
  }
})();
