const blocked = new Set(["__proto__","prototype","constructor"]);
const methods = new Set(["GET","HEAD","POST","PUT","PATCH","DELETE","OPTIONS"]);
export class CoreWebPlatformError extends Error {
  constructor(message,code="CORE_WEB_PLATFORM_ERROR"){super(message);this.name="CoreWebPlatformError";this.code=code;}
}
const text=(v,n)=>{if(typeof v!=="string")throw new TypeError(n+" expects a string.");return v;};
function dataEntries(o,n){
  if(!o||typeof o!=="object"||Array.isArray(o))throw new TypeError(n+" expects an object.");
  return Object.keys(o).map(k=>{if(blocked.has(k))throw new TypeError(n+" rejects unsafe keys.");const d=Object.getOwnPropertyDescriptor(o,k);if(!d||!Object.hasOwn(d,"value"))throw new TypeError(n+" rejects accessors.");return[k,d.value];});
}
export function webUrlParse(input,base){
  let u;try{u=base===undefined?new URL(text(input,"webUrlParse")):new URL(text(input,"webUrlParse"),text(base,"webUrlParse base"));}catch{throw new CoreWebPlatformError("Invalid URL.","CORE_WEB_INVALID_URL");}
  const query=Object.create(null);for(const k of new Set(u.searchParams.keys())){const a=u.searchParams.getAll(k);query[k]=a.length===1?a[0]:a;}
  return Object.freeze({href:u.href,origin:u.origin,protocol:u.protocol,host:u.host,hostname:u.hostname,port:u.port,pathname:u.pathname,search:u.search,hash:u.hash,query:Object.freeze(query)});
}
export function webQueryGet(search,key,fallback=null){const v=new URLSearchParams(text(search,"webQueryGet").replace(/^\?/,"")).get(text(key,"webQueryGet key"));return v===null?fallback:v;}
export function webQueryAll(search,key){return new URLSearchParams(text(search,"webQueryAll").replace(/^\?/,"")).getAll(text(key,"webQueryAll key"));}
export function webQueryBuild(o){const p=new URLSearchParams();for(const[k,v]of dataEntries(o,"webQueryBuild")){if(v==null)continue;if(Array.isArray(v)){for(const x of v)if(x!=null)p.append(k,String(x));}else p.set(k,String(v));}return p.toString();}
function routeParts(pattern){
 const s=text(pattern,"webRouteMatch");if(!s.startsWith("/")||s.includes("?")||s.includes("#"))throw new CoreWebPlatformError("Route must be an absolute path without query or hash.","CORE_WEB_INVALID_ROUTE");
 const names=new Set();return s.split("/").slice(1).map((part,i,a)=>{const kind=part.startsWith(":")?"param":part.startsWith("*")?"wildcard":"static",name=kind==="static"?"":part.slice(1);
 if(kind!=="static"){if(!/^[A-Za-z][A-Za-z0-9_]*$/.test(name)||blocked.has(name)||names.has(name)||(kind==="wildcard"&&i!==a.length-1))throw new CoreWebPlatformError("Invalid route parameter.","CORE_WEB_INVALID_ROUTE");names.add(name);}else if(part.includes(":")||part.includes("*"))throw new CoreWebPlatformError("Route parameters must occupy a segment.","CORE_WEB_INVALID_ROUTE");
 return{kind,name,value:part};});
}
export function webRouteMatch(pattern,pathname,method="GET"){
 const parts=routeParts(pattern),path=text(pathname,"pathname").split(/[?#]/,1)[0],verb=text(method,"method").toUpperCase();if(!methods.has(verb))throw new CoreWebPlatformError("Unsupported HTTP method.","CORE_WEB_INVALID_METHOD");
 const actual=path.split("/").slice(1),params=Object.create(null);let i=0;
 for(const p of parts){if(p.kind==="wildcard"){try{params[p.name]=actual.slice(i).map(decodeURIComponent).join("/");}catch{return null;}i=actual.length;break;}if(i>=actual.length)return null;if(p.kind==="static"&&p.value!==actual[i])return null;if(p.kind==="param"){try{params[p.name]=decodeURIComponent(actual[i]);}catch{return null;}}i++;}
 return i===actual.length?Object.freeze({pattern,pathname:path,method:verb,params:Object.freeze(params)}):null;
}
export function webHeaders(input={}){
 const m=new Map();for(const[k,v]of dataEntries(input,"webHeaders")){const name=text(k,"header name").toLowerCase();if(!/^[!#$%&'*+.^_|~0-9a-z-]+$/.test(name))throw new CoreWebPlatformError("Invalid header name.","CORE_WEB_INVALID_HEADER");if(typeof v!=="string"&&typeof v!=="number")throw new TypeError("Header values must be strings or numbers.");const value=String(v);if(/[\r\n]/.test(value))throw new CoreWebPlatformError("Header values cannot contain line breaks.","CORE_WEB_INVALID_HEADER");m.set(name,value);}
 return Object.freeze({get(n){return m.get(text(n,"headers.get").toLowerCase())??null;},has(n){return m.has(text(n,"headers.has").toLowerCase());},entries(){return[...m.entries()];},toObject(){const o=Object.create(null);for(const[k,v]of m)o[k]=v;return o;}});
}
export function webRequest(input){const d=Object.fromEntries(dataEntries(input,"webRequest")),method=String(d.method??"GET").toUpperCase();if(!methods.has(method))throw new CoreWebPlatformError("Unsupported HTTP method.","CORE_WEB_INVALID_METHOD");return Object.freeze({method,url:webUrlParse(String(d.url??"/"),String(d.base??"http://core.local")),headers:webHeaders(d.headers??{}).toObject(),body:d.body??null});}
export function webCookieParse(source){const o=Object.create(null);for(const part of text(source,"webCookieParse").split(";")){const i=part.indexOf("=");if(i<1)continue;const k=part.slice(0,i).trim();if(!k||blocked.has(k)||Object.hasOwn(o,k))continue;const v=part.slice(i+1).trim();try{o[k]=decodeURIComponent(v);}catch{o[k]=v;}}return Object.freeze(o);}
export function webResponse(body="",options={}){const d=Object.fromEntries(dataEntries(options,"webResponse options")),status=d.status??200;if(!Number.isInteger(status)||status<100||status>599)throw new CoreWebPlatformError("HTTP status must be 100..599.","CORE_WEB_INVALID_STATUS");return Object.freeze({status,headers:webHeaders(d.headers??{}).toObject(),body:body==null?"":String(body)});}
export const CORE_WEB_FUNCTIONS=Object.freeze({webUrlParse,webQueryGet,webQueryAll,webQueryBuild,webRouteMatch,webCookieParse});
