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
export const CORE_STANDARD_LIBRARY = Object.freeze({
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

  dateNow() { return new Date().toISOString(); },
  dateParse(value) { const d=new Date(text(value,"dateParse")); if(!Number.isFinite(d.getTime())) throw new RangeError("Invalid date."); return d.toISOString(); },
  dateTimestamp(value) { const d=new Date(value); if(!Number.isFinite(d.getTime())) throw new RangeError("Invalid date."); return d.getTime(); },
  dateFromTimestamp(value) { const n=finiteNumber(value,"dateFromTimestamp"); const d=new Date(n); if(!Number.isFinite(d.getTime())) throw new RangeError("Timestamp is outside supported range."); return d.toISOString(); },
  dateFormatParts(value) { const d=new Date(value); if(!Number.isFinite(d.getTime())) throw new RangeError("Invalid date."); return {year:d.getUTCFullYear(),month:d.getUTCMonth()+1,day:d.getUTCDate(),weekday:d.getUTCDay(),hour:d.getUTCHours(),minute:d.getUTCMinutes(),second:d.getUTCSeconds(),millisecond:d.getUTCMilliseconds()}; },

  iterCreate(values) { return {__coreIterator:true,values:denseArray(values,"iterCreate"),index:0}; },
  iterNext(iterator) { if(!iterator||iterator.__coreIterator!==true||!Array.isArray(iterator.values)) throw new TypeError("iterNext expects a CORE iterator."); if(iterator.index>=iterator.values.length) return {done:true,value:null}; return {done:false,value:iterator.values[iterator.index++]}; },
  iterCollect(iterator,limit=10000) { if(!iterator||iterator.__coreIterator!==true) throw new TypeError("iterCollect expects a CORE iterator."); const max=checkedRange(limit,"iterCollect limit",100000),out=[]; while(iterator.index<iterator.values.length){if(out.length>=max) throw new RangeError("Iterator collection limit exceeded.");out.push(iterator.values[iterator.index++]);} return out; }
});
