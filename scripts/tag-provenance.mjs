#!/usr/bin/env node
// Write a provenance note into a film (MP4) or its poster (JPEG) as an XMP
// packet, so a generated or altered file says so itself, wherever it is copied.
// Dermot, 21 Nov 2026: "If metadata allows then all altered or generated images
// may be tagged as such, from now on", and "Likewise for videos".
//
// Run it on the MP4 and the poster BEFORE uploading them to cPanel media/
// (CLAUDE.md, "Provenance tagging"). Local tool: no dependencies, not deployed.
//
// Usage:
//   node scripts/tag-provenance.mjs <file...> [--source generated|composite-ai] [--note "..."] [--tool "..."]
//   node scripts/tag-provenance.mjs <file...> --read
//
// --source  IPTC Digital Source Type (http://cv.iptc.org/newscodes/digitalsourcetype/<code>)
//   generated     trainedAlgorithmicMedia               (default) a Grok clip made from his photographs, or a still from one
//   composite-ai  compositeWithTrainedAlgorithmicMedia  generated footage cut together with his own unaltered footage or stills
// --note    dc:description; defaults to the #421 label.
// --tool    xmp:CreatorTool; defaults to "Grok (SpaceXSI); MyTunes (AI); edit by Dermot Cochran".
//
// Also written: photoshop:Credit and dc:rights (CC BY-NC-ND 4.0 for the
// photographs, edit and text; the generated music excluded, as #421 rules).
//
// How each format is written without re-encoding (ported from
// star-rangers/scripts/tag-provenance.js, which has run on the Star Rangers
// clips since 21 Nov 2026):
//   JPEG  an APP1 "http://ns.adobe.com/xap/1.0/" segment after APP0/Exif; an
//         existing XMP APP1 is replaced; everything from the first non-APP
//         segment on is copied byte for byte.
//   MP4   the XMP uuid box (BE7ACFCB-97A9-42E8-9C71-999491E3AFAC) appended after
//         the last box, so no chunk offset moves. An older XMP box that is last
//         is cut off; one elsewhere is renamed 'free' in place.
// Anything else is refused. The file is rewritten in place through a temporary
// copy, and read back before the command reports success.

import { readFileSync, renameSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

export const CODES = {
  generated: "trainedAlgorithmicMedia",
  "composite-ai": "compositeWithTrainedAlgorithmicMedia",
};
const CODE_BASE = "http://cv.iptc.org/newscodes/digitalsourcetype/";
export const DEFAULT_NOTE =
  "Photographs and edit: Dermot Cochran. Motion: Created with Grok (SpaceXSI), from the photographs. "
  + "Music generated with MyTunes (AI).";
const DEFAULT_TOOL = "Grok (SpaceXSI); MyTunes (AI); edit by Dermot Cochran";
const CREDIT = "Dermot Cochran";
const RIGHTS =
  "Photographs, edit and text: Dermot Cochran, CC BY-NC-ND 4.0 "
  + "(https://creativecommons.org/licenses/by-nc-nd/4.0/). The generated music is not covered by that licence. "
  + "https://films.dermotcochran.com/";

const XMP_NS = Buffer.from("http://ns.adobe.com/xap/1.0/\0", "latin1");
const MP4_XMP_UUID = Buffer.from("be7acfcb97a942e89c71999491e3afac", "hex");

function esc(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

export function buildXmp({ source = "generated", note, tool } = {}) {
  const code = CODES[source];
  if (!code) throw new Error(`unknown --source ${source}`);
  const alt = (v) => `<rdf:Alt><rdf:li xml:lang="x-default">${esc(v)}</rdf:li></rdf:Alt>`;
  return Buffer.from(
    [
      '<?xpacket begin="﻿" id="W5M0MpCehiHzreSzNTczkc9d"?>',
      '<x:xmpmeta xmlns:x="adobe:ns:meta/">',
      ' <rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">',
      '  <rdf:Description rdf:about=""',
      '    xmlns:Iptc4xmpExt="http://iptc.org/std/Iptc4xmpExt/2008-02-29/"',
      '    xmlns:dc="http://purl.org/dc/elements/1.1/"',
      '    xmlns:xmp="http://ns.adobe.com/xap/1.0/"',
      '    xmlns:photoshop="http://ns.adobe.com/photoshop/1.0/"',
      `    Iptc4xmpExt:DigitalSourceType="${CODE_BASE}${code}"`,
      `    xmp:CreatorTool="${esc(tool || DEFAULT_TOOL)}"`,
      `    photoshop:Credit="${esc(CREDIT)}">`,
      `   <dc:description>${alt(note || DEFAULT_NOTE)}</dc:description>`,
      `   <dc:rights>${alt(RIGHTS)}</dc:rights>`,
      "  </rdf:Description>",
      " </rdf:RDF>",
      "</x:xmpmeta>",
      '<?xpacket end="w"?>',
    ].join("\n"),
    "utf8",
  );
}

export function kindOf(buf) {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "jpeg";
  if (buf.length >= 12 && buf.toString("latin1", 4, 8) === "ftyp") return "mp4";
  return null;
}

// ---- JPEG -------------------------------------------------------------------

function jpegSegments(buf) {
  const segs = [];
  let p = 2;
  while (p + 4 <= buf.length && buf[p] === 0xff) {
    const marker = buf[p + 1];
    const isApp = marker >= 0xe0 && marker <= 0xef;
    if (!isApp && marker !== 0xfe) break;
    const len = buf.readUInt16BE(p + 2);
    if (len < 2 || p + 2 + len > buf.length) throw new Error("JPEG segment runs past the end of the file");
    segs.push({ marker, start: p, end: p + 2 + len });
    p += 2 + len;
  }
  return { segs, body: p };
}

const isXmpApp1 = (buf, s) =>
  s.marker === 0xe1 && buf.subarray(s.start + 4, s.start + 4 + XMP_NS.length).equals(XMP_NS);
const isExifApp1 = (buf, s) => s.marker === 0xe1 && buf.toString("latin1", s.start + 4, s.start + 10) === "Exif\0\0";

function tagJpeg(buf, xmp) {
  const { segs, body } = jpegSegments(buf);
  const payloadLen = XMP_NS.length + xmp.length;
  if (payloadLen + 2 > 0xffff) throw new Error("XMP packet too large for one JPEG segment");
  const head = Buffer.alloc(4);
  head[0] = 0xff;
  head[1] = 0xe1;
  head.writeUInt16BE(payloadLen + 2, 2);
  const newSeg = Buffer.concat([head, XMP_NS, xmp]);
  const kept = segs.filter((s) => !isXmpApp1(buf, s));
  let at = 0;
  while (at < kept.length && (kept[at].marker === 0xe0 || isExifApp1(buf, kept[at]))) at++;
  const parts = [buf.subarray(0, 2)];
  kept.forEach((s, i) => {
    if (i === at) parts.push(newSeg);
    parts.push(buf.subarray(s.start, s.end));
  });
  if (at === kept.length) parts.push(newSeg);
  parts.push(buf.subarray(body));
  return Buffer.concat(parts);
}

function readJpeg(buf) {
  const s = jpegSegments(buf).segs.find((x) => isXmpApp1(buf, x));
  return s ? buf.subarray(s.start + 4 + XMP_NS.length, s.end) : null;
}

// ---- MP4 / ISO BMFF -----------------------------------------------------------

function mp4Boxes(buf) {
  const boxes = [];
  let p = 0;
  while (p + 8 <= buf.length) {
    let size = buf.readUInt32BE(p);
    const type = buf.toString("latin1", p + 4, p + 8);
    let header = 8;
    if (size === 1) {
      if (p + 16 > buf.length) throw new Error("MP4 box header runs past the end of the file");
      size = Number(buf.readBigUInt64BE(p + 8));
      header = 16;
    } else if (size === 0) {
      boxes.push({ type, start: p, header, end: buf.length, toEof: true });
      p = buf.length;
      break;
    }
    if (size < header || p + size > buf.length) throw new Error(`MP4 box '${type}' runs past the end of the file`);
    boxes.push({ type, start: p, header, end: p + size });
    p += size;
  }
  if (p !== buf.length) throw new Error("MP4 has trailing bytes that are not a box");
  return boxes;
}

const isXmpUuid = (buf, b) =>
  b.type === "uuid" && buf.subarray(b.start + b.header, b.start + b.header + 16).equals(MP4_XMP_UUID);

function tagMp4(buf, xmp) {
  const boxes = mp4Boxes(buf);
  if (!boxes.length || boxes[0].type !== "ftyp") throw new Error("MP4 does not start with ftyp");
  if (boxes[boxes.length - 1].toEof) throw new Error("MP4 last box runs to end of file (size 0); not tagged");
  const out = Buffer.from(buf);
  let cut = out.length;
  for (let i = boxes.length - 1; i >= 0; i--) {
    const b = boxes[i];
    if (!isXmpUuid(buf, b)) continue;
    if (b.end === cut) cut = b.start;
    else out.write("free", b.start + 4, "latin1");
  }
  const head = Buffer.alloc(8);
  head.writeUInt32BE(8 + 16 + xmp.length, 0);
  head.write("uuid", 4, "latin1");
  return Buffer.concat([out.subarray(0, cut), head, MP4_XMP_UUID, xmp]);
}

function readMp4(buf) {
  const b = mp4Boxes(buf).find((x) => isXmpUuid(buf, x));
  return b ? buf.subarray(b.start + b.header + 16, b.end) : null;
}

// ---- dispatch -----------------------------------------------------------------

const TAGGERS = { jpeg: tagJpeg, mp4: tagMp4 };
const READERS = { jpeg: readJpeg, mp4: readMp4 };

export function tagBuffer(buf, opts) {
  const kind = kindOf(buf);
  if (!kind) throw new Error("not a JPEG or MP4");
  return TAGGERS[kind](buf, buildXmp(opts));
}

export function readXmp(buf) {
  const kind = kindOf(buf);
  if (!kind) return null;
  const x = READERS[kind](buf);
  return x ? x.toString("utf8") : null;
}

export function summarise(xmp) {
  const attr = (n) => xmp.match(new RegExp(`${n}="([^"]*)"`))?.[1] ?? null;
  const alt = (n) => xmp.match(new RegExp(`<${n}>\\s*<rdf:Alt>\\s*<rdf:li[^>]*>([\\s\\S]*?)</rdf:li>`))?.[1] ?? null;
  const un = (s) => s && s.replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
  return {
    DigitalSourceType: un(attr("Iptc4xmpExt:DigitalSourceType")),
    description: un(alt("dc:description")),
    CreatorTool: un(attr("xmp:CreatorTool")),
    Credit: un(attr("photoshop:Credit")),
    rights: un(alt("dc:rights")),
  };
}

function main(argv) {
  const files = [];
  const opts = {};
  let read = false;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--read") read = true;
    else if (a === "--source") opts.source = argv[++i];
    else if (a === "--note") opts.note = argv[++i];
    else if (a === "--tool") opts.tool = argv[++i];
    else if (a.startsWith("--")) throw new Error(`unknown option ${a}`);
    else files.push(a);
  }
  if (!files.length) {
    console.error("Usage: node scripts/tag-provenance.mjs <file...> [--source generated|composite-ai] [--note ...] [--tool ...] | --read");
    return 2;
  }
  let failed = 0;
  for (const file of files) {
    try {
      const buf = readFileSync(file);
      if (!read) {
        const tagged = tagBuffer(buf, opts);
        const tmp = `${file}.tagging`;
        writeFileSync(tmp, tagged);
        renameSync(tmp, file);
      }
      const xmp = readXmp(readFileSync(file));
      if (!xmp) {
        console.log(`${file}: no XMP`);
        if (!read) failed++;
        continue;
      }
      console.log(`${file}: ${read ? "" : "tagged; "}${JSON.stringify(summarise(xmp))}`);
    } catch (e) {
      console.error(`${file}: ${e.message}`);
      failed++;
    }
  }
  return failed ? 1 : 0;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  process.exitCode = main(process.argv.slice(2));
}
