const BASE_URL="https://api.indodax.com";
const DEFAULT_MAX_AGE_MS=90_000;
function symbolOf(s){if(typeof s!=="string"||!/^[A-Z0-9]{5,20}$/.test(s))throw Error("INDODAX_INVALID_SYMBOL");return s;}
function positive(v,k){const n=Number(v);if(!Number.isFinite(n)||n<=0)throw Error("INDODAX_INVALID_FIELD:"+k);return n;}
function nonnegative(v,k){const n=Number(v);if(!Number.isFinite(n)||n<0)throw Error("INDODAX_INVALID_FIELD:"+k);return n;}
function limitOf(v,max,def){const n=v??def;if(!Number.isInteger(n)||n<1||n>max)throw Error("INDODAX_INVALID_LIMIT:1-"+max);return n;}
function fresh(ts,now,max){if(!Number.isFinite(ts)||ts<=0)throw Error("INDODAX_INVALID_SOURCE_TIMESTAMP");const age=now-ts;if(age < -5000)throw Error("INDODAX_SOURCE_TIMESTAMP_IN_FUTURE");if(age>max)throw Error("INDODAX_STALE_DATA");return Math.max(0,age);}
function array(v,e){if(!Array.isArray(v))throw Error(e);return v;}
export function normalizeIndodax24hTicker(payload,{symbol,receivedAt=Date.now(),maxAgeMs=DEFAULT_MAX_AGE_MS}={}){
 const s=symbolOf(symbol),t=Array.isArray(payload)?payload.find(x=>x?.symbol===s):payload;
 if(!t||t.symbol!==s)throw Error("INDODAX_SYMBOL_MISMATCH");
 const sourceTimestamp=Number(t.closeTime),ageMs=fresh(sourceTimestamp,receivedAt,maxAgeMs);
 const baseVolume=nonnegative(t.volume,"volume"),quoteVolume=nonnegative(t.quoteVolume,"quoteVolume");
 const priceChange=Number(t.priceChange),priceChangePercent=Number(t.priceChangePercent);
 if(!Number.isFinite(priceChange)||!Number.isFinite(priceChangePercent))throw Error("INDODAX_INVALID_VOLUME_OR_CHANGE");
 return {source:"INDODAX",endpoint:"/api/v2/ticker/24hr",symbol:s,quoteAsset:s.endsWith("IDR")?"IDR":s.endsWith("USDT")?"USDT":"UNKNOWN",lastPrice:positive(t.lastPrice,"lastPrice"),bidPrice:positive(t.bidPrice,"bidPrice"),askPrice:positive(t.askPrice,"askPrice"),highPrice:positive(t.highPrice,"highPrice"),lowPrice:positive(t.lowPrice,"lowPrice"),baseVolume,quoteVolume,priceChange,priceChangePercent,sourceTimestamp,receivedAt,ageMs,freshness:"FRESH"};
}
export function normalizeIndodaxDepth(payload,{symbol,receivedAt=Date.now()}={}){
 const s=symbolOf(symbol);if(!payload||typeof payload!=="object"||Array.isArray(payload))throw Error("INDODAX_INVALID_ORDER_BOOK");
 const side=(levels,name)=>array(levels,"INDODAX_INVALID_ORDER_BOOK").map((x,i)=>{if(!Array.isArray(x)||x.length<2)throw Error("INDODAX_INVALID_ORDER_BOOK_LEVEL");return {price:positive(x[0],name+"["+i+"].price"),quantity:positive(x[1],name+"["+i+"].quantity")};});
 const bids=side(payload.bids,"bids"),asks=side(payload.asks,"asks");
 if(!bids.length||!asks.length)throw Error("INDODAX_EMPTY_ORDER_BOOK");
 for(let i=1;i<bids.length;i++)if(bids[i].price>bids[i-1].price)throw Error("INDODAX_UNSORTED_BIDS");
 for(let i=1;i<asks.length;i++)if(asks[i].price<asks[i-1].price)throw Error("INDODAX_UNSORTED_ASKS");
 if(bids[0].price>=asks[0].price)throw Error("INDODAX_CROSSED_ORDER_BOOK");
 const spread=asks[0].price-bids[0].price;
 return {source:"INDODAX",endpoint:"/api/v2/depth",symbol:s,bids,asks,bestBid:bids[0],bestAsk:asks[0],spread,spreadPercent:spread/asks[0].price*100,sourceTimestamp:null,receivedAt,timestampQuality:"INGESTION_ONLY",freshness:"RECEIVED"};
}
export function normalizeIndodaxTrades(payload,{symbol,receivedAt=Date.now(),maxAgeMs=DEFAULT_MAX_AGE_MS}={}){
 const s=symbolOf(symbol),rows=array(payload,"INDODAX_INVALID_TRADES");if(!rows.length)throw Error("INDODAX_EMPTY_TRADES");
 const trades=rows.map((t,i)=>{const sourceTimestamp=Number(t?.time),ageMs=fresh(sourceTimestamp,receivedAt,maxAgeMs);if(t.id===undefined||t.id===null||String(t.id)==="")throw Error("INDODAX_INVALID_TRADE_ID");if(typeof t.isBestMatch!=="boolean")throw Error("INDODAX_INVALID_TRADE_FLAG");return {id:String(t.id),price:positive(t.price,"trades["+i+"].price"),quantity:positive(t.qty,"trades["+i+"].qty"),quoteQuantity:positive(t.quoteQty,"trades["+i+"].quoteQty"),sourceTimestamp,ageMs,isBestMatch:t.isBestMatch};});
 for(let i=1;i<trades.length;i++)if(trades[i].sourceTimestamp>trades[i-1].sourceTimestamp)throw Error("INDODAX_TRADES_NOT_NEWEST_FIRST");
 return {source:"INDODAX",endpoint:"/api/v2/trades",symbol:s,trades,sourceTimestamp:trades[0].sourceTimestamp,receivedAt,ageMs:trades[0].ageMs,freshness:"FRESH"};
}
async function publicJson(path,params,{fetchImpl=fetch,timeoutMs=8000}={}){const url=new URL(path,BASE_URL);for(const [k,v] of Object.entries(params))url.searchParams.set(k,String(v));const res=await fetchImpl(url.toString(),{method:"GET",headers:{accept:"application/json"},signal:AbortSignal.timeout(timeoutMs)});if(!res.ok)throw Error("INDODAX_HTTP_ERROR:"+res.status);return res.json();}
export async function fetchIndodax24hTicker(symbol,options={}){const s=symbolOf(symbol),p=await publicJson("/api/v2/ticker/24hr",{symbol:s},options);return normalizeIndodax24hTicker(p,{symbol:s,receivedAt:(options.now??Date.now)(),maxAgeMs:options.maxAgeMs??DEFAULT_MAX_AGE_MS});}
export async function fetchIndodaxDepth(symbol,options={}){const s=symbolOf(symbol),limit=limitOf(options.limit,5000,100),p=await publicJson("/api/v2/depth",{symbol:s,limit},options);return normalizeIndodaxDepth(p,{symbol:s,receivedAt:(options.now??Date.now)()});}
export async function fetchIndodaxTrades(symbol,options={}){const s=symbolOf(symbol),limit=limitOf(options.limit,500,100),p=await publicJson("/api/v2/trades",{symbol:s,limit},options);return normalizeIndodaxTrades(p,{symbol:s,receivedAt:(options.now??Date.now)(),maxAgeMs:options.maxAgeMs??DEFAULT_MAX_AGE_MS});}
export const INDODAX_PUBLIC_MARKET_DATA=Object.freeze({source:"INDODAX",baseUrl:BASE_URL,authentication:"NONE",access:"READ_ONLY",endpoints:Object.freeze({ticker24h:"/api/v2/ticker/24hr",depth:"/api/v2/depth",trades:"/api/v2/trades"})});
