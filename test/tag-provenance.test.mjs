// node --test: the tagger writes and reads back XMP in JPEG and MP4 without
// touching the picture or the movie data.
import { test } from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_NOTE, readXmp, summarise, tagBuffer } from "../scripts/tag-provenance.mjs";

function box(type, payload) {
  const head = Buffer.alloc(8);
  head.writeUInt32BE(8 + payload.length, 0);
  head.write(type, 4, "latin1");
  return Buffer.concat([head, payload]);
}

const mp4 = Buffer.concat([
  box("ftyp", Buffer.from("isom\0\0\x02\0isomiso2mp41", "latin1")),
  box("moov", Buffer.alloc(32, 7)),
  box("mdat", Buffer.alloc(64, 9)),
]);

// SOI, APP0 JFIF, DQT stub, SOS stub + data, EOI
const jpeg = Buffer.from([
  0xff, 0xd8,
  0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x00, 0x00, 0x01, 0x00, 0x01, 0x00, 0x00,
  0xff, 0xdb, 0x00, 0x04, 0x00, 0x01,
  0xff, 0xda, 0x00, 0x02, 0x11, 0x22, 0x33,
  0xff, 0xd9,
]);

test("MP4: tagged, readable, movie bytes unchanged, retag replaces", () => {
  const once = tagBuffer(mp4, {});
  assert.ok(once.subarray(0, mp4.length).equals(mp4), "original boxes are a byte-for-byte prefix");
  const s = summarise(readXmp(once));
  assert.equal(s.DigitalSourceType, "http://cv.iptc.org/newscodes/digitalsourcetype/trainedAlgorithmicMedia");
  assert.equal(s.description, DEFAULT_NOTE);
  assert.match(s.rights, /music is not covered/);
  const twice = tagBuffer(once, { source: "composite-ai", note: "Second" });
  assert.ok(twice.subarray(0, mp4.length).equals(mp4));
  assert.equal((twice.toString("latin1").match(/uuid/g) || []).length, 1, "one XMP box, not two");
  const s2 = summarise(readXmp(twice));
  assert.equal(s2.DigitalSourceType, "http://cv.iptc.org/newscodes/digitalsourcetype/compositeWithTrainedAlgorithmicMedia");
  assert.equal(s2.description, "Second");
});

test("JPEG: tagged after APP0, scan data unchanged", () => {
  const out = tagBuffer(jpeg, {});
  assert.deepEqual([...out.subarray(0, 20)], [...jpeg.subarray(0, 20)], "SOI and APP0 first");
  assert.equal(out[20], 0xff);
  assert.equal(out[21], 0xe1, "XMP APP1 next");
  assert.ok(out.subarray(out.length - 15).equals(jpeg.subarray(jpeg.length - 15)), "tables and scan unchanged");
  assert.equal(summarise(readXmp(out)).Credit, "Dermot Cochran");
  const again = tagBuffer(out, { note: "Poster" });
  assert.equal(again.length - out.length, Buffer.byteLength("Poster") - Buffer.byteLength(DEFAULT_NOTE));
});

test("refuses other formats and unknown sources", () => {
  assert.throws(() => tagBuffer(Buffer.from("not a film"), {}), /not a JPEG or MP4/);
  assert.throws(() => tagBuffer(mp4, { source: "photograph" }), /unknown --source/);
});
