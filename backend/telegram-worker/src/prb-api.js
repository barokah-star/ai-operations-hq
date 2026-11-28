const json=(data,status=200,headers={})=>new Response(JSON.stringify(data),{status,headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store",...headers}});
const validDate=s=>{if(typeof s!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(s))return false;const [y,m,d]=s.split("-").map(Number);const date=new Date(Date.UTC(y,m-1,d));return date.getUTCFullYear()===y&&date.getUTCMonth()===m-1&&date.getUTCDate()===d};
const int=(v,min=0,max=10000000)=>Number.isSafeInteger(Number(v))&&Number(v)>=min&&Number(v)<=max;
const settingKeys=new Set(["prices","staff"]);
const validPrices=value=>Array.isArray(value)&&value.length===3&&value.every((p,i)=>p&&typeof p==="object"&&!Array.isArray(p)&&["adult","child","bald","color"].every(k=>int(p[k],0,10000000))&&typeof p.colorAvailable==="boolean"&&typeof p.baldAvailable==="boolean"&&(i===0||(!p.colorAvailable&&Number(p.color)===0)));
const validStaff=value=>Array.isArray(value)&&value.length===3&&value.every(list=>Array.isArray(list)&&list.length<=50&&list.every(n=>typeof n==="string"&&n.trim().length>0&&n.trim().length<=100));
const COOKIE="__Host-prb_session";
const SESSION_SECONDS=8*60*60;
const encoder=new TextEncoder();
const b64url=bytes=>btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/=/g,"").replace(/\+/g,"-").replace(/\//g,"_");
const unb64url=value=>Uint8Array.from(atob(value.replace(/-/g,"+").replace(/_/g,"/")+"===".slice((value.length+3)%4)),c=>c.charCodeAt(0));
function allowedOrigins(env){return (env.PRB_ADMIN_ALLOWED_ORIGINS||"").split(",").map(x=>x.trim()).filter(Boolean);}
function cors(request,env){
  const origin=request.headers.get("Origin")||"";
  if(!origin||!allowedOrigins(env).includes(origin))return {};
  return {"access-control-allow-origin":origin,"access-control-allow-methods":"GET,POST,DELETE,OPTIONS","access-control-allow-headers":"Content-Type","access-control-allow-credentials":"true","vary":"Origin"};
}
async function sign(value,secret){
  const key=await crypto.subtle.importKey("raw",encoder.encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
  return b64url(await crypto.subtle.sign("HMAC",key,encoder.encode(value)));
}
async function issueSession(secret){
  const payload=b64url(encoder.encode(JSON.stringify({exp:Math.floor(Date.now()/1000)+SESSION_SECONDS})));
  return payload+"."+await sign(payload,secret);
}
async function validSession(token,secret){
  if(!token||!secret)return false;
  const [payload,signature,...extra]=token.split(".");
  if(!payload||!signature||extra.length)return false;
  const expected=await sign(payload,secret);
  if(signature.length!==expected.length)return false;
  let diff=0;for(let i=0;i<signature.length;i++)diff|=signature.charCodeAt(i)^expected.charCodeAt(i);
  if(diff)return false;
  try{return JSON.parse(new TextDecoder().decode(unb64url(payload))).exp>Math.floor(Date.now()/1000)}catch{return false}
}
function cookieValue(request){
  const cookies=request.headers.get("Cookie")||"";
  const item=cookies.split(";").map(x=>x.trim()).find(x=>x.startsWith(COOKIE+"="));
  if(!item)return "";
  try{return decodeURIComponent(item.slice(COOKIE.length+1))}catch{return ""}
}
function validPrices(value){
  const keys=["adult","child","bald","color"];
  return Array.isArray(value)&&value.length===3&&value.every((p,i)=>
    p&&typeof p==="object"&&!Array.isArray(p)&&
    keys.every(k=>int(p[k],0,1000000))&&
    typeof p.colorAvailable==="boolean"&&typeof p.baldAvailable==="boolean"&&
    (i===0||(!p.colorAvailable&&Number(p.color)===0))
  );
}
function validStaff(value){
  return Array.isArray(value)&&value.length===3&&value.every(list=>
    Array.isArray(list)&&list.length<=100&&list.every(n=>typeof n==="string"&&n.trim().length>0&&n.trim().length<=60)&&
    new Set(list.map(n=>n.trim().toLocaleLowerCase())).size===list.length
  );
}
function cookieHeader(value,maxAge){
  return COOKIE+"="+(value||"")+"; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age="+maxAge;
}
function sameOrigin(request,env){
  const origin=request.headers.get("Origin");
  return !!origin&&allowedOrigins(env).includes(origin);
}
export async function handlePrbApi(request,env){
  const headers=cors(request,env);
  if(request.method==="OPTIONS")return new Response(null,{status:204,headers});
  const respond=(data,status=200,extra={})=>json(data,status,{...headers,...extra});
  const url=new URL(request.url),parts=url.pathname.split("/").filter(Boolean),resource=parts[2],id=parts[3];
  if(resource==="login"&&request.method==="POST"){
    if(!sameOrigin(request,env))return respond({error:"Origin tidak diizinkan."},403);
    if(!env.PRB_ADMIN_PASSWORD||!env.PRB_ADMIN_SESSION_SECRET||env.PRB_ADMIN_SESSION_SECRET.length<32)return respond({error:"Login PRB Admin belum dikonfigurasi."},503);
    try{
      const body=await request.json();
      const supplied=String(body.password||"");
      if(supplied.length>256||supplied!==env.PRB_ADMIN_PASSWORD)return respond({error:"Password salah."},401);
      const token=await issueSession(env.PRB_ADMIN_SESSION_SECRET);
      return respond({ok:true},200,{"set-cookie":cookieHeader(token,SESSION_SECONDS)});
    }catch{return respond({error:"Format login tidak valid."},400)}
  }
  if(resource==="logout"&&request.method==="POST"){
    if(!sameOrigin(request,env))return respond({error:"Origin tidak diizinkan."},403);
    return respond({ok:true},200,{"set-cookie":cookieHeader("",0)});
  }
  if(resource==="session"&&request.method==="GET"){
    const authenticated=await validSession(cookieValue(request),env.PRB_ADMIN_SESSION_SECRET);
    return respond({authenticated});
  }
  if(!env.PRB_ADMIN_SESSION_SECRET||env.PRB_ADMIN_SESSION_SECRET.length<32)return respond({error:"Autentikasi PRB Admin belum dikonfigurasi."},503);
  if(!await validSession(cookieValue(request),env.PRB_ADMIN_SESSION_SECRET))return respond({error:"Sesi tidak valid atau sudah berakhir."},401);
  if(["POST","DELETE","PUT","PATCH"].includes(request.method)&&!sameOrigin(request,env))return respond({error:"Origin tidak diizinkan."},403);
  if(!env.DB)return respond({error:"Database belum terhubung."},503);
  try{
    let result;
    if(request.method==="GET"&&resource==="bootstrap"){
      const [settings,income,cash]=await Promise.all([
        env.DB.prepare("SELECT setting_key,setting_value FROM prb_settings").all(),
        env.DB.prepare("SELECT * FROM prb_income ORDER BY record_date DESC,created_at DESC LIMIT 10000").all(),
        env.DB.prepare("SELECT * FROM prb_cash ORDER BY record_date DESC,created_at DESC LIMIT 10000").all()
      ]);
      result={settings:Object.fromEntries((settings.results||[]).map(x=>[x.setting_key,JSON.parse(x.setting_value)])),income:income.results||[],cash:cash.results||[]};
    }else if(request.method==="POST"&&resource==="income"){
      const x=await request.json(),keys=["adult","child","bald","color"],quantities=x.qty||{},prices=x.prices||{};
      const valid=typeof x.id==="string"&&x.id.length>0&&x.id.length<=100&&validDate(x.date)&&int(x.branch,0,2)&&String(x.barber||"").trim().length>0&&keys.every(k=>int(quantities[k]??0,0,1000)&&int(prices[k]??0,0,10000000))&&int(x.total,1,20000000)&&int(x.cash,0,20000000)&&int(x.qris,0,20000000)&&Number(x.cash)+Number(x.qris)<=20000000;
      if(!valid)return respond({error:"Data pendapatan tidak valid."},400);
      if(Number(x.branch)!==0&&(Number(quantities.color)!==0||Number(prices.color)!==0))return respond({error:"Layanan semir hitam hanya tersedia di Cabang 1."},400);
      const calculated=keys.reduce((sum,k)=>sum+Number(quantities[k]||0)*Number(prices[k]||0),0);
      if(calculated!==Number(x.total))return respond({error:"Total tidak sesuai dengan jumlah layanan dan harga."},400);
      result=await env.DB.prepare("INSERT INTO prb_income (id,record_date,branch,barber,adult_qty,child_qty,bald_qty,color_qty,adult_price,child_price,bald_price,color_price,total,cash_amount,qris_amount,note) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)").bind(x.id,x.date,Number(x.branch),String(x.barber).trim().slice(0,100),Number(quantities.adult||0),Number(quantities.child||0),Number(quantities.bald||0),Number(quantities.color||0),Number(prices.adult||0),Number(prices.child||0),Number(prices.bald||0),Number(prices.color||0),Number(x.total),Number(x.cash),Number(x.qris),String(x.note||"").slice(0,500)).run();
    }else if(request.method==="POST"&&resource==="cash"){
      const x=await request.json();
      if(typeof x.id!=="string"||!x.id||x.id.length>100||!validDate(x.date)||!int(x.branch,0,2)||!["in","out"].includes(x.type)||!int(x.amount,1,100000000)||!String(x.note||"").trim())return respond({error:"Data kas tidak valid."},400);
      result=await env.DB.prepare("INSERT INTO prb_cash (id,record_date,branch,entry_type,amount,note) VALUES (?,?,?,?,?,?)").bind(x.id,x.date,Number(x.branch),x.type,Number(x.amount),String(x.note).slice(0,500)).run();
    }else if(request.method==="POST"&&resource==="settings"){
      const x=await request.json();
      if(!settingKeys.has(x.key)||typeof x.value==="undefined")return respond({error:"Kunci pengaturan tidak diizinkan."},400);
      if(x.key==="prices"&&!validPrices(x.value))return respond({error:"Format atau nilai harga cabang tidak valid."},400);
      if(x.key==="staff"&&!validStaff(x.value))return respond({error:"Daftar barber tidak valid atau memiliki nama duplikat."},400);
      if(x.key==="prices"&&!validPrices(x.value))return respond({error:"Format atau nilai harga cabang tidak valid."},400);
      if(x.key==="staff"&&!validStaff(x.value))return respond({error:"Daftar barber tidak valid atau memiliki nama duplikat."},400);\n      if(x.key==="prices"&&!validPrices(x.value))return respond({error:"Format harga atau ketersediaan layanan tidak valid."},400);\n      if(x.key==="staff"&&!validStaff(x.value))return respond({error:"Daftar barber tidak valid. Maksimal 50 nama per cabang."},400);
      result=await env.DB.prepare("INSERT INTO prb_settings (setting_key,setting_value,updated_at) VALUES (?,?,CURRENT_TIMESTAMP) ON CONFLICT(setting_key) DO UPDATE SET setting_value=excluded.setting_value,updated_at=CURRENT_TIMESTAMP").bind(x.key,JSON.stringify(x.value)).run();
    }else if(request.method==="DELETE"&&resource==="income"&&id){
      result=await env.DB.prepare("DELETE FROM prb_income WHERE id=?").bind(id).run();
    }else if(request.method==="DELETE"&&resource==="cash"&&id){
      result=await env.DB.prepare("DELETE FROM prb_cash WHERE id=?").bind(id).run();
    }else return respond({error:"Endpoint tidak ditemukan."},404);
    return respond({ok:true,result});
  }catch(error){
    console.error("PRB API error",error);
    if(error?.name==="SyntaxError")return respond({error:"Format JSON tidak valid."},400);
    return respond({error:"Permintaan PRB gagal diproses."},500);
  }
}
