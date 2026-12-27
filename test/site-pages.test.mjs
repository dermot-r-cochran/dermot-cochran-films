// node --test: the pages in site/ keep the rules CLAUDE.md sets for them.
// Each test names the CLAUDE.md section it checks. It reads files only; it
// fetches nothing, so the films in media/ (on cPanel, never in git) are not
// checked here.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const siteDir = join(root, "site");
const filmsDir = join(siteDir, "films");

// "Every film page": the #421 line, amended 20 Dec 2026.
const PROVENANCE =
  "Photographs and edit: Dermot Cochran. Motion: Created with Grok (SpaceXSI), from the photographs. Music generated with MyTunes (AI).";

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
}

const rel = (file) => relative(siteDir, file).split(sep).join("/");
const pages = walk(siteDir).filter((f) => f.endsWith(".html"));
const filmPages = existsSync(filmsDir)
  ? readdirSync(filmsDir)
      .map((slug) => join(filmsDir, slug, "index.html"))
      .filter((f) => existsSync(f))
  : [];
const read = (file) => readFileSync(file, "utf8");

test("site/ has pages and at least one film page", () => {
  assert.ok(pages.length > 0, "no HTML pages in site/");
  assert.ok(filmPages.length > 0, "no film pages in site/films/");
});

test('footer outside the film pages credits Grok with the exact phrase "Created with Grok" (Every film page)', () => {
  for (const page of pages) {
    if (filmPages.includes(page)) continue; // credited by its provenance line
    const footer = read(page).match(/<footer[\s\S]*?<\/footer>/);
    assert.ok(footer, `site/${rel(page)}: no <footer>`);
    assert.ok(
      footer[0].includes("Created with Grok"),
      `site/${rel(page)}: footer does not say "Created with Grok"`,
    );
  }
});

test("every film page has a provenance line, and a Grok credit is the #421 line verbatim (Every film page)", () => {
  for (const page of filmPages) {
    const line = read(page).match(/<p class="provenance"[^>]*>([\s\S]*?)<\/p>/);
    assert.ok(line, `site/${rel(page)}: no <p class="provenance">`);
    // A film with no generated motion (a burst cut) has its own line, his to
    // word, so only a line that credits Grok has to be the exact #421 line.
    if (/grok/i.test(line[1])) {
      assert.equal(line[1].trim(), PROVENANCE, `site/${rel(page)}: Grok credit differs from the #421 line`);
    }
  }
});

test("a film page gives each generator credit once at most (Every film page)", () => {
  for (const page of filmPages) {
    const html = read(page).replace(/<!--[\s\S]*?-->/g, "");
    for (const name of ["Grok", "MyTunes"]) {
      const count = html.split(name).length - 1;
      assert.ok(count <= 1, `site/${rel(page)}: ${name} is credited ${count} times`);
    }
  }
});

test("a film page shows the player pattern, or 'not yet published' with noindex (Every film page)", () => {
  for (const page of filmPages) {
    const html = read(page);
    const video = html.match(/<video[\s\S]*?<\/video>/);
    if (video) {
      const v = video[0];
      for (const attr of ["controls", 'preload="metadata"', "poster=", "aria-label=", 'aria-describedby="provenance"']) {
        assert.ok(v.includes(attr), `site/${rel(page)}: <video> lacks ${attr}`);
      }
      assert.match(v, /<a href="\/media\/[^"]+\.mp4">/, `site/${rel(page)}: <video> lacks the fallback download link`);
    } else {
      assert.ok(html.includes("This film is not yet published"), `site/${rel(page)}: no player and no "not yet published"`);
      assert.match(html, /<meta name="robots" content="[^"]*noindex/, `site/${rel(page)}: unpublished film without noindex`);
    }
  }
});

test("no page points at YouTube or Vimeo (Where the video files live)", () => {
  for (const page of pages) {
    assert.doesNotMatch(read(page), /youtube\.com|youtu\.be|vimeo\.com/i, `site/${rel(page)}`);
  }
});

test("every internal link outside /media/ reaches a file in site/", () => {
  for (const page of pages) {
    for (const [, url] of read(page).matchAll(/(?:href|src|poster)="(\/[^"]*)"/g)) {
      if (url.startsWith("//") || url === "/media" || url.startsWith("/media/")) continue;
      const path = url.split(/[?#]/)[0];
      const target = path.endsWith("/") ? join(siteDir, path, "index.html") : join(siteDir, path);
      assert.ok(existsSync(target), `site/${rel(page)} links ${url}, which is not in site/`);
    }
  }
});

test("sitemap.xml lists every indexable page and nothing else (Every film page)", () => {
  const listed = [...read(join(siteDir, "sitemap.xml")).matchAll(/<loc>([^<]*)<\/loc>/g)].map((m) => m[1]);
  const wanted = pages
    .filter((page) => !/<meta name="robots"[^>]*noindex/i.test(read(page)))
    .map((page) => `https://films.dermotcochran.com/${rel(page).replace(/index\.html$/, "")}`);
  assert.deepEqual(listed.sort(), wanted.sort());
  assert.match(read(join(siteDir, "robots.txt")), /^Sitemap: https:\/\/films\.dermotcochran\.com\/sitemap\.xml$/m);
});

test("a film page's licence line does not repeat the credit (Every film page)", () => {
  for (const page of filmPages) {
    const footer = read(page).match(/<footer[\s\S]*?<\/footer>/)[0];
    assert.match(footer, /&copy; 20\d\d(?:(?:, |–)20\d\d)* Dermot Cochran, <a [^>]*>CC BY-NC-ND 4\.0<\/a> \(music excluded\)/, `site/${rel(page)}`);
    assert.doesNotMatch(footer, /photographs, edits|generated/i, `site/${rel(page)}`);
  }
});

test("only published film pages carry comments, on the photography board (Every film page)", () => {
  for (const page of pages) {
    const html = read(page);
    const boxes = html.match(/giscus\.app\/client\.js/g) ?? [];
    const published = filmPages.includes(page) && !/<meta name="robots"[^>]*noindex/i.test(html);
    assert.equal(boxes.length, published ? 1 : 0, `site/${rel(page)}`);
    if (published) {
      assert.match(html, /data-repo="dermot-r-cochran\/dermot-cochran-photography"/, `site/${rel(page)}`);
      assert.match(html, /data-mapping="pathname"/, `site/${rel(page)}`);
    }
  }
});
