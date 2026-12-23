// @ts-nocheck -- throwaway e2e proof
import * as P from "node:path"; import { it } from "vite-plus/test";
import { out, sleep } from "./e2eSrv.ts"; import * as D from "./e2eDesk.ts"; import * as K from "./e2eKit.ts";
const L = K.LABEL, NOTE = "You are in a side chat beside the main thread";
it("side chat after a compaction", async () => {
  D.os(); const [exe] = await Promise.all([K.claudeExe(), Promise.resolve().then(() => D.build(L))]);
  const root = K.tmp("side"), shop = K.repo(P.join(root, "shop"));
  const api = await K.api({ usage: (s) => (/fill the context/.test(s) ? 970_000 : 1000), plan: (s, r) => (/run one step/.test(s) && r.length === 0 ? ["Bash", { command: "echo step", description: "Print a word" }] : null) }); const a = await D.launch(root, { providerInstances: K.claudeSettings(exe) }, api.env(root)); const { page } = a;
  const S = "[data-side-chat-pane]"; let n = 0;
  const turn = async (msg, scope = S) => { n = api.reqs.length; await K.say(page, msg, scope); const cmd = msg.startsWith("/"); await K.until(() => (msg === "/compact" ? api.reqs.slice(n).some((r) => r.compact) : cmd ? true : api.reqs.slice(n).some((r) => !r.compact && r.said.includes(msg))), 45_000, `request for ${msg}`); await sleep(cmd ? 5000 : 3500);
    out(`${L} ${scope ? "side" : "main"} "${msg}": ${JSON.stringify(api.reqs.slice(n).map((r) => ({ compact: r.compact, notes: r.raw.split(NOTE).length - 1, parentRef: /t3_thread_read on thread/.test(r.raw), said: r.said.replace(/\s+/g, " ").slice(-90) })))}`); };
  try {
    K.must(a.home, ["project", "add", shop]); const id = await K.start(a.home, shop, "Work on the login form"); await a.onboarded(); await K.size(a, 1500, 950); await a.go(`#/${a.environmentId}/${id}`);
    await K.until(async () => /Done\./.test(await K.text(page)), 40_000, "main reply");
    await K.part(page, "open", async () => { await page.getByRole("button", { name: "Toggle right panel" }).first().click(); await sleep(1200); await page.getByRole("button", { name: /^Side chat/ }).filter({ visible: true }).last().click(); await page.locator(`${S} [contenteditable="true"]`).first().waitFor({ timeout: 20_000 }); });
    await K.part(page, "auto", async () => { await turn("what is this about, fill the context"); await turn("tell the main agent to add tests"); await K.shot(page, "auto"); await turn("one more question"); });
    await K.part(page, "midturn", async () => { await turn("run one step and fill the context"); await sleep(3000); out(`${L} mid turn, all requests: ${JSON.stringify(api.reqs.slice(n).map((r) => ({ compact: r.compact, results: r.n, notes: r.raw.split(NOTE).length - 1 })))}`); await turn("after the mid turn compaction"); });
    await K.part(page, "manual", async () => { await turn("/compact"); await turn("after manual compact"); await turn("another follow up"); await K.shot(page, "manual"); });
    await K.part(page, "clear", async () => { await turn("/clear"); await turn("after clear"); await turn("/compact"); await turn("after clear and compact"); });
    await K.part(page, "main", async () => { const M = '[data-workspace-area="composer"]'; const e = page.locator(`[contenteditable="true"]`).filter({ visible: true }).first(); for (const msg of ["/compact", "main after compact"]) { n = api.reqs.length; await e.click(); await page.keyboard.insertText(msg); await sleep(600); await page.keyboard.press("Enter"); await sleep(500); if ((await e.innerText()).trim().startsWith("/")) await page.keyboard.press("Enter"); await K.until(() => api.reqs.length > n, 30_000, msg); await sleep(4000); out(`${L} main "${msg}": ${JSON.stringify(api.reqs.slice(n).map((r) => ({ compact: r.compact, notes: r.raw.split(NOTE).length - 1, said: r.said.replace(/\s+/g, " ").slice(-80) })))}`); } });
  } finally { await a.close(); api.close(); }
}, 900_000);
