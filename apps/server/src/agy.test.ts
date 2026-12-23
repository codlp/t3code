// @ts-nocheck -- throwaway e2e proof
import * as Crypto from "node:crypto"; import * as FS from "node:fs"; import * as Http from "node:http"; import * as OS from "node:os"; import * as P from "node:path"; import { it } from "vite-plus/test";
import { out, sleep } from "./e2eSrv.ts"; import * as D from "./e2eDesk.ts"; import * as K from "./e2eKit.ts"; import * as W from "./e2eWs.ts";
const L = K.LABEL;
it("Antigravity on macOS", async () => {
  W.dropGitEnv(); D.os(); D.build(L); const root = K.tmp("agy"), proj = K.repo(P.join(root, "acme")), hits = [];
  // Hands out a token Google never issued, so the rejection below comes from Google itself.
  const tok = Http.createServer((q, r) => { hits.push(`${q.method} ${q.url}`); q.resume(); r.writeHead(200, { "content-type": "application/json" }); r.end('{"access_token":"made-up-token","expires_in":3600,"token_type":"Bearer"}'); }); await new Promise((res) => tok.listen(0, "127.0.0.1", res));
  const { privateKey } = Crypto.generateKeyPairSync("rsa", { modulusLength: 2048, privateKeyEncoding: { type: "pkcs8", format: "pem" }, publicKeyEncoding: { type: "spki", format: "pem" } });
  FS.writeFileSync(P.join(OS.homedir(), "e2e-made-up.json"), JSON.stringify({ type: "service_account", project_id: "made-up-project", private_key_id: "0", private_key: privateKey, client_email: "nobody@made-up-project.iam.gserviceaccount.com", client_id: "0", token_uri: `http://127.0.0.1:${tok.address().port}/token` }));
  const a = await D.launch(root, { providerInstances: { antigravity: { driver: "antigravity", displayName: "Antigravity", enabled: true, environment: [{ name: "GOOGLE_APPLICATION_CREDENTIALS", value: "~/e2e-made-up.json", sensitive: false }], config: { enabled: true, authMethod: "agent-platform", gcpProject: "made-up-project", gcpLocation: "us-central1" } } } }); const { page } = a;
  const row = async (n) => (await K.text(page)).replace(/\n+/g, " / ").match(new RegExp(`/ ${n} /.{0,420}`))?.[0] ?? `no ${n} row`;
  try {
    await a.onboarded(); await K.size(a, 1300, 850); K.must(a.home, ["project", "add", proj]); const ws = await W.connect(a.home, a.state().origin); const states = []; ws.call("provider.install.subscribe", { instanceId: "antigravity" }, (v) => states.push(...v)).catch((e) => out(`${L} subscribe ${e.message.slice(0, 300)}`));
    await a.go("#/settings/providers?instanceId=antigravity"); await sleep(4000);
    await K.part(page, "install", async () => { const b = page.getByRole("button", { name: /^(Install Antigravity|Install managed runtime)$/ }); await b.waitFor({ timeout: 40_000 }); await b.click(); await K.until(() => states.some((s) => ["succeeded", "failed"].includes(s.phase)), 240_000, "install"); const dl = states.filter((s) => s.phase === "downloading"), n = states.findIndex((s) => s.phase === "extracting"), at = states[n - 1] ?? dl.at(-1), ex = states[n]; out(`${L} install ${states.at(-1).phase} ${states.at(-1).installedVersion}, ${dl.length} progress steps, last while downloading ${at?.downloadedBytes} of ${at?.totalBytes}, when extracting ${ex?.downloadedBytes} of ${ex?.totalBytes}, message ${states.at(-1).message}`); await sleep(4000); await K.shot(page, "agy-installed"); });
    await K.part(page, "connect", async () => { const b = page.getByRole("button", { name: /^(Connect|Retry connection|Sign in|Change account)$/ }).first(); await b.waitFor({ timeout: 40_000 }); await b.click(); await sleep(25_000); out(`${L} after connect: token requests ${hits.length} ${hits[0] ?? ""} | ${await row("Account")}`); await K.shot(page, "agy-connect"); });
    await K.part(page, "turn", async () => { const t = await K.start(a.home, proj, "Say hello", "antigravity", process.env.E2E_MODEL ?? "gemini-test-low", "--title", "Credentials"); await K.until(() => { const s = W.recs(a.home, "runs", t)[0]?.status; return s && !["queued", "pending", "starting", "running"].includes(s); }, 120_000); await a.go(`#/${a.environmentId}/${t}`); await sleep(3000); out(`${L} turn ${W.recs(a.home, "runs", t)[0]?.status}, token requests ${hits.length} | ${await K.tail(page, 700)}`); await K.shot(page, "agy-turn"); });
    ws.close();
  } finally { await a.close(); tok.close(); }
}, 1_200_000);
