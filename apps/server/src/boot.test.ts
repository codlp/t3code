// @ts-nocheck -- throwaway e2e proof
import * as CP from "node:child_process"; import * as FS from "node:fs"; import * as P from "node:path"; import { it } from "vite-plus/test"; import { out, put } from "./e2eSrv.ts";
it("format and check the merge", () => {
  const server = P.resolve(import.meta.dirname, ".."), repo = P.resolve(server, "../.."), env = { ...process.env }; for (const k of Object.keys(env)) if (/^(VITEST|NODE_ENV|NODE_OPTIONS)/.test(k)) delete env[k];
  const files = ["apps/server/src/cloud/bootService.ts", "apps/server/src/cloud/bootService.test.ts"], sh = (c, a, cwd = repo) => { const r = CP.spawnSync(c, a, { cwd, env, encoding: "utf8", maxBuffer: 1e8 }); return { code: r.status, text: r.stdout + r.stderr }; };
  out(`fix ${sh("vp", ["run", "check", "--fix", ...files]).code}`); const c = sh("vp", ["run", "check", ...files]); out(`check ${c.code} ${c.text.split("\n").filter((l) => /pass|error|Found/.test(l)).join(" | ").slice(0, 900)}`);
  const u = sh("vp", ["test", "run", "src/cloud/bootService.test.ts"], server); out(`unit ${u.code} ${u.text.match(/Tests .*/)?.[0]}`); const d = Buffer.from(sh("git", ["diff", "--", ...files]).text).toString("base64"), n = Math.ceil(d.length / 3000); for (let i = 0; i < n; i++) put(`E2EPNG fmt.patch ${i} ${n} ${d.slice(i * 3000, (i + 1) * 3000)}\n`);
}, 400_000);
