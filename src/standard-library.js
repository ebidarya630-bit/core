import { CORE_PYTHON_INSPIRED_FUNCTIONS } from "./python-stdlib.js";
const forbidden = new Set(["__proto__", "prototype", "constructor"]);
const ownEntries = (value, label) => {
  if (value === null || typeof value !== "object" || Array.isArray(value)) throw new TypeError(label + " expects an object.");
  return Object.keys(value).map(key => {
    if (forbidden.has(key)) throw new TypeError(label + " rejects unsafe keys.");
    const d = Object.getOwnPropertyDescriptor(value, key);
    if (!d || !Object.hasOwn(d, "value")) throw new TypeError(label + " rejects accessor properties.");
    return [key, d.value];
  });
};
const denseArray = (value, label) => {
  if (!Array.isArray(value)) throw new TypeError(label + " expects an array.");
  return Array.from({ length: value.length }, (_, i) => {
    const d = Object.getOwnPropertyDescriptor(value, String(i));
    if (!d || !Object.hasOwn(d, "value")) throw new TypeError(label + " rejects sparse arrays and accessors.");
    return d.value;
  });
};
const finiteNumber = (value, label) => {
  if (typeof value !== "number" || !Number.isFinite(value)) throw new TypeError(label + " expects finite numbers.");
  return value;
};
const safeInteger = (value, label) => {
  if (!Number.isSafeInteger(value)) throw new TypeError(label + " expects a safe integer.");
  return value;
};
const text = (value, label) => {
  if (typeof value !== "string") throw new TypeError(label + " expects a string.");
  return value;
};
const getIteratorNext = (iterator, label) => {
  if (!iterator || (typeof iterator !== "object" && typeof iterator !== "function")) throw new TypeError(label + " expects a CORE iterator.");
  const marker = Object.getOwnPropertyDescriptor(iterator, "__coreIterator");
  const next = Object.getOwnPropertyDescriptor(iterator, "next");
  if (!marker || !Object.hasOwn(marker, "value") || marker.value !== true ||
      !next || !Object.hasOwn(next, "value") || typeof next.value !== "function") {
    throw new TypeError(label + " expects a safe CORE iterator.");
  }
  return next.value;
};
const iteratorNext = (iterator, label) => getIteratorNext(iterator, label).call(iterator);
const checkedRange = (value, label, max = 100000) => {
  const n = safeInteger(value, label);
  if (n < 0 || n > max) throw new RangeError(label + " is outside the supported range.");
  return n;
};
const cloneJsonValue = (value, depth = 0) => {
  if (depth > 100) throw new RangeError("JSON nesting exceeds 100 levels.");
  if (value === null || typeof value === "string" || typeof value === "boolean") return value;
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new TypeError("JSON cannot contain non-finite numbers.");
    return value;
  }
  if (Array.isArray(value)) return denseArray(value, "JSON").map(item => cloneJsonValue(item, depth + 1));
  const result = Object.create(null);
  for (const [key, item] of ownEntries(value, "JSON")) result[key] = cloneJsonValue(item, depth + 1);
  return result;
};
const csvCell = value => {
  const s = value == null ? "" : String(value);
  return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
};
function parseCsv(source, delimiter = ",") {
  const input = text(source, "csvParse");
  const sep = text(delimiter, "csvParse delimiter");
  if (sep.length !== 1 || sep === '"' || sep === "\r" || sep === "\n") throw new TypeError("CSV delimiter must be one non-quote, non-newline character.");
  const rows = [];
  let row = [], cell = "", quoted = false, afterQuote = false;
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (quoted) {
      if (ch === '"' && input[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') { quoted = false; afterQuote = true; }
      else cell += ch;
    } else if (afterQuote) {
      if (ch === sep) { row.push(cell); cell = ""; afterQuote = false; }
      else if (ch === "\n" || ch === "\r") {
        if (ch === "\r" && input[i + 1] === "\n") i++;
        row.push(cell); rows.push(row); row = []; cell = ""; afterQuote = false;
      } else throw new SyntaxError("Unexpected character after a quoted CSV field at offset " + i + ".");
    } else if (ch === '"' && cell.length === 0) quoted = true;
    else if (ch === sep) { row.push(cell); cell = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && input[i + 1] === "\n") i++;
      row.push(cell); rows.push(row); row = []; cell = "";
    } else if (ch === '"') throw new SyntaxError("Unexpected quote in an unquoted CSV field at offset " + i + ".");
    else cell += ch;
  }
  if (quoted) throw new SyntaxError("Unclosed quoted CSV field.");
  if (afterQuote || cell.length || row.length) { row.push(cell); rows.push(row); }
  return rows;
}
function makeRegex(pattern, flags = "") {
  const p = text(pattern, "regex");
  const f = text(flags, "regex flags");
  if (p.length > 2000) throw new RangeError("Regex pattern exceeds 2000 characters.");
  if (!/^(?!.*(.).*\1)[dgimsuvy]*$/.test(f) || new Set(f).size !== f.length) throw new TypeError("Regex flags are invalid or duplicated.");
  if (/\\[1-9]|\(\?[=!<]|\(\?>|\(\?\(/.test(p)) throw new TypeError("Regex backreferences, lookarounds, and advanced groups are not supported by CORE safe regex.");
  if (/\([^)]*[+*][^)]*\)[+*{]/.test(p) || /(?:\*|\+|\{\d+(?:,\d*)?\}){2}/.test(p)) throw new TypeError("Potentially catastrophic nested regex quantifiers are rejected.");
  return new RegExp(p, f);
}
function randomUnit(seed) {
  if (seed === undefined) return Math.random();
  let state = safeInteger(seed, "random seed") >>> 0; if (!state) state = 0x6d2b79f5;
  state ^= state << 13; state ^= state >>> 17; state ^= state << 5;
  return (state >>> 0) / 4294967296;
}
const normalizePosixPath = (value, label) => {
  const input = text(value, label);
  if (input.includes("\0")) throw new TypeError("Paths cannot contain null bytes.");
  const absolute = input.startsWith("/");
  const parts = [];
  for (const part of input.split("/")) {
    if (!part || part === ".") continue;
    if (part === "..") {
      if (parts.length && parts[parts.length - 1] !== "..") parts.pop();
      else if (!absolute) parts.push("..");
    } else parts.push(part);
  }
  const result = (absolute ? "/" : "") + parts.join("/");
  return result || (absolute ? "/" : ".");
};
const thisPathBasename = value => {
  const path = normalizePosixPath(value, "pathBasename");
  return path === "/" ? "/" : path.slice(path.lastIndexOf("/") + 1);
};
const thisPathDirname = value => {
  const path = normalizePosixPath(value, "pathDirname");
  if (path === "/") return "/";
  const index = path.lastIndexOf("/");
  return index < 0 ? "." : index === 0 ? "/" : path.slice(0, index);
};
const thisPathExtname = value => {
  const base = thisPathBasename(value), index = base.lastIndexOf(".");
  return base === "/" || index <= 0 ? "" : base.slice(index);
};
export const CORE_STANDARD_LIBRARY = Object.freeze({
  ...CORE_PYTHON_INSPIRED_FUNCTIONS,
  mathComb(n, r) {
    n = safeInteger(n, "mathComb"); r = safeInteger(r, "mathComb");
    if (n < 0 || r < 0 || r > n || n > 170) throw new RangeError("mathComb requires 0 <= r <= n <= 170.");
    r = Math.min(r, n - r); let out = 1;
    for (let i = 1; i <= r; i++) out = out * (n - r + i) / i;
    return out;
  },
  mathPerm(n, r = n) {
    n = safeInteger(n, "mathPerm"); r = safeInteger(r, "mathPerm");
    if (n < 0 || r < 0 || r > n || n > 170) throw new RangeError("mathPerm requires 0 <= r <= n <= 170.");
    let out = 1; for (let i = 0; i < r; i++) out *= n - i; return out;
  },
  mathIsFinite(value) { return typeof value === "number" && Number.isFinite(value); },
  mathIsNaN(value) { return typeof value === "number" && Number.isNaN(value); },
  mathSign(value) { return Math.sign(finiteNumber(value, "mathSign")); },
  mathCbrt(value) { return Math.cbrt(finiteNumber(value, "mathCbrt")); },
  mathExpm1(value) { return Math.expm1(finiteNumber(value, "mathExpm1")); },
  mathLog1p(value) { return Math.log1p(finiteNumber(value, "mathLog1p")); },
  mathTrunc(value) { return Math.trunc(finiteNumber(value, "mathTrunc")); },
  mathFmod(a, b) { a = finiteNumber(a, "mathFmod"); b = finiteNumber(b, "mathFmod"); if (!b) throw new RangeError("mathFmod divisor cannot be zero."); return a % b; },
  mathIsClose(a, b, tolerance = 1e-9) {
    a = finiteNumber(a, "mathIsClose"); b = finiteNumber(b, "mathIsClose"); tolerance = finiteNumber(tolerance, "mathIsClose");
    if (tolerance < 0) throw new RangeError("Tolerance cannot be negative.");
    return Math.abs(a - b) <= tolerance * Math.max(1, Math.abs(a), Math.abs(b));
  },
  statsSum(values) { return denseArray(values, "statsSum").reduce((s, v) => s + finiteNumber(v, "statsSum"), 0); },
  statsMean(values) { const a = denseArray(values, "statsMean"); if (!a.length) throw new RangeError("statsMean requires values."); return a.reduce((s,v)=>s+finiteNumber(v,"statsMean"),0)/a.length; },
  statsMedian(values) { const a = denseArray(values, "statsMedian").map(v=>finiteNumber(v,"statsMedian")).sort((x,y)=>x-y); if (!a.length) throw new RangeError("statsMedian requires values."); const m=Math.floor(a.length/2); return a.length%2?a[m]:(a[m-1]+a[m])/2; },
  statsMode(values) { const a=denseArray(values,"statsMode"); if(!a.length) throw new RangeError("statsMode requires values."); const counts=new Map(); for(const v of a) counts.set(v,(counts.get(v)||0)+1); let best=0,out=[]; for(const [v,c] of counts){if(c>best){best=c;out=[v]}else if(c===best)out.push(v)} return out; },
  statsVariance(values, sample = false) { const a=denseArray(values,"statsVariance").map(v=>finiteNumber(v,"statsVariance")); if(!a.length || (sample && a.length<2)) throw new RangeError("Not enough values for variance."); const mean=a.reduce((s,v)=>s+v,0)/a.length; return a.reduce((s,v)=>s+(v-mean)**2,0)/(a.length-(sample?1:0)); },
  statsStdDev(values, sample = false) { const a=denseArray(values,"statsStdDev").map(v=>finiteNumber(v,"statsStdDev")); if(!a.length || (sample && a.length<2)) throw new RangeError("Not enough values for standard deviation."); const mean=a.reduce((s,v)=>s+v,0)/a.length; return Math.sqrt(a.reduce((s,v)=>s+(v-mean)**2,0)/(a.length-(sample?1:0))); },
  statsPercentile(values, percentile) { const a=denseArray(values,"statsPercentile").map(v=>finiteNumber(v,"statsPercentile")).sort((x,y)=>x-y); const p=finiteNumber(percentile,"statsPercentile"); if(!a.length||p<0||p>100) throw new RangeError("Percentile requires data and a value from 0 to 100."); const pos=(a.length-1)*p/100, lo=Math.floor(pos), hi=Math.ceil(pos); return a[lo]+(a[hi]-a[lo])*(pos-lo); },

  strStrip(value, chars = " \t\n\r") { return text(value,"strStrip").replace(new RegExp("^[ "+text(chars,"strStrip chars").replace(/[.*+?^${}()|[\]\\]/g,"\\$&")+"]+|[ "+chars.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")+"]+$","g"),""); },
  strSwapCase(value) { return Array.from(text(value,"strSwapCase"), c => c === c.toUpperCase() ? c.toLowerCase() : c.toUpperCase()).join(""); },
  strCenter(value, width, fill = " ") { const s=text(value,"strCenter"), n=checkedRange(width,"strCenter",100000), f=text(fill,"strCenter fill"); if(!f) throw new RangeError("Fill cannot be empty."); const left=Math.max(0,n-s.length), a=Math.floor(left/2); return f.repeat(Math.ceil(a/f.length)).slice(0,a)+s+f.repeat(Math.ceil((left-a)/f.length)).slice(0,left-a); },
  strPartition(value, separator) { const s=text(value,"strPartition"), sep=text(separator,"strPartition separator"); if(!sep) throw new RangeError("Separator cannot be empty."); const i=s.indexOf(sep); return i<0?[s,"",""]:[s.slice(0,i),sep,s.slice(i+sep.length)]; },
  strRPartition(value, separator) { const s=text(value,"strRPartition"), sep=text(separator,"strRPartition separator"); if(!sep) throw new RangeError("Separator cannot be empty."); const i=s.lastIndexOf(sep); return i<0?["","",s]:[s.slice(0,i),sep,s.slice(i+sep.length)]; },
  strRemovePrefix(value, prefix) { const s=text(value,"strRemovePrefix"), p=text(prefix,"strRemovePrefix prefix"); return s.startsWith(p)?s.slice(p.length):s; },
  strRemoveSuffix(value, suffix) { const s=text(value,"strRemoveSuffix"), p=text(suffix,"strRemoveSuffix suffix"); return p && s.endsWith(p)?s.slice(0,-p.length):s; },
  strEncodeUri(value) { return encodeURIComponent(text(value,"strEncodeUri")); },
  strDecodeUri(value) { return decodeURIComponent(text(value,"strDecodeUri")); },
  strEncodeBase64(value) { const s=text(value,"strEncodeBase64"); const bytes=new TextEncoder().encode(s); let binary=""; for(const b of bytes) binary+=String.fromCharCode(b); return btoa(binary); },
  strDecodeBase64(value) { const s=text(value,"strDecodeBase64"); const binary=atob(s); const bytes=Uint8Array.from(binary,c=>c.charCodeAt(0)); return new TextDecoder("utf-8",{fatal:true}).decode(bytes); },

  setUnion(left,right) { return [...new Set([...denseArray(left,"setUnion"),...denseArray(right,"setUnion")])]; },
  setIntersection(left,right) { const b=new Set(denseArray(right,"setIntersection")); return [...new Set(denseArray(left,"setIntersection").filter(v=>b.has(v)))]; },
  setDifference(left,right) { const b=new Set(denseArray(right,"setDifference")); return [...new Set(denseArray(left,"setDifference").filter(v=>!b.has(v)))]; },
  setSymmetricDifference(left,right) { const a=denseArray(left,"setSymmetricDifference"),b=denseArray(right,"setSymmetricDifference"); const as=new Set(a),bs=new Set(b); return [...new Set([...a.filter(v=>!bs.has(v)),...b.filter(v=>!as.has(v))])]; },
  arrayTake(values,count) { return denseArray(values,"arrayTake").slice(0,checkedRange(count,"arrayTake")); },
  arrayDrop(values,count) { return denseArray(values,"arrayDrop").slice(checkedRange(count,"arrayDrop")); },
  arrayWindow(values,size,step=1) { const a=denseArray(values,"arrayWindow"),n=checkedRange(size,"arrayWindow",10000),s=checkedRange(step,"arrayWindow",10000); if(!n||!s) throw new RangeError("Window size and step must be positive."); const out=[]; for(let i=0;i+n<=a.length;i+=s) out.push(a.slice(i,i+n)); return out; },
  arrayGroupBy(values, keyName) { const a=denseArray(values,"arrayGroupBy"), key=text(keyName,"arrayGroupBy key"), out=Object.create(null); if(forbidden.has(key)) throw new TypeError("Unsafe group key."); for(const item of a){ if(!item||typeof item!=="object"||!Object.hasOwn(item,key)) throw new TypeError("Every grouped item must have the requested own key."); const d=Object.getOwnPropertyDescriptor(item,key); if(!d||!Object.hasOwn(d,"value")) throw new TypeError("Grouped keys must be own data properties."); const k=String(d.value); (out[k]??=[]).push(item); } return out; },
  arrayPartition(values,size) { const a=denseArray(values,"arrayPartition"), n=checkedRange(size,"arrayPartition",10000); if(!n) throw new RangeError("Partition size must be positive."); const out=[]; for(let i=0;i<a.length;i+=n) out.push(a.slice(i,i+n)); return out; },
  arrayShuffle(values, seed) { const a=denseArray(values,"arrayShuffle"); let state=seed===undefined?0x9e3779b9:safeInteger(seed,"arrayShuffle seed")>>>0; if(seed===undefined){ for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];} return a; } const random=()=>{state^=state<<13;state^=state>>>17;state^=state<<5;return (state>>>0)/4294967296;}; for(let i=a.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[a[i],a[j]]=[a[j],a[i]];} return a; },

  dictHas(value,key) { const k=text(key,"dictHas key"); return Object.hasOwn(Object.fromEntries(ownEntries(value,"dictHas")),k); },
  dictKeys(value) { return ownEntries(value,"dictKeys").map(([k])=>k); },
  dictValues(value) { return ownEntries(value,"dictValues").map(([,v])=>v); },
  dictEntries(value) { return ownEntries(value,"dictEntries"); },
  dictPop(value,key) { const entries=ownEntries(value,"dictPop"), k=text(key,"dictPop key"), found=entries.find(([name])=>name===k); if(!found) throw new RangeError("Dictionary key does not exist."); const out=Object.create(null); for(const [name,v] of entries) if(name!==k) out[name]=v; return {value:found[1],rest:out}; },
  dictClear(value) { ownEntries(value,"dictClear"); return Object.create(null); },

  jsonParse(source) { const parsed=JSON.parse(text(source,"jsonParse")); return cloneJsonValue(parsed); },
  jsonStringify(value, space = 0) { const indent=checkedRange(space,"jsonStringify space",10); return JSON.stringify(cloneJsonValue(value),null,indent); },
  csvParse(source, delimiter = ",") { return parseCsv(source,delimiter); },
  csvStringify(rows, delimiter = ",") { const sep=text(delimiter,"csvStringify delimiter"); if(sep.length!==1||sep==='"'||/[\r\n]/.test(sep)) throw new TypeError("CSV delimiter must be one non-quote, non-newline character."); return denseArray(rows,"csvStringify").map(row=>denseArray(row,"csvStringify row").map(csvCell).join(sep)).join("\r\n"); },
  csvToObjects(source, delimiter = ",") { const rows=parseCsv(source,delimiter); if(!rows.length) return []; const headers=rows[0]; if(new Set(headers).size!==headers.length||headers.some(h=>forbidden.has(h))) throw new TypeError("CSV headers must be unique and safe."); return rows.slice(1).map(row=>{const out=Object.create(null); headers.forEach((h,i)=>out[h]=row[i]??""); return out;}); },
  regexTest(pattern, value, flags = "") { return makeRegex(pattern,flags).test(text(value,"regexTest value")); },
  regexMatch(pattern, value, flags = "") { const re=makeRegex(pattern,flags.replace("g","")); const m=re.exec(text(value,"regexMatch value")); return m?{match:m[0],groups:m.slice(1),index:m.index}:null; },
  regexFindAll(pattern, value, flags = "") { const re=makeRegex(pattern,flags.includes("g")?flags:flags+"g"); const s=text(value,"regexFindAll value"), out=[]; let m; while((m=re.exec(s))!==null){out.push({match:m[0],groups:m.slice(1),index:m.index}); if(!m[0]) re.lastIndex++; if(out.length>10000) throw new RangeError("Regex result limit exceeded.");} return out; },
  regexReplace(pattern, value, replacement, flags = "") { return text(value,"regexReplace value").replace(makeRegex(pattern,flags),text(replacement,"regexReplace replacement")); },

  pathNormalize(value) { return normalizePosixPath(value, "pathNormalize"); },
  pathJoin(...values) {
    if (!values.length) return ".";
    let joined = "";
    for (const value of values) {
      const part = text(value, "pathJoin");
      if (part.includes("\0")) throw new TypeError("Paths cannot contain null bytes.");
      if (part.startsWith("/")) joined = part;
      else if (part) joined = joined ? joined.replace(/\/+$/, "") + "/" + part : part;
    }
    return normalizePosixPath(joined || ".", "pathJoin");
  },
  pathBasename(value) {
    const path = normalizePosixPath(value, "pathBasename");
    if (path === "/") return "/";
    return path.slice(path.lastIndexOf("/") + 1);
  },
  pathDirname(value) {
    const path = normalizePosixPath(value, "pathDirname");
    if (path === "/") return "/";
    const index = path.lastIndexOf("/");
    if (index < 0) return ".";
    if (index === 0) return "/";
    return path.slice(0, index);
  },
  pathExtname(value) {
    const base = thisPathBasename(value);
    if (base === "/" || base === "." || base === "..") return "";
    const index = base.lastIndexOf(".");
    return index <= 0 ? "" : base.slice(index);
  },
  pathStem(value) {
    const base = thisPathBasename(value), ext = thisPathExtname(value);
    return ext ? base.slice(0, -ext.length) : base;
  },
  pathIsAbsolute(value) { return text(value, "pathIsAbsolute").startsWith("/"); },
  pathSplit(value) { return [thisPathDirname(value), thisPathBasename(value)]; },
  pathRelative(from, to) {
    const a = normalizePosixPath(from, "pathRelative"), b = normalizePosixPath(to, "pathRelative");
    if (a.startsWith("/") !== b.startsWith("/")) throw new RangeError("pathRelative requires paths with the same absolute/relative form.");
    const left = a.split("/").filter(Boolean), right = b.split("/").filter(Boolean);
    let common = 0;
    while (common < left.length && common < right.length && left[common] === right[common]) common++;
    const result = [...Array(left.length - common).fill(".."), ...right.slice(common)].join("/");
    return result || ".";
  },
  pathIsWithin(parent, candidate) {
    const base = normalizePosixPath(parent, "pathIsWithin"), target = normalizePosixPath(candidate, "pathIsWithin");
    if (base.startsWith("/") !== target.startsWith("/")) return false;
    return base === target || (base === "/" ? target.startsWith("/") : target.startsWith(base + "/"));
  },

  dateNow() { return new Date().toISOString(); },
  dateParse(value) { const d=new Date(text(value,"dateParse")); if(!Number.isFinite(d.getTime())) throw new RangeError("Invalid date."); return d.toISOString(); },
  dateTimestamp(value) { const d=new Date(value); if(!Number.isFinite(d.getTime())) throw new RangeError("Invalid date."); return d.getTime(); },
  dateFromTimestamp(value) { const n=finiteNumber(value,"dateFromTimestamp"); const d=new Date(n); if(!Number.isFinite(d.getTime())) throw new RangeError("Timestamp is outside supported range."); return d.toISOString(); },
  dateFormatParts(value) { const d=new Date(value); if(!Number.isFinite(d.getTime())) throw new RangeError("Invalid date."); return {year:d.getUTCFullYear(),month:d.getUTCMonth()+1,day:d.getUTCDate(),weekday:d.getUTCDay(),hour:d.getUTCHours(),minute:d.getUTCMinutes(),second:d.getUTCSeconds(),millisecond:d.getUTCMilliseconds()}; },

  randomFloat(seed) { return randomUnit(seed); },
  randomInt(min, max, seed) {
    min = safeInteger(min, "randomInt min"); max = safeInteger(max, "randomInt max");
    if (max < min || max - min > 1000000000) throw new RangeError("randomInt requires an ordered range no wider than one billion.");
    return min + Math.floor(randomUnit(seed) * (max - min + 1));
  },
  randomChoice(values, seed) {
    const a = denseArray(values, "randomChoice"); if (!a.length) throw new RangeError("randomChoice requires a non-empty array.");
    return a[Math.floor(randomUnit(seed) * a.length)];
  },
  randomSample(values, count, seed) {
    const a = denseArray(values, "randomSample"), n = checkedRange(count, "randomSample", a.length);
    let state = seed === undefined ? null : safeInteger(seed, "randomSample seed") >>> 0;
    const random = () => {
      if (state === null) return Math.random();
      if (!state) state = 0x6d2b79f5;
      state ^= state << 13; state ^= state >>> 17; state ^= state << 5;
      return (state >>> 0) / 4294967296;
    };
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a.slice(0, n);
  },

  iterChain(...collections) {
    const out = [];
    for (const collection of collections) { out.push(...denseArray(collection, "iterChain")); if (out.length > 10000) throw new RangeError("iterChain output limit exceeded."); }
    return out;
  },
  iterRepeat(value, count) { const n = checkedRange(count, "iterRepeat", 10000); return Array.from({length:n},()=>value); },
  iterCount(start, step, count) {
    start = finiteNumber(start, "iterCount start"); step = finiteNumber(step, "iterCount step");
    const n = checkedRange(count, "iterCount", 10000); return Array.from({length:n},(_,i)=>start+i*step);
  },
  iterProduct(...collections) {
    const inputs = collections.map(value => denseArray(value, "iterProduct"));
    if (!inputs.length) return [[]];
    let out = [[]];
    for (const values of inputs) {
      const next = [];
      for (const prefix of out) for (const value of values) { next.push([...prefix, value]); if (next.length > 10000) throw new RangeError("iterProduct output limit exceeded."); }
      out = next;
    }
    return out;
  },
  iterCombinations(values, size) {
    const a = denseArray(values, "iterCombinations"), k = checkedRange(size, "iterCombinations", a.length), out = [], path = [];
    const visit = start => {
      if (path.length === k) { out.push([...path]); if (out.length > 10000) throw new RangeError("iterCombinations output limit exceeded."); return; }
      for (let i = start; i <= a.length - (k - path.length); i++) { path.push(a[i]); visit(i + 1); path.pop(); }
    };
    visit(0); return out;
  },
  iterPermutations(values, size) {
    const a = denseArray(values, "iterPermutations"), k = checkedRange(size, "iterPermutations", a.length), out = [], path = [], used = new Array(a.length).fill(false);
    const visit = () => {
      if (path.length === k) { out.push([...path]); if (out.length > 10000) throw new RangeError("iterPermutations output limit exceeded."); return; }
      for (let i = 0; i < a.length; i++) if (!used[i]) { used[i] = true; path.push(a[i]); visit(); path.pop(); used[i] = false; }
    };
    visit(); return out;
  },
  iterGroupBy(values) {
    const a = denseArray(values, "iterGroupBy"), groups = [];
    for (const value of a) {
      const last = groups[groups.length - 1];
      if (last && Object.is(last.value, value)) last.items.push(value);
      else groups.push({value, items:[value]});
    }
    return groups;
  },

  counterCreate(values) {
    const out = Object.create(null);
    for (const value of denseArray(values, "counterCreate")) {
      const key = String(value); if (forbidden.has(key)) throw new TypeError("counterCreate rejects unsafe keys.");
      out[key] = (out[key] ?? 0) + 1;
    }
    return out;
  },
  counterMostCommon(counter, limit = 0) {
    const entries = ownEntries(counter, "counterMostCommon").map(([key,value]) => [key, finiteNumber(value, "counterMostCommon")]);
    const n = checkedRange(limit, "counterMostCommon limit", entries.length);
    entries.sort((a,b)=>b[1]-a[1]); return n ? entries.slice(0,n) : entries;
  },
  dequeAppend(values, value) { return [...denseArray(values, "dequeAppend"), value]; },
  dequeAppendLeft(values, value) { return [value, ...denseArray(values, "dequeAppendLeft")]; },
  dequePop(values) { const a=denseArray(values,"dequePop"); if(!a.length) throw new RangeError("Cannot pop an empty deque."); return {value:a[a.length-1],rest:a.slice(0,-1)}; },
  dequePopLeft(values) { const a=denseArray(values,"dequePopLeft"); if(!a.length) throw new RangeError("Cannot pop an empty deque."); return {value:a[0],rest:a.slice(1)}; },
  dequeRotate(values, steps = 1) {
    const a=denseArray(values,"dequeRotate"); if(!a.length) return a;
    const n=safeInteger(steps,"dequeRotate steps")%a.length, shift=(n+a.length)%a.length;
    return shift ? [...a.slice(-shift),...a.slice(0,-shift)] : a;
  },

  bisectLeft(values, target) {
    const a=denseArray(values,"bisectLeft"); let lo=0,hi=a.length;
    while(lo<hi){const mid=(lo+hi)>>1;if(a[mid]<target)lo=mid+1;else hi=mid;} return lo;
  },
  bisectRight(values, target) {
    const a=denseArray(values,"bisectRight"); let lo=0,hi=a.length;
    while(lo<hi){const mid=(lo+hi)>>1;if(a[mid]<=target)lo=mid+1;else hi=mid;} return lo;
  },
  heapify(values) {
    const a=denseArray(values,"heapify").map(v=>finiteNumber(v,"heapify"));
    const down = i => { while(true){let smallest=i,l=i*2+1,r=l+1;if(l<a.length&&a[l]<a[smallest])smallest=l;if(r<a.length&&a[r]<a[smallest])smallest=r;if(smallest===i)break;[a[i],a[smallest]]=[a[smallest],a[i]];i=smallest;} };
    for(let i=Math.floor(a.length/2)-1;i>=0;i--)down(i); return a;
  },
  heapPush(values, value) {
    const a=denseArray(values,"heapPush").map(v=>finiteNumber(v,"heapPush")); let i=a.length; a.push(finiteNumber(value,"heapPush value"));
    while(i>0){const p=Math.floor((i-1)/2);if(a[p]<=a[i])break;[a[p],a[i]]=[a[i],a[p]];i=p;} return a;
  },
  heapPop(values) {
    const a=denseArray(values,"heapPop").map(v=>finiteNumber(v,"heapPop")); if(!a.length) throw new RangeError("Cannot pop an empty heap.");
    const value=a[0],last=a.pop();
    if(a.length){a[0]=last;let i=0;while(true){let s=i,l=i*2+1,r=l+1;if(l<a.length&&a[l]<a[s])s=l;if(r<a.length&&a[r]<a[s])s=r;if(s===i)break;[a[i],a[s]]=[a[s],a[i]];i=s;}}
    return {value,rest:a};
  },
  typeName(value) {
    if (value === null) return "null";
    if (Array.isArray(value)) return "array";
    const iteratorMarker = value && (typeof value === "object" || typeof value === "function") ? Object.getOwnPropertyDescriptor(value, "__coreIterator") : null;
    const functionMarker = value && (typeof value === "object" || typeof value === "function") ? Object.getOwnPropertyDescriptor(value, "__coreFunction") : null;
    if (iteratorMarker && Object.hasOwn(iteratorMarker, "value") && iteratorMarker.value === true) return "iterator";
    if (functionMarker && Object.hasOwn(functionMarker, "value") && functionMarker.value === true) return "function";
    if (Number.isInteger(value)) return "integer";
    if (typeof value === "number") return "number";
    if (typeof value === "object") return "object";
    return typeof value;
  },
  typeIs(value, expected) {
    const name = text(expected, "typeIs").toLowerCase();
    let actual;
    if (value === null) actual = "null";
    else if (Array.isArray(value)) actual = "array";
    else {
      const marker = value && (typeof value === "object" || typeof value === "function") ? Object.getOwnPropertyDescriptor(value, "__coreIterator") : null;
      const fnMarker = value && (typeof value === "object" || typeof value === "function") ? Object.getOwnPropertyDescriptor(value, "__coreFunction") : null;
      actual = marker && Object.hasOwn(marker, "value") && marker.value === true ? "iterator"
        : fnMarker && Object.hasOwn(fnMarker, "value") && fnMarker.value === true ? "function"
        : Number.isInteger(value) ? "integer" : typeof value === "number" ? "number" : typeof value;
    }
    return name === actual || (name === "number" && actual === "integer");
  },
  valueIsNull(value) { return value === null || value === undefined; },
  valueIsTruthy(value) { return Boolean(value); },
  valueIsFalsy(value) { return !value; },
  valueToString(value) { return value === null ? "null" : value === undefined ? "undefined" : String(value); },
  valueToNumber(value) { const n = Number(value); if (!Number.isFinite(n)) throw new TypeError("valueToNumber expects a finite numeric conversion."); return n; },
  valueToInteger(value) { const n = Number(value); if (!Number.isSafeInteger(n)) throw new TypeError("valueToInteger expects a safe integer conversion."); return n; },
  valueToBoolean(value) { return Boolean(value); },
  arrayCopy(values) { return denseArray(values, "arrayCopy"); },
  arrayInsert(values, index, value) { const a=denseArray(values,"arrayInsert"), i=safeInteger(index,"arrayInsert index"); if(i < -a.length-1 || i > a.length) throw new RangeError("arrayInsert index is out of range."); a.splice(i<0?Math.max(0,a.length+i):i,0,value); return a; },
  arrayRemoveAt(values, index) { const a=denseArray(values,"arrayRemoveAt"), i=safeInteger(index,"arrayRemoveAt index"); if(i < -a.length || i >= a.length) throw new RangeError("arrayRemoveAt index is out of range."); const at=i<0?a.length+i:i; const value=a.splice(at,1)[0]; return {value,rest:a}; },
  arrayReplace(values, index, value) { const a=denseArray(values,"arrayReplace"), i=safeInteger(index,"arrayReplace index"); if(i < -a.length || i >= a.length) throw new RangeError("arrayReplace index is out of range."); a[i<0?a.length+i:i]=value; return a; },
  arrayCount(values, target) { return denseArray(values,"arrayCount").filter(value=>Object.is(value,target)).length; },
  arrayMin(values) { const a=denseArray(values,"arrayMin").map(v=>finiteNumber(v,"arrayMin")); if(!a.length) throw new RangeError("arrayMin requires values."); return a.reduce((best,value)=>Math.min(best,value),Infinity); },
  arrayMax(values) { const a=denseArray(values,"arrayMax").map(v=>finiteNumber(v,"arrayMax")); if(!a.length) throw new RangeError("arrayMax requires values."); return a.reduce((best,value)=>Math.max(best,value),-Infinity); },
  dictGet(value, key, fallback = null) { const k=text(key,"dictGet key"); const entries=ownEntries(value,"dictGet"); const found=entries.find(([name])=>name===k); return found ? found[1] : fallback; },
  dictSet(value, key, item) { const entries=ownEntries(value,"dictSet"), k=text(key,"dictSet key"); if(forbidden.has(k)) throw new TypeError("dictSet rejects unsafe keys."); const out=Object.create(null); for(const [name,v] of entries) out[name]=v; out[k]=item; return out; },
  dictMerge(...values) { const out=Object.create(null); for(const value of values) for(const [key,item] of ownEntries(value,"dictMerge")) out[key]=item; return out; },
  dictFromEntries(entries) { const out=Object.create(null); for(const pair of denseArray(entries,"dictFromEntries")) { const row=denseArray(pair,"dictFromEntries pair"); if(row.length!==2) throw new TypeError("Each dictionary entry must contain exactly two values."); const key=text(row[0],"dictFromEntries key"); if(forbidden.has(key)) throw new TypeError("Unsafe dictionary key."); out[key]=row[1]; } return out; },
  bytesFromHex(value) { const s=text(value,"bytesFromHex"); if(s.length%2 || !/^(?:[0-9a-fA-F]{2})*$/.test(s)) throw new TypeError("Hex input must contain complete byte pairs."); return Array.from({length:s.length/2},(_,i)=>parseInt(s.slice(i*2,i*2+2),16)); },
  bytesToHex(values) { return denseArray(values,"bytesToHex").map(v=>{const n=safeInteger(v,"bytesToHex byte");if(n<0||n>255)throw new RangeError("Byte values must be from 0 to 255.");return n.toString(16).padStart(2,"0");}).join(""); },
  bytesFromBase64(value) { const binary=atob(text(value,"bytesFromBase64")); return Array.from(binary,c=>c.charCodeAt(0)); },
  bytesToBase64(values) { const bytes=denseArray(values,"bytesToBase64").map(v=>{const n=safeInteger(v,"bytesToBase64 byte");if(n<0||n>255)throw new RangeError("Byte values must be from 0 to 255.");return n;}); let binary=""; for(let i=0;i<bytes.length;i+=8192) binary+=String.fromCharCode(...bytes.slice(i,i+8192)); return btoa(binary); },
  textEncodeUtf8(value) { return Array.from(new TextEncoder().encode(text(value,"textEncodeUtf8"))); },
  textDecodeUtf8(values) { const bytes=denseArray(values,"textDecodeUtf8").map(v=>{const n=safeInteger(v,"textDecodeUtf8 byte");if(n<0||n>255)throw new RangeError("Byte values must be from 0 to 255.");return n;}); return new TextDecoder("utf-8",{fatal:true}).decode(new Uint8Array(bytes)); },
  iterCreate(values) { const items=denseArray(values,"iterCreate"); return {__coreIterator:true,values:items,index:0,next(){return this.index>=this.values.length?{done:true,value:null}:{done:false,value:this.values[this.index++]};}}; },
  iterRange(start, stop, step = 1) {
    start=finiteNumber(start,"iterRange start"); stop=finiteNumber(stop,"iterRange stop"); step=finiteNumber(step,"iterRange step");
    if(step===0) throw new RangeError("iterRange step cannot be zero.");
    return {__coreIterator:true,current:start,stop,step,done:step>0?start>=stop:start<=stop,next(){if(this.done)return {done:true,value:null};const value=this.current;this.current+=this.step;if(this.step>0?this.current>=this.stop:this.current<=this.stop)this.done=true;return {done:false,value};}};
  },
  iterTake(iterator, count) {
    getIteratorNext(iterator,"iterTake");
    let remaining=checkedRange(count,"iterTake count",100000);
    return {__coreIterator:true,next(){if(remaining<=0)return {done:true,value:null};remaining--;return iteratorNext(iterator,"iterTake");}};
  },
  iterEnumerate(iterator, start = 0) {
    getIteratorNext(iterator,"iterEnumerate");
    let index=safeInteger(start,"iterEnumerate start");
    return {__coreIterator:true,next(){const item=iteratorNext(iterator,"iterEnumerate");if(item.done)return item;return {done:false,value:[index++,item.value]};}};
  },
  iterZip(...iterators) {
    if(!iterators.length) throw new TypeError("iterZip expects one or more CORE iterators."); iterators.forEach(item=>getIteratorNext(item,"iterZip"));
    return {__coreIterator:true,next(){const values=[];for(const iterator of iterators){const item=iteratorNext(iterator,"iterZip");if(item.done)return {done:true,value:null};values.push(item.value);}return {done:false,value:values};}};
  },
  iterNext(iterator) { return iteratorNext(iterator,"iterNext"); },
  iterCollect(iterator,limit=10000) { getIteratorNext(iterator,"iterCollect"); const max=checkedRange(limit,"iterCollect limit",100000),out=[]; while(out.length<max){const item=iteratorNext(iterator,"iterCollect");if(item.done)return out;out.push(item.value);} if(!iteratorNext(iterator,"iterCollect").done) throw new RangeError("iterCollect limit exceeded."); return out; }
});
