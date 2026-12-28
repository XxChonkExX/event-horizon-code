#!/usr/bin/env node
// Sandbox helper check (Linux, source checkouts).
//
// The Electron zip ships chrome-sandbox expecting root:root 4755. npm extracts
// it as the invoking user, so a fresh `npm ci` leaves it misconfigured - and
// Chromium ABORTS at boot when the helper exists but is wrong ("The SUID
// sandbox helper binary was found, but is not configured correctly") instead
// of falling back. Found live on Ubuntu 26.04 after a fresh install.
//
// Two fixes, in preference order:
//   sudo chown root:root <dist>/chrome-sandbox && sudo chmod 4755 <dist>/chrome-sandbox
//   ...or remove/rename the file: Chromium then uses the namespace sandbox
//   (needs unprivileged user namespaces - check `sysctl kernel.unprivileged_userns_clone`).
//
// This check only DETECTS and prints; it never needs root and never fails
// the install.

import fs from "node:fs";
import path from "node:path";

const dist = path.join(process.cwd(), "node_modules", "electron", "dist");
const helper = path.join(dist, "chrome-sandbox");
if (process.platform === "win32" || !fs.existsSync(helper)) process.exit(0);

const st = fs.statSync(helper);
const ok = st.uid === 0 && (st.mode & 0o4777) === 0o4755;
if (ok) process.exit(0);

console.log(`
[ehc] NOTE: chrome-sandbox is misconfigured (owner ${
  st.uid === 0 ? "root" : "you"
}, mode ${(st.mode & 0o7777).toString(8)}) - Chromium will abort at boot.
[ehc] Fix (pick one):
[ehc]   sudo chown root:root ${helper} && sudo chmod 4755 ${helper}
[ehc]   ...or rename it away to use the namespace sandbox:
[ehc]   mv ${helper} ${helper}.disabled
`);
process.exit(0);
