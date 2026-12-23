// @ts-nocheck -- throwaway e2e proof
import * as CP from "node:child_process"; import * as FS from "node:fs"; import * as P from "node:path"; import { it } from "vite-plus/test";
import { out, sleep, startServer } from "./e2eSrv.ts"; import * as D from "./e2eDesk.ts"; import * as K from "./e2eKit.ts"; import * as W from "./e2eWs.ts";
const L = K.LABEL; const one = (s) => String(s).trim().replace(/\s*\r?\n\s*/g, " | ").slice(0, 420);
const gs = (dir, ...a) => { const r = CP.spawnSync("git", a, { cwd: dir, encoding: "utf8" }); return r.error ? `cannot open (${r.error.code})` : one(r.stdout + r.stderr) || "(clean)"; };
const rm = (d) => FS.rmSync(d, { recursive: true, force: true, maxRetries: 10, retryDelay: 400 }), empty = (d) => { for (const x of FS.readdirSync(d)) rm(P.join(d, x)); };
it("confirm", async () => {
  D.os(); W.dropGitEnv(); const root = K.tmp("cf"); process.env.E2E_CWD = P.join(root, "start"); FS.mkdirSync(process.env.E2E_CWD);
  const home = P.join(root, "home"); FS.mkdirSync(P.join(home, "userdata"), { recursive: true }); FS.writeFileSync(P.join(home, "userdata", "settings.json"), JSON.stringify({ providerInstances: D.acp() })); let srv = await startServer(home);
  const send = (id, m) => { const t = Date.now(), r = D.deskCli(home, ["thread", "send", id, m, "--wait"], 150_000); return `exit ${r.status} in ${((Date.now() - t) / 1000).toFixed(1)} s${r.status ? ` ${one(r.stdout + r.stderr).replaceAll(root, "<root>")}` : ""}`; };
  const make = async (n) => { const proj = K.repo(P.join(root, n)); K.must(home, ["project", "add", proj]); const id = await K.start(home, proj, "Hello", "e2e", "reply-1", "--worktree", "main", "--branch", `task-${n}`, "--wait"); return { proj, id, tree: W.worktree(home, id) }; };
  const part = async (n, f) => { try { await f(); } catch (e) { out(`${L} STOPPED ${n}: ${String(e.stack ?? e).slice(0, 700)}`); } };
  try {
    for (const n of ["aaa", "zzz"]) await part(n, async () => { const { proj, id, tree } = await make(`two-${n}`), other = P.join(root, `${n}-other`); K.git(proj, "worktree", "add", "-q", "--force", other, `task-two-${n}`); empty(tree); const r = send(id, "Go on"); const back = FS.existsSync(P.join(tree, ".git")); out(`${L} RESULT branch also open in ${n}-other, thread folder emptied: ${r}; thread folder checked out ${back}`);
      if (back) { FS.writeFileSync(P.join(tree, "agent.txt"), "agent\n"); K.git(tree, "add", "."); K.git(tree, "commit", "-qm", "agent work"); } out(`${L} RESULT ${n}: worktrees ${gs(proj, "worktree", "list").replaceAll(root.replaceAll("\\", "/"), "<root>")}; after a commit in the thread, status in ${n}-other: ${gs(other, "status", "--short")}`); });
    const jobs = {}; let ip = 0; for (const n of ["deleted", "emptied"]) await part(n, async () => { const j = (jobs[n] = await make(`dead-${n}`)); const w = P.join(root, `aaa-dead-${n}`); K.git(j.proj, "worktree", "add", "-q", "-b", "dead", w); FS.writeFileSync(P.join(j.proj, ".git", "worktrees", P.basename(w), "gitdir"), `//10.255.${200 + ++ip}.1/share/trees/checkout/.git\n`); });
    await srv.stop(); await sleep(1500); rm(jobs.deleted.tree); empty(jobs.emptied.tree); srv = await startServer(home);
    for (const [n, j] of Object.entries(jobs)) await part(n, async () => { for (const m of ["first", "second"]) out(`${L} RESULT worktree on a share that never answers, thread folder ${n}, ${m} message: ${send(j.id, m)}; folder checked out ${FS.existsSync(P.join(j.tree, "README.md"))}, registrations ${JSON.stringify(FS.readdirSync(P.join(j.proj, ".git", "worktrees")).map((x) => x.slice(0, 16)))}`); });
    out(`${L} log ${srv.text().split("\n").filter((l) => /timed out|pruneWorktrees|createWorktree/i.test(l)).slice(-6).join(" | ").replaceAll(root, "<root>").slice(0, 1300)}`);
  } finally { await srv.stop(); }
}, 900_000);
