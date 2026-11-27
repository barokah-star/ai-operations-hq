const BRANCHES=["Cabang 1 · Teluk Gong","Cabang 2","Cabang 3"];
const DEFAULT_PRICES=[
 {adult:25000,child:20000,bald:30000,color:55000,colorAvailable:true,baldAvailable:true},
 {adult:25000,child:20000,bald:30000,color:0,colorAvailable:false,baldAvailable:true},
 {adult:25000,child:20000,bald:30000,color:0,colorAvailable:false,baldAvailable:true}
];
const $=id=>document.getElementById(id);
const today=()=>new Date().toISOString().slice(0,10);
const monthOf=d=>(d||"").slice(0,7),yearOf=d=>(d||"").slice(0,4);
const money=n=>new Intl.NumberFormat("id-ID",{style:"currency",currency:"IDR",maximumFractionDigits:0}).format(Number(n)||0);
const escapeHtml=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
let state={prices:DEFAULT_PRICES.map(x=>({...x})),staff:[[],[],[]],income:[],cash:[]};
let busy=false;
async function api(path,options={}) {
 const response=await fetch("/api/prb/"+path,{...options,credentials:"same-origin",headers:{"content-type":"application/json",...(options.headers||{})}});
 let data={};try{data=await response.json()}catch{}
 if(!response.ok)throw new Error(data.error||"Permintaan gagal ("+response.status+").");
 return data;
}
function showLogin(show){$("loginGate").hidden=!show;$("adminApp").hidden=show}
function setBusy(value){busy=value;document.querySelectorAll("button").forEach(b=>b.disabled=value&&b.id!=="logoutBtn")}
async function checkSession(){try{const s=await api("session");if(s.authenticated){showLogin(false);await loadCloud()}else showLogin(true)}catch(e){showLogin(true);$("loginError").textContent=e.message}}
$("loginForm").addEventListener("submit",async e=>{e.preventDefault();$("loginError").textContent="";try{await api("login",{method:"POST",body:JSON.stringify({password:$("adminPassword").value})});$("adminPassword").value="";showLogin(false);await loadCloud()}catch(err){$("loginError").textContent=err.message}});
$("logoutBtn").onclick=async()=>{try{await api("logout",{method:"POST",body:"{}"})}finally{showLogin(true)}};
function fromIncome(x){return{id:x.id,date:x.record_date,branch:Number(x.branch),barber:x.barber,qty:{adult:x.adult_qty,child:x.child_qty,bald:x.bald_qty,color:x.color_qty},prices:{adult:x.adult_price,child:x.child_price,bald:x.bald_price,color:x.color_price},total:x.total,cash:x.cash_amount,qris:x.qris_amount,note:x.note,createdAt:x.created_at}}
function fromCash(x){return{id:x.id,date:x.record_date,branch:Number(x.branch),type:x.entry_type,amount:x.amount,note:x.note,createdAt:x.created_at}}
async function loadCloud(){
 setBusy(true);
 try{
  const d=await api("bootstrap");
  state.income=(d.income||[]).map(fromIncome);state.cash=(d.cash||[]).map(fromCash);
  if(d.settings?.prices)state.prices=d.settings.prices;
  if(d.settings?.staff)state.staff=d.settings.staff;
  renderAll();$("cloudStatus").textContent="TERSAMBUNG KE DATABASE";
 }catch(e){$("cloudStatus").textContent="GAGAL MEMUAT DATA";alert(e.message);showLogin(true)}
 finally{setBusy(false)}
}
function branchIndex(v){return Number(v)||0}
function fillBranches(id,all=false){$(id).innerHTML=(all?'<option value="">Semua cabang</option>':"")+BRANCHES.map((b,i)=>'<option value="'+i+'">'+b+'</option>').join("")}
["entryBranch","cashBranch","staffBranch"].forEach(id=>fillBranches(id));
["filterBranch","reportBranch"].forEach(id=>fillBranches(id,true));
$("entryDate").value=today();$("cashDate").value=today();$("overviewMonth").value=monthOf(today());$("filterMonth").value=monthOf(today());
function priceFor(i){return state.prices[i]}
function availableQty(id,available){$(id).disabled=!available;if(!available)$(id).value=0}
function updatePriceHints(){const p=priceFor(branchIndex($("entryBranch").value));$("adultPriceHint").textContent=money(p.adult);$("childPriceHint").textContent=money(p.child);$("baldPriceHint").textContent=p.baldAvailable?money(p.bald):"Tidak tersedia";$("colorPriceHint").textContent=p.colorAvailable?money(p.color):"Tidak tersedia";availableQty("baldQty",p.baldAvailable);availableQty("colorQty",p.colorAvailable);$("barberOptions").innerHTML=state.staff[branchIndex($("entryBranch").value)].map(n=>'<option value="'+escapeHtml(n)+'"></option>').join("");calcEntry()}
function calcEntry(){const p=priceFor(branchIndex($("entryBranch").value));const qty=id=>Number($(id).value)||0;const total=qty("adultQty")*p.adult+qty("childQty")*p.child+qty("baldQty")*p.bald+qty("colorQty")*p.color;$("entryTotal").textContent=money(total);return total}
$("entryBranch").addEventListener("change",updatePriceHints);["adultQty","childQty","baldQty","colorQty"].forEach(id=>$(id).addEventListener("input",calcEntry));
$("entryForm").addEventListener("submit",async e=>{e.preventDefault();if(busy)return;const i=branchIndex($("entryBranch").value),p=priceFor(i),qty={adult:Number($("adultQty").value)||0,child:Number($("childQty").value)||0,bald:Number($("baldQty").value)||0,color:Number($("colorQty").value)||0},total=calcEntry(),cash=Number($("cashAmount").value)||0,qris=Number($("qrisAmount").value)||0;if(!total){alert("Masukkan jumlah potongan terlebih dahulu.");return}if(cash+qris!==total&&!confirm("Total tunai + QRIS berbeda dari total harga potongan. Simpan sesuai nominal pembayaran?"))return;
 const item={id:crypto.randomUUID(),date:$("entryDate").value,branch:i,barber:$("entryBarber").value.trim(),qty,prices:{adult:p.adult,child:p.child,bald:p.bald,color:p.color},total,cash,qris,note:$("entryNote").value.trim()};
 try{setBusy(true);await api("income",{method:"POST",body:JSON.stringify(item)});e.target.reset();$("entryDate").value=today();$("entryBranch").value=String(i);["adultQty","childQty","baldQty","colorQty","cashAmount","qrisAmount"].forEach(id=>$(id).value=0);$("entryNote").value="";await loadCloud();alert("Pencatatan tersimpan di database.")}catch(err){alert(err.message)}finally{setBusy(false)}
});
$("cashForm").addEventListener("submit",async e=>{e.preventDefault();if(busy)return;const item={id:crypto.randomUUID(),date:$("cashDate").value,branch:branchIndex($("cashBranch").value),type:$("cashType").value,amount:Number($("cashValue").value),note:$("cashNote").value.trim()};try{setBusy(true);await api("cash",{method:"POST",body:JSON.stringify(item)});e.target.reset();$("cashDate").value=today();await loadCloud();alert("Catatan kas tersimpan di database.")}catch(err){alert(err.message)}finally{setBusy(false)}});
$("staffBranch").addEventListener("change",renderStaff);
$("staffForm").addEventListener("submit",async e=>{e.preventDefault();const i=branchIndex($("staffBranch").value),n=$("staffName").value.trim();if(!n||state.staff[i].some(x=>x.toLowerCase()===n.toLowerCase()))return;const staff=state.staff.map(a=>[...a]);staff[i].push(n);await saveSetting("staff",staff);$("staffName").value=""});
async function saveSetting(key,value){try{setBusy(true);await api("settings",{method:"POST",body:JSON.stringify({key,value})});await loadCloud()}catch(e){alert(e.message)}finally{setBusy(false)}}
function renderStaff(){$("staffList").innerHTML=state.staff[branchIndex($("staffBranch").value)].map((n,j)=>'<span class="staff-chip">'+escapeHtml(n)+' <button data-remove-staff="'+j+'" aria-label="Hapus '+escapeHtml(n)+'">×</button></span>').join("")||'<p class="muted small">Belum ada nama barber.</p>';document.querySelectorAll("[data-remove-staff]").forEach(b=>b.onclick=async()=>{const staff=state.staff.map(a=>[...a]);staff[branchIndex($("staffBranch").value)].splice(Number(b.dataset.removeStaff),1);await saveSetting("staff",staff)})}
function sum(a,fn){return a.reduce((t,x)=>t+fn(x),0)}
function renderOverview(){const m=$("overviewMonth").value,inc=state.income.filter(x=>monthOf(x.date)===m),cash=state.cash.filter(x=>monthOf(x.date)===m),rev=sum(inc,x=>x.total),exp=sum(cash.filter(x=>x.type==="out"),x=>x.amount);$("sumRevenue").textContent=money(rev);$("sumExpense").textContent=money(exp);$("sumCount").textContent=inc.length;$("sumNet").textContent=money(rev-exp);$("branchSummary").innerHTML=BRANCHES.map((b,i)=>{const v=sum(inc.filter(x=>x.branch===i),x=>x.total);return '<div class="branch-box"><span>'+b+'</span><strong>'+money(v)+'</strong><small>'+inc.filter(x=>x.branch===i).length+' catatan pendapatan</small></div>'}).join("");$("cashBalance").textContent=money(sum(state.cash,x=>x.type==="in"?x.amount:-x.amount))}
function renderHistory(){const br=$("filterBranch").value,m=$("filterMonth").value,t=$("filterType").value;const rows=[...state.income.map(x=>({...x,kind:"income",label:"Pendapatan · "+x.barber,amount:x.total})),...state.cash.map(x=>({...x,kind:"cash",label:(x.type==="in"?"Kas masuk · ":"Kas keluar · ")+x.note,amount:x.amount}))].filter(x=>(br===""||x.branch===Number(br))&&(!m||monthOf(x.date)===m)&&(t==="all"||x.kind===t)).sort((a,b)=>b.date.localeCompare(a.date));$("historyRows").innerHTML=rows.map(x=>'<tr><td>'+x.date+'</td><td>'+BRANCHES[x.branch]+'</td><td>'+escapeHtml(x.label)+(x.kind==="income"?' <span class="hint">Tunai '+money(x.cash)+' · QRIS '+money(x.qris)+'</span>':"")+'</td><td>'+money(x.amount)+'</td><td><button data-delete="'+x.kind+':'+x.id+'">Hapus</button></td></tr>').join("")||'<tr><td colspan="5">Belum ada catatan pada filter ini.</td></tr>';document.querySelectorAll("[data-delete]").forEach(b=>b.onclick=async()=>{if(!confirm("Hapus catatan ini dari database?"))return;const [kind,id]=b.dataset.delete.split(":");try{setBusy(true);await api(kind+"/"+encodeURIComponent(id),{method:"DELETE"});await loadCloud()}catch(e){alert(e.message)}finally{setBusy(false)}})}
function renderReports(){const y=$("reportYear").value||yearOf(today()),br=$("reportBranch").value,filtered=state.income.filter(x=>yearOf(x.date)===y&&(br===""||x.branch===Number(br))),values=Array.from({length:12},(_,i)=>{const m=y+"-"+String(i+1).padStart(2,"0");return{m,v:sum(filtered.filter(x=>monthOf(x.date)===m),x=>x.total)}}),max=Math.max(1,...values.map(x=>x.v));$("monthlyReport").innerHTML=values.map(x=>'<div class="month-row"><span>'+x.m.slice(5)+'</span><div class="bar"><i style="width:'+(x.v/max*100)+'%"></i></div><strong>'+money(x.v)+'</strong></div>').join("");const by={};filtered.forEach(x=>{by[x.barber]??={qty:0,total:0};by[x.barber].qty+=Object.values(x.qty).reduce((a,b)=>a+b,0);by[x.barber].total+=x.total});$("barberReport").innerHTML=Object.entries(by).map(([n,v])=>'<tr><td>'+escapeHtml(n)+'</td><td>'+v.qty+'</td><td>'+money(v.total)+'</td></tr>').join("")||'<tr><td colspan="3">Belum ada data pada tahun ini.</td></tr>'}
function renderPrices(){$("priceSettings").innerHTML=BRANCHES.map((b,i)=>'<div class="price-row"><h4>'+b+'</h4>'+["adult","child","bald","color"].map(k=>'<label>'+({adult:"Dewasa",child:"Anak-anak",bald:"Botak",color:"Semir hitam"}[k])+'<input type="number" min="0" step="1000" data-price="'+i+':'+k+'" value="'+state.prices[i][k]+'" '+((k==="color"&&!state.prices[i].colorAvailable)||(k==="bald"&&!state.prices[i].baldAvailable)?"disabled":"")+'></label>').join("")+'</div>').join("");document.querySelectorAll("[data-price]").forEach(el=>el.addEventListener("change",async()=>{const [i,k]=el.dataset.price.split(":"),prices=state.prices.map(x=>({...x}));prices[Number(i)][k]=Number(el.value);await saveSetting("prices",prices)}))}
function renderAll(){const years=[...new Set([yearOf(today()),...state.income.map(x=>yearOf(x.date))])].sort().reverse();$("reportYear").innerHTML=years.map(y=>'<option>'+y+'</option>').join("");renderOverview();renderHistory();renderReports();renderPrices();renderStaff();updatePriceHints()}
$("overviewMonth").addEventListener("change",renderOverview);["filterBranch","filterMonth","filterType"].forEach(id=>$(id).addEventListener("change",renderHistory));["reportYear","reportBranch"].forEach(id=>$(id).addEventListener("change",renderReports));
$("reportYear").innerHTML=[...new Set([yearOf(today()),...state.income.map(x=>yearOf(x.date))])].sort().reverse().map(y=>'<option>'+y+'</option>').join("");
document.querySelectorAll(".tab").forEach(b=>b.addEventListener("click",()=>{document.querySelectorAll(".tab,.view").forEach(x=>x.classList.remove("active"));b.classList.add("active");$(b.dataset.view).classList.add("active")}));
$("exportBtn").onclick=()=>{const blob=new Blob([JSON.stringify({version:2,exportedAt:new Date().toISOString(),data:state},null,2)],{type:"application/json"}),a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download="prb-admin-backup-"+today()+".json";a.click();URL.revokeObjectURL(a.href)};
$("importFile").closest("label").hidden=true;$("clearBtn").hidden=true;
checkSession();
