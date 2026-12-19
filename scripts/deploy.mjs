#!/usr/bin/env node
// Build and deploy films.dermotcochran.com to the cPanel subdomain docroot.
//
//   node scripts/deploy.mjs --build-only          # build into dist/ and stop
//   node scripts/deploy.mjs "<uploadUrl>"         # build, then upload dist/
//
// <uploadUrl> comes from the WebPros MCP tool
// si_cpanel_user_api_method_upload_on_host with methodName
// "fileman-upload_files" on dermotcochran.com's cPanel server. It is short-lived and
// is never written to disk or committed.
//
// What it does:
//   1. Copies site/ to dist/, replacing __SITE_VERSION__ in every HTML file
//      with `git describe --tags --always --dirty`.
//   2. Writes dist/version.txt (version, commit, built, domain).
//   3. Uploads every file in dist/ with overwrite=1 into the matching folder
//      under DOCROOT.
//
// What it never does: delete anything. It only adds or overwrites the files
// it builds, so media/ (the MP4s and posters, uploaded separately), .htaccess,
// .user.ini, php.ini, .well-known/ and cgi-bin/ on the server are untouched.
// A file removed from site/ stays on the server until removed there by hand.

import { execSync } from "node:child_process";
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, posix, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

// Relative: cPanel resolves it against the account's home directory, so no
// account name is written in this public repository.
const DOCROOT = "films.dermotcochran.com";
const DOMAIN = "https://films.dermotcochran.com/";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const siteDir = join(root, "site");
const distDir = join(root, "dist");

function git(cmd) {
  return execSync(`git ${cmd}`, { cwd: root, encoding: "utf8" }).trim();
}

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
}

function build() {
  const version = git("describe --tags --always --dirty");
  const commit = git("rev-parse HEAD");
  rmSync(distDir, { recursive: true, force: true });
  cpSync(siteDir, distDir, { recursive: true });

  const files = walk(distDir);
  for (const file of files) {
    const rel = relative(distDir, file).split(sep).join("/");
    if (rel === "media" || rel.startsWith("media/")) {
      throw new Error(`site/${rel}: media/ belongs on the server only, never in the build`);
    }
    if (file.endsWith(".html") || file.endsWith(".css")) {
      const text = readFileSync(file, "utf8").replaceAll("__SITE_VERSION__", version);
      writeFileSync(file, text);
    }
  }
  writeFileSync(
    join(distDir, "version.txt"),
    `version: ${version}\ncommit: ${commit}\nbuilt: ${new Date().toISOString()}\ndomain: ${DOMAIN}\n`,
  );
  console.log(`Built dist/ at ${version}`);
  return version;
}

async function upload(uploadUrl) {
  const files = walk(distDir);
  let failed = 0;
  for (const file of files) {
    const rel = relative(distDir, file).split(sep).join("/");
    const subdir = posix.dirname(rel);
    const dir = subdir === "." ? DOCROOT : `${DOCROOT}/${subdir}`;
    if (dir !== DOCROOT && !dir.startsWith(`${DOCROOT}/`)) throw new Error(`refusing target ${dir}`);
    if (dir === `${DOCROOT}/media` || dir.startsWith(`${DOCROOT}/media/`)) throw new Error(`refusing media target ${dir}`);

    const url = new URL(uploadUrl);
    url.searchParams.set("filename", posix.basename(rel));
    url.searchParams.set("arguments", JSON.stringify({ dir, overwrite: 1, permissions: "0644" }));
    const body = readFileSync(file);
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/octet-stream", "Content-Length": String(body.length) },
      body,
    });
    const text = await res.text();
    let ok = res.ok;
    try {
      // The upload URL answers {"data": {"size", "sha256", "result": <panel response>}}.
      const json = JSON.parse(text);
      const panel = json?.data?.result;
      if (!panel || panel.status !== 1 || panel.data?.failed > 0 || panel.data?.succeeded !== 1) ok = false;
    } catch {
      // non-JSON body: rely on the HTTP status
    }
    console.log(`${ok ? "ok  " : "FAIL"} ${dir}/${posix.basename(rel)}`);
    if (!ok) {
      failed++;
      console.log(text.slice(0, 500));
    }
  }
  if (failed) {
    console.error(`${failed} file(s) failed`);
    process.exit(1);
  }
}

const arg = process.argv[2];
if (!arg) {
  console.error('Usage: node scripts/deploy.mjs --build-only | "<uploadUrl>"');
  process.exit(2);
}
build();
if (arg !== "--build-only") await upload(arg);
