const json=(data,status=200,headers={})=>new Response(JSON.stringify(data),{status,headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store",...headers}});
const validDate=s=>typeof s==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&!Number.isNaN(Date.parse(s+"T00:00:00Z"));
const int=(v,min=0,max=10000000)=>Number.isSafeInteger(Number(v))&&Number(v)>=min&&Number(v)<=max;
const settingKeys=new Set(["prices","staff"]);
function cors(request,env){
  const origin=request.headers.get("Origin")||"";
  const allowed=(env.PRB_ADMIN_ALLOWED_ORIGINS||"").split(",").map(x=>x.trim()).filter(Boolean);
  if(!origin||!allowed.includes(origin))return {};
  return {"access-control-allow-origin":origin,"access-control-allow-methods":"GET,POST,DELETE,OPTIONS","access-control-allow-headers":"Authorization,Content-Type","vary":"Origin"};
}
export async function handlePrbApi(request,env){
  const headers=cors(request,env);
  if(request.method==="OPTIONS")return new Response(null,{status:204,headers});
  const respond=(data,status=200)=>json(data,status,headers);
  if(!env.PRB_ADMIN_API_KEY)return respond({error:"PRB Admin API belum dikonfigurasi."},503);
  const auth=request.headers.get("Authorization")||"";
  if(auth!=="Bearer "+env.PRB_ADMIN_API_KEY)return respond({error:"Unauthorized"},401);
  if(!env.DB)return respond({error:"Database belum terhubung."},503);
  const url=new URL(request.url),parts=url.pathname.split("/").filter(Boolean),resource=parts[1],id=parts[2];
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
      const x=await request.json();
      const keys=["adult","child","bald","color"];
      const quantities=x.qty||{},prices=x.prices||{};
      const valid=typeof x.id==="string"&&x.id.length>0&&x.id.length<=100&&validDate(x.date)&&int(x.branch,0,2)&&String(x.barber||"").trim().length>0&&keys.every(k=>int(quantities[k]??0,0,1000)&&int(prices[k]??0,0,10000000))&&int(x.total)&&int(x.cash)&&int(x.qris)&&Number(x.cash)+Number(x.qris)<=20000000;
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
