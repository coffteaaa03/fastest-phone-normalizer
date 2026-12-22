// Fastest Phone Normalizer: messy international numbers to E.164, or INVALID.
// One pass over the input bytes; digits of each line are collected in a small
// reused array and the answer is written into one preallocated output buffer.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";

// Calling-code table from the rules: code,trunk(1 = drop one leading 0),lengths.
// Packed per code: bit L set = national length L allowed, 4096 = trunk 0,
// 8192 = Italy (+39, national number may begin with 0). Two-digit codes live
// in T2 by their value, three-digit codes in T3; +1 is handled on its own, so
// a rest beginning "01" or "044" can never match a shorter code by accident.
const T2 = new Int16Array(100);
const T3 = new Int16Array(1000);
for (const row of "1,0,10;20,1,8,9,10;27,1,9;30,0,10;31,1,9;32,1,8,9;33,1,9;34,0,9;39,0,6,7,8,9,10,11;40,1,9;41,1,9;44,1,9,10;45,0,8;46,1,7,8,9;47,0,8;48,0,9;49,1,6,7,8,9,10,11;51,1,8,9;52,0,10;55,1,10,11;56,0,9;60,1,8,9,10;61,1,9;64,1,8,9,10;65,0,8;66,1,8,9;81,1,9,10;82,1,8,9,10;84,1,9,10;86,1,10,11;90,1,10;91,1,10;92,1,9,10;94,1,9;212,1,9;234,1,8,10;254,1,9;351,0,9;353,1,7,8,9;380,1,9;420,0,9;852,0,8;886,1,8,9;966,1,9;971,1,8,9;972,1,8,9".split(";")) {
  const p = row.split(",");
  let m = p[1] === "1" ? 4096 : 0;
  if (p[0] === "39") m |= 8192;
  for (let i = 2; i < p.length; i++) m |= 1 << Number(p[i]);
  const code = Number(p[0]);
  if (code >= 100) T3[code] = m;
  else if (code >= 10) T2[code] = m;
}

const inDir = process.env.MAKEFUN_INPUT_DIR || "/input";
const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
const name = readdirSync(inDir).find((f) => f.endsWith(".in"));
const buf = readFileSync(inDir + "/" + name);
const len = buf.length;
// Worst case every input byte is an empty line: 8 output bytes per input byte.
const out = Buffer.allocUnsafe(len * 8 + 64);
let op = 0;
const d = new Uint8Array(80); // digits of the current line, as bytes
let s = 0;
while (s < len) {
  let e = buf.indexOf(10, s); // LF
  if (e < 0) e = len;
  let end = e;
  if (end > s && buf[end - 1] === 13) end--; // CR of a CR LF line end
  let n = 0, plus = 0, bad = 0;
  for (let i = s; i < end; i++) {
    const b = buf[i];
    if (b >= 48 && b <= 57) { if (n < 80) d[n] = b; n++; }
    else if (b === 32 || b === 9 || b === 45 || b === 46 || b === 47 || b === 40 || b === 41) {}
    // noise: space, tab, hyphen, dot, slash, brackets
    else if (b === 43) { if (plus || n) { bad = 1; break; } plus = 1; } // one +, before any digit
    else if ((b >= 65 && b <= 90) || (b >= 97 && b <= 122) || b === 35) {
      // First letter or #: the tail must be an extension, then it is dropped.
      let j = i;
      if (b === 35) j++; // #
      else if ((b | 32) === 120) j++; // x
      else if ((b | 32) === 101) { // ext, ext. or extension
        if (j + 2 >= end || (buf[j + 1] | 32) !== 120 || (buf[j + 2] | 32) !== 116) { bad = 1; break; }
        j += 3;
        if (j < end && buf[j] === 46) j++;
        else if (j + 6 <= end && (buf[j] | 32) === 101 && (buf[j + 1] | 32) === 110 &&
                 (buf[j + 2] | 32) === 115 && (buf[j + 3] | 32) === 105 &&
                 (buf[j + 4] | 32) === 111 && (buf[j + 5] | 32) === 110) j += 6;
      } else { bad = 1; break; }
      while (j < end && (buf[j] === 32 || buf[j] === 9)) j++;
      let dc = 0;
      while (j < end && buf[j] >= 48 && buf[j] <= 57) { j++; dc++; }
      while (j < end && (buf[j] === 32 || buf[j] === 9)) j++;
      if (dc < 1 || dc > 6 || j !== end) bad = 1;
      break;
    }
    else { bad = 1; break; }
  }
  // Decide the line from its digits d[0..n) and the plus flag.
  let res = null; // [offset, code length, national start], 1 = North American, null = INVALID
  if (!bad && n > 0 && n <= 80) {
    let off = 0, ok = 1;
    if (!plus) {
      if (d[0] === 48) {
        if (n >= 2 && d[1] === 48) off = 2; // 00 international prefix
        else if (n >= 3 && d[1] === 49 && d[2] === 49) off = 3; // 011
        else ok = 0; // trunk 0 with no country named
      } else if (n === 10 && d[0] >= 50) res = 1; // ten digits, first 2-9: +1
    }
    if (ok && !res) {
      const r = n - off;
      let codeLen = 0, info = 0;
      if (r >= 1 && d[off] === 49) { codeLen = 1; info = 1024; } // +1, length 10
      else if (r >= 2) {
        const v2 = (d[off] - 48) * 10 + d[off + 1] - 48;
        info = T2[v2];
        codeLen = 2;
        if (!info && r >= 3) { info = T3[v2 * 10 + d[off + 2] - 48]; codeLen = 3; }
      }
      if (info) {
        let nat = off + codeLen;
        if ((info & 4096) && nat < n && d[nat] === 48) nat++; // drop one trunk 0
        const L = n - nat;
        if (L <= 11 && (info & (1 << L))) {
          const f = d[nat];
          if (codeLen === 1 ? f >= 50 : (f !== 48 || (info & 8192))) res = [off, codeLen, nat];
        }
      }
    }
  }
  if (!res) {
    out[op++] = 73; out[op++] = 78; out[op++] = 86; out[op++] = 65;
    out[op++] = 76; out[op++] = 73; out[op++] = 68; out[op++] = 10; // INVALID
  } else if (res === 1) {
    out[op++] = 43; out[op++] = 49;
    for (let k = 0; k < 10; k++) out[op++] = d[k];
    out[op++] = 10;
  } else {
    out[op++] = 43;
    for (let k = res[0]; k < res[0] + res[1]; k++) out[op++] = d[k];
    for (let k = res[2]; k < n; k++) out[op++] = d[k];
    out[op++] = 10;
  }
  s = e + 1;
}
writeFileSync(outDir + "/" + name.slice(0, -3) + ".out", out.subarray(0, op));
