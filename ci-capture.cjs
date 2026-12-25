// Only used in CI with synthetic test wallets. Keep the last frame until success.
const { chromium } = require("playwright"),
  fs = require("node:fs");
const launch = chromium.launch.bind(chromium);
chromium.launch = async (...args) => {
  const b = await launch(...args),
    close = b.close.bind(b);
  b.close = async (...a) => {
    fs.mkdirSync("ci-shots", { recursive: true });
    const path =
      "ci-shots/" +
      require("node:path").basename(process.argv[1]) +
      "-" +
      process.pid +
      ".png";
    const page = b
      .contexts()
      .flatMap((c) => c.pages())
      .at(-1);
    if (page) await page.screenshot({ path, timeout: 2500 }).catch(() => {});
    process.once("exit", (code) => {
      if (!code && fs.existsSync(path)) fs.unlinkSync(path);
    });
    return close(...a);
  };
  return b;
};
