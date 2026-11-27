const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store"}});
const validDate=s=>typeof s==="string"&&/^\\d{4}-\\d{2}-\\d{2}$/.test(s);
const int=(v,min=0)=>Number.isSafeInteger(Number(v))&&Number(v)>=min;
function cors(request,env){
  const origin=request.headers.get("Origin")||"";
  const allowed=(env.PRB_ADMIN_ALLOWED_ORIGINS||"").split(",").map(x=>x.trim()).filter(Boolean);
  if(!origin||!allowed.includes(origin))return {};
  return {"access-control-allow-origin":origin,"access-control-allow-methods":"GET,POST,DELETE,OPTIONS","access-control-allow-headers":"Authorization,Content-Type","vary":"Origin"};
}
export async function handlePrbApi(request,env){
  const originHeaders=cors(request,env);
  if(request.method==="OPTIONS")return new Response(null,{status:204,headers:originHeaders});
  if(!env.PRB_ADMIN_API_KEY)return json({error:"PRB Admin API belum dikonfigurasi."},503);
  const auth=request.headers.get("Authorization")||"";
  if(auth!=="Bearer "+env.PRB_ADMIN_API_KEY)return json({error:"Unauthorized"},401);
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
      if(!x.id||!validDate(x.date)||!int(x.branch)||x.branch>2||!String(x.barber||"").trim()||!["adult","child","bald","color"].every(k=>int(x.qty?.[k]??0))||!["adult","child","bald","color"].every(k=>int(x.prices?.[k]??0))||!int(x.total)||!int(x.cash)||!int(x.qris))return json({error:"Data pendapatan tidak valid."},400);
      result=await env.DB.prepare("INSERT INTO prb_income (id,record_date,branch,barber,adult_qty,child_qty,bald_qty,color_qty,adult_price,child_price,bald_price,color_price,total,cash_amount,qris_amount,note) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)").bind(String(x.id),x.date,Number(x.branch),String(x.barber).trim().slice(0,100),x.qty.adult,x.qty.child,x.qty.bald,x.qty.color,x.prices.adult,x.prices.child,x.prices.bald,x.prices.color,x.total,x.cash,x.qris,String(x.note||"").slice(0,500)).run();
    }else if(request.method==="POST"&&resource==="cash"){
      const x=await request.json();
      if(!x.id||!validDate(x.date)||!int(x.branch)||x.branch>2||!["in","out"].includes(x.type)||!int(x.amount,1)||!String(x.note||"").trim())return json({error:"Data kas tidak valid."},400);
      result=await env.DB.prepare("INSERT INTO prb_cash (id,record_date,branch,entry_type,amount,note) VALUES (?,?,?,?,?,?)").bind(String(x.id),x.date,Number(x.branch),x.type,x.amount,String(x.note).slice(0,500)).run();
    }else if(request.method==="POST"&&resource==="settings"){
      const x=await request.json();
      if(!x.key||typeof x.value==="undefined")return json({error:"Pengaturan tidak valid."},400);
      result=await env.DB.prepare("INSERT INTO prb_settings (setting_key,setting_value,updated_at) VALUES (?,?,CURRENT_TIMESTAMP) ON CONFLICT(setting_key) DO UPDATE SET setting_value=excluded.setting_value,updated_at=CURRENT_TIMESTAMP").bind(String(x.key).slice(0,80),JSON.stringify(x.value)).run();
    }else if(request.method==="DELETE"&&resource==="income"&&id){
      result=await env.DB.prepare("DELETE FROM prb_income WHERE id=?").bind(id).run();
    }else if(request.method==="DELETE"&&resource==="cash"&&id){
      result=await env.DB.prepare("DELETE FROM prb_cash WHERE id=?").bind(id).run();
    }else return json({error:"Endpoint tidak ditemukan."},404);
    return new Response(JSON.stringify({ok:true,result}),{status:200,headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store",...originHeaders}});
  }catch(error){console.error("PRB API error",error);return json({error:"Permintaan PRB gagal diproses."},500)}
}
