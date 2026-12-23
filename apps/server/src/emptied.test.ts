// @ts-nocheck -- throwaway e2e proof
import * as CP from "node:child_process"; import * as FS from "node:fs"; import * as P from "node:path"; import { it } from "vite-plus/test";
import { out, sleep, startServer } from "./e2eSrv.ts"; import * as D from "./e2eDesk.ts"; import * as K from "./e2eKit.ts"; import * as W from "./e2eWs.ts";
const L = K.LABEL; const one = (s) => String(s).trim().replace(/\s*\r?\n\s*/g, " | ").slice(0, 420);
const sh = (c, a) => { const r = CP.spawnSync(c, a, { encoding: "utf8" }); if (r.status) throw new Error(`${c} ${a.join(" ")}: ${one(r.stdout + r.stderr)}`); return r.stdout; };
const dp = (dir, lines) => { const f = P.join(dir, `dp-${Math.random().toString(36).slice(2)}.txt`); FS.writeFileSync(f, lines.join("\r\n") + "\r\n"); return sh("diskpart", ["/s", f]); };
const gs = (dir, ...a) => { const r = CP.spawnSync("git", ["-c", "safe.directory=*", ...a], { cwd: dir, encoding: "utf8" }); return r.error ? `cannot open (${r.error.code})` : one(r.stdout + r.stderr) || "(clean)"; };
it("emptied worktree folders", async () => {
  D.os(); W.dropGitEnv(); out(sh("git", ["--version"]).trim()); const safe = { GIT_CONFIG_COUNT: "1", GIT_CONFIG_KEY_0: "safe.directory", GIT_CONFIG_VALUE_0: "*" }; Object.assign(process.env, safe);
  const root = K.tmp("em"), vhd = P.join(root, "vhd"), f = P.join(vhd, "v.vhdx"); FS.mkdirSync(vhd); process.env.E2E_CWD = P.join(root, "start"); FS.mkdirSync(process.env.E2E_CWD);
  dp(vhd, [`create vdisk file="${f}" maximum=200 type=expandable`, `select vdisk file="${f}"`, "attach vdisk", "create partition primary", "format fs=ntfs quick", "assign letter=V"]); await sleep(800);
  const up = () => dp(vhd, [`select vdisk file="${f}"`, "attach vdisk"]), down = () => dp(vhd, [`select vdisk file="${f}"`, "detach vdisk"]); let away = false;
  const empty = (d, keep = []) => { for (const x of FS.readdirSync(d)) if (!keep.includes(x)) FS.rmSync(P.join(d, x), { recursive: true, force: true, maxRetries: 10, retryDelay: 300 }); };
  const spell = {
    "plain path": (h) => h,
    "small drive letter": (h) => h[0].toLowerCase() + h.slice(1),
    "other letter case": (h) => P.join(P.dirname(h), P.basename(h).toUpperCase()),
    "8.3 short name": (h) => CP.spawnSync("cmd.exe", ["/d", "/c", `for %I in ("${h}") do @echo %~sI`], { encoding: "utf8", windowsVerbatimArguments: true }).stdout.trim(),
    "junction": (h) => { const j = P.join(P.dirname(h), "link"); FS.symlinkSync(h, j, "junction"); return j; },
  };
  let i = 0;
  for (const [name, f2] of Object.entries(spell)) {
    i++; let srv, holder; const T = `${L} [${name}]`;
    try {
      const real = P.join(root, `case${i}`, "home folder long"); FS.mkdirSync(P.join(real, "userdata"), { recursive: true }); const home = f2(real); FS.writeFileSync(P.join(real, "userdata", "settings.json"), JSON.stringify({ providerInstances: D.acp() }));
      const proj = K.repo(P.join(root, `case${i}`, "project")), wAway = P.join("V:\\", "trees", `away${i}`); K.git(proj, "worktree", "add", "-q", "-b", `away${i}`, wAway); FS.writeFileSync(P.join(wAway, "work.txt"), "unsaved\n");
      srv = await startServer(home, safe); K.must(home, ["project", "add", proj]);
      const id = await K.start(home, proj, "Hello", "e2e", "reply-1", "--worktree", "main", "--branch", `task${i}`, "--wait"); const tree = W.worktree(home, id); const held = K.git(proj, "for-each-ref", "--format=%(worktreepath)", `refs/heads/task${i}`);
      out(`${T} home ${home.replace(root, "<root>")}; T3 stored ${tree.replace(root, "<root>")}; git holds ${held.replace(root.replaceAll("\\", "/"), "<root>")}`);
      const send = (m) => { const r = D.deskCli(home, ["thread", "send", id, m, "--wait"], 90_000); return `exit ${r.status}${r.status ? ` ${one(r.stdout + r.stderr)}` : ""}`; };
      const state = () => `README ${FS.existsSync(P.join(tree, "README.md"))}, branch ${FS.existsSync(P.join(tree, ".git")) ? gs(tree, "branch", "--show-current") : "-"}, status ${FS.existsSync(P.join(tree, ".git")) ? gs(tree, "status", "--short") : "-"}`;
      holder = CP.spawn(process.execPath, ["-e", "setInterval(()=>{},1000)"], { cwd: tree, stdio: "ignore" }); await sleep(700);
      empty(tree); let del = "deleted"; try { FS.rmdirSync(tree); FS.mkdirSync(tree); } catch (e) { del = e.code; } down(); away = true; await sleep(300);
      out(`${T} emptied while the server and another process have it open; deleting the folder itself: ${del}; drive away ${!FS.existsSync(wAway)}`); const r1 = send("After emptying"); out(`${T} RESULT emptied: ${r1}, ${state()}`);
      up(); away = false; await sleep(1200); out(`${T} RESULT drive back, its worktree: ${gs(wAway, "status", "--short")}`);
      if (i === 1) {
        FS.mkdirSync(P.join(tree, "node_modules", "x"), { recursive: true }); empty(tree, ["node_modules"]); out(`${T} RESULT only node_modules left: ${send("After leftovers")}, ${state()}`);
        empty(tree); const other = P.join(root, "other"); K.git(proj, "worktree", "add", "-q", "--force", other, `task${i}`); FS.writeFileSync(P.join(other, "mine.txt"), "x"); out(`${T} RESULT emptied, branch open in another worktree: ${send("Branch elsewhere")}, ${state()}; other worktree ${gs(other, "status", "--short", "--branch")}`);
        FS.rmSync(other, { recursive: true, force: true }); K.git(proj, "worktree", "remove", "--force", other); out(`${T} RESULT other worktree removed, next message: ${send("Free again")}, ${state()}`);
        empty(tree); K.git(proj, "update-ref", "-d", `refs/heads/task${i}`); out(`${T} RESULT emptied and branch deleted: ${send("Branch gone")}, ${state()}`);
        FS.writeFileSync(P.join(tree, "mine.txt"), "x"); out(`${T} RESULT neighbor, healthy worktree with a new file: ${send("All fine")}, ${state()}`);
      }
      const log = srv.text().split("\n").filter((l) => /worktree/i.test(l) && /WARN|ERROR/.test(l)).slice(-3).join(" | "); if (/exit [^0]/.test(r1)) out(`${T} log ${log.slice(0, 900)}`);
    } catch (e) { out(`${T} STOPPED ${String(e.stack ?? e).slice(0, 900)}`); }
    finally { holder?.kill(); await srv?.stop(); if (away) { up(); away = false; await sleep(800); } }
  }
  down();
}, 900_000);
