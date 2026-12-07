import {createClient} from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
import {SUPABASE_URL,SUPABASE_ANON_KEY} from './config.js';
const $=id=>document.getElementById(id),show=(id,v)=>$(id).hidden=!v;
const avg=a=>a.length?a.reduce((s,v)=>s+Number(v),0)/a.length:null;
const fmt=v=>v==null?'–':Number(v).toLocaleString('da-DK',{maximumFractionDigits:1});
const limits={
 dame:{EM:[573,570,565],VM:[578,576,572]},
 herre:{EM:[580,578,573],VM:[581,579,577]},
 dame_junior:{EM:[564,560,556],VM:[573,568,563]},
 herre_junior:{EM:[569,565,561],VM:[575,572,566]}
};
const labels={dame:'Dame',herre:'Herre',dame_junior:'Dame Junior',herre_junior:'Herre Junior'};
const colors=['#ff0000','#00b050','#000000']; // Top 8 rød, Top 15 grøn, Top 30 sort
let sb,profile,athletes=[],athleteId=null,rows=[],editing=null,mode='coach',loadToken=0,recoveryMode=false;
function view(page){for(const id of ['login','setup','app','editor','forgot','recovery'])show(id,id===page);show('account',page==='app'||page==='editor');}
function message(text){$('status').textContent=text;}
function td(row,value){const c=document.createElement('td');c.textContent=value??'';row.append(c);return c;}
function pair(id,label,value){const d=document.createElement('div');d.className='pair';const a=document.createElement('span'),b=document.createElement('b');a.textContent=label;b.textContent=value;d.append(a,b);$(id).append(d);}
async function start(){if(SUPABASE_URL.includes('YOUR_PROJECT')||SUPABASE_ANON_KEY.includes('YOUR_')){view('setup');return;}
 sb=createClient(SUPABASE_URL,SUPABASE_ANON_KEY);
 // Supabase redirects with a recovery token; keep the user on the reset form.
 const params=new URLSearchParams(location.search),hash=new URLSearchParams(location.hash.slice(1));
 recoveryMode=params.get('type')==='recovery'||hash.get('type')==='recovery';
 sb.auth.onAuthStateChange((event)=>{
  if(event==='PASSWORD_RECOVERY'){recoveryMode=true;view('recovery');}
  if(event==='SIGNED_OUT'){profile=null;athleteId=null;rows=[];if(!recoveryMode)view('login');}
 });
 const {data:{session},error}=await sb.auth.getSession();
 if(recoveryMode){view('recovery');if(!session){$('recoveryStatus').textContent='Linket er udløbet eller ugyldigt. Bed om et nyt nulstillingslink.';}return;}
 if(error)throw error;
 if(session)await loadUser(session.user);else view('login');
}
async function loadUser(user){try{
 const {data:p,error:pe}=await sb.from('tp_profiles').select('role,athlete_id').eq('user_id',user.id).single();if(pe||!p)throw Error('Din konto mangler en profil. Kontakt administrator.');profile=p;
 const {data:a,error:ae}=await sb.from('tp_athletes').select('id,name,category').eq('active',true).order('name');if(ae)throw ae;athletes=a||[];
 $('emailLabel').textContent=user.email;const coach=['coach','admin'].includes(profile.role),both=coach&&profile.athlete_id!=null;
 show('modePanel',both);mode=coach?'coach':'athlete';$('modeSelect').value=mode;
 const select=$('athleteSelect');select.replaceChildren();for(const a of athletes)select.add(new Option(a.name,a.id));
 athleteId=coach?(athletes[0]?.id??null):profile.athlete_id;select.value=athleteId??'';show('coachPicker',coach);
 view('app');await loadResults();
 }catch(e){view('login');$('loginError').textContent=e.message;}}
async function loadResults(){const token=++loadToken;if(!athleteId){rows=[];render();return;}
 const {data,error}=await sb.from('tp_results').select('*').eq('athlete_id',athleteId).order('shot_date').order('shot_time').order('id').limit(10000);
 if(error)throw error;if(token!==loadToken)return;rows=data||[];render();}
function render(){const a=athletes.find(x=>x.id===Number(athleteId));$('athleteName').textContent=a?.name??'Ingen skytte';
 const totals=rows.map(r=>r.total);$('latest').textContent=fmt(totals.at(-1));$('average').textContent=fmt(avg(totals));$('recent').textContent=fmt(avg(totals.slice(-10)));$('best').textContent=fmt(totals.length?Math.max(...totals):null);
 
 renderPeriod();
 $('recentStats').replaceChildren();for(const n of [5,10,20])pair('recentStats','Seneste '+n,fmt(avg(totals.slice(-n))));
 renderHistory();
 drawChart();
}

function filteredHistory(){
 const time=$('historyTime').value,home=$('historyHome').value,score=$('historyScore').value;
 return rows.filter(r=>{
  const t=r.shot_time?.slice(0,5)||'';
  const hour=/^\d{2}:\d{2}$/.test(t)?Number(t.slice(0,2)):null;
  if(time&&hour===null)return false;
  if(time==='morning'&&!(hour>=6&&hour<12))return false;
  if(time==='midday'&&!(hour>=12&&hour<18))return false;
  if(time==='evening'&&!(hour>=18||hour<6))return false;
  if(home==='yes'&&!r.home)return false;
  if(home==='no'&&r.home)return false;
  const minutes=r.duration_minutes==null?null:Number(r.duration_minutes);
  if(score&&(minutes===null||!Number.isFinite(minutes)))return false;
  if(score==='low'&&minutes>=50)return false;
  if(score==='mid'&&!(minutes>=50&&minutes<=60))return false;
  if(score==='high'&&minutes<=60)return false;
  return true;
 });
}
function renderHistory(){
 const filtered=filteredHistory();$('historyCount').textContent=`Viser ${filtered.length} af ${rows.length} resultater`;
 $('history').replaceChildren();for(const r of [...filtered].reverse()){
 const tr=document.createElement('tr');for(const v of [r.shot_date,r.shot_time?.slice(0,5)??'',...Array.from({length:6},(_,i)=>r['s'+(i+1)]),r.total,r.home?'Ja':'Nej',r.duration_minutes??'',r.note??''])td(tr,v);
 const cell=td(tr,'');const b=document.createElement('button');b.className='link';b.textContent='Ret';b.type='button';b.addEventListener('click',()=>edit(r));cell.append(b);$('history').append(tr);
 }
}
function drawChart(){
 const from=$('chartFrom').value,to=$('chartTo').value;
 if(from&&to&&from>to){$('chartPeriodMessage').textContent='Fra-dato må ikke være senere end til-dato.';return;}
 const filtered=rows.filter(r=>(!from||r.shot_date>=from)&&(!to||r.shot_date<=to));
 $('chartPeriodMessage').textContent=`Grafen viser ${filtered.length} af ${rows.length} resultater.`;
 draw(filtered.map(r=>r.total),athletes.find(a=>a.id===Number(athleteId))?.category);
}
function renderPeriod(){
 const from=$('periodFrom').value,to=$('periodTo').value;
 $('series').replaceChildren();$('periodStats').replaceChildren();
 if(from&&to&&from>to){$('periodMessage').textContent='Fra-dato må ikke være senere end til-dato.';for(let i=1;i<=6;i++)pair('series','Serie '+i,'–');pair('periodStats','Gennemsnit','–');return;}
 const filtered=rows.filter(r=>(!from||r.shot_date>=from)&&(!to||r.shot_date<=to));
 $('periodMessage').textContent=filtered.length+' resultater i den valgte periode.';
 for(let i=1;i<=6;i++)pair('series','Serie '+i,fmt(avg(filtered.map(r=>r['s'+i]))));
 pair('periodStats','Antal resultater',String(filtered.length));
 pair('periodStats','Gennemsnit',fmt(avg(filtered.map(r=>r.total))));
 pair('periodStats','Højeste resultat',fmt(filtered.length?Math.max(...filtered.map(r=>r.total)):null));
}
function draw(values,category){const legend=$('legend');legend.replaceChildren();const categoryLimits=limits[category];$('categoryInfo').textContent=categoryLimits?'Kvalifikationskrav: '+labels[category]+' · EM og VM kan vises hver for sig.':'Vælg skyttens klasse i Supabase for at vise korrekte kvalifikationskrav.';
 const lines=[];if(categoryLimits){for(const competition of ['EM','VM']){if(!$(competition==='EM'?'showEM':'showVM').checked)continue;categoryLimits[competition].forEach((value,i)=>{lines.push({competition,value,index:i});const chip=document.createElement('span');chip.className='chip';const swatch=document.createElement('i');swatch.style.background=colors[i];chip.append(swatch,document.createTextNode(`${competition} · Top ${[8,15,30][i]}: ${value}`));legend.append(chip);});}}
 const canvas=$('chart'),w=Math.max(320,canvas.clientWidth||320),h=300,dpr=window.devicePixelRatio||1;canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);const c=canvas.getContext('2d');c.scale(dpr,dpr);
 const lo=Math.min(525,...values,...lines.map(x=>x.value))-5,hi=Math.max(590,...values,...lines.map(x=>x.value))+5,left=44,right=w-18,top=15,bottom=265;
 const x=i=>left+(right-left)*i/Math.max(1,values.length-1),y=v=>bottom-(v-lo)*(bottom-top)/(hi-lo);
 c.font='12px system-ui';for(let v=Math.ceil(lo/10)*10;v<=hi;v+=10){c.strokeStyle='#e6edf5';c.lineWidth=1;c.beginPath();c.moveTo(left,y(v));c.lineTo(right,y(v));c.stroke();c.fillStyle='#73849a';c.fillText(String(v),5,y(v)+4);}
 for(const l of lines){c.save();c.lineWidth=l.index===2?2:2.5;c.strokeStyle=colors[l.index];c.setLineDash(l.competition==='VM'?[4,5]:[10,4]);c.beginPath();c.moveTo(left,y(l.value));c.lineTo(right,y(l.value));c.stroke();c.restore();}
 if(!values.length){c.fillStyle='#73849a';c.fillText('Ingen resultater endnu',left+20,150);return;}
 c.strokeStyle='#326cda';c.lineWidth=2;c.beginPath();values.forEach((v,i)=>i?c.lineTo(x(i),y(v)):c.moveTo(x(i),y(v)));c.stroke();
 if($('showTrend').checked && values.length>1){const n=values.length,sx=n*(n-1)/2,sy=values.reduce((a,b)=>a+b,0),sxy=values.reduce((a,b,i)=>a+i*b,0),sxx=n*(n-1)*(2*n-1)/6,m=(n*sxy-sx*sy)/(n*sxx-sx*sx),b=(sy-m*sx)/n;c.strokeStyle='#119f92';c.lineWidth=3;c.beginPath();c.moveTo(x(0),y(b));c.lineTo(x(n-1),y(b+m*(n-1)));c.stroke();}}
function edit(r=null){editing=r;$('resultForm').reset();$('formError').textContent='';$('editTitle').textContent=r?'Ret resultat':'Indberet resultat';$('shot_date').value=r?.shot_date??new Date().toLocaleDateString('en-CA');$('shot_time').value=r?.shot_time?.slice(0,5)??'';for(let i=1;i<=6;i++)$('s'+i).value=r?.['s'+i]??'';$('duration_minutes').value=r?.duration_minutes??'';$('home').checked=r?.home??false;$('note').value=r?.note??'';view('editor');}
for(let i=1;i<=6;i++){const label=document.createElement('label');label.textContent='Serie '+i;const inp=document.createElement('input');Object.assign(inp,{id:'s'+i,type:'number',min:'0',max:'100',required:true});label.append(inp);$('seriesInputs').append(label);}
$('forgotLink').addEventListener('click',()=>{$('resetEmail').value=$('email').value; $('forgotStatus').textContent='';view('forgot');});
$('forgotBack').addEventListener('click',()=>view('login'));
$('forgotForm').addEventListener('submit',async e=>{
 e.preventDefault();const button=$('sendReset');button.disabled=true;$('forgotStatus').textContent='';
 try{
  const redirectTo=location.origin+location.pathname;
  const {error}=await sb.auth.resetPasswordForEmail($('resetEmail').value.trim(),{redirectTo});
  if(error)throw error;
  $('forgotStatus').textContent='Hvis e-mailadressen er registreret, er der sendt et link. Tjek også spam.';
 }catch(err){$('forgotStatus').textContent='Kunne ikke sende linket. Prøv igen senere. '+err.message;}
 finally{button.disabled=false;}
});
$('recoveryForm').addEventListener('submit',async e=>{
 e.preventDefault();const pass=$('newPassword').value;
 if(pass.length<8){$('recoveryStatus').textContent='Adgangskoden skal være mindst 8 tegn.';return;}
 if(pass!==$('confirmPassword').value){$('recoveryStatus').textContent='Adgangskoderne er ikke ens.';return;}
 const button=$('savePassword');button.disabled=true;$('recoveryStatus').textContent='';
 try{
  const {data:{session}}=await sb.auth.getSession();if(!session)throw Error('Linket er udløbet. Bed om et nyt nulstillingslink.');
  const {error}=await sb.auth.updateUser({password:pass});if(error)throw error;
  recoveryMode=false;history.replaceState({},'',location.pathname);
  await sb.auth.signOut();$('password').value='';$('loginError').textContent='Din adgangskode er ændret. Log ind med den nye kode.';view('login');
 }catch(err){$('recoveryStatus').textContent='Kunne ikke ændre adgangskoden: '+err.message;}
 finally{button.disabled=false;}
});
$('loginForm').addEventListener('submit',async e=>{e.preventDefault();$('loginError').textContent='';const {data,error}=await sb.auth.signInWithPassword({email:$('email').value.trim(),password:$('password').value});if(error){$('loginError').textContent='Login mislykkedes. Kontrollér dine oplysninger.';return;}await loadUser(data.user);});
$('logout').addEventListener('click',async()=>{await sb.auth.signOut();view('login');});
$('modeSelect').addEventListener('change',async e=>{mode=e.target.value;show('coachPicker',mode==='coach');athleteId=mode==='athlete'?profile.athlete_id:Number($('athleteSelect').value);try{await loadResults();}catch(err){message(err.message);}});
$('athleteSelect').addEventListener('change',async e=>{athleteId=Number(e.target.value);try{await loadResults();}catch(err){message(err.message);}});
$('showEM').addEventListener('change',drawChart);
$('showVM').addEventListener('change',drawChart);
$('showTrend').addEventListener('change',drawChart);
for(const id of ['historyTime','historyHome','historyScore'])$(id).addEventListener('change',renderHistory);
$('resetHistory').addEventListener('click',()=>{for(const id of ['historyTime','historyHome','historyScore'])$(id).value='';renderHistory();});
for(const id of ['chartFrom','chartTo'])$(id).addEventListener('change',drawChart);
$('resetChart').addEventListener('click',()=>{$('chartFrom').value='';$('chartTo').value='';drawChart();});
for(const id of ['periodFrom','periodTo'])$(id).addEventListener('change',renderPeriod);
$('resetPeriod').addEventListener('click',()=>{$('periodFrom').value='';$('periodTo').value='';renderPeriod();});
$('newResult').addEventListener('click',()=>edit());const cancel=()=>{editing=null;view('app');};$('back').addEventListener('click',cancel);$('cancel').addEventListener('click',cancel);
$('resultForm').addEventListener('submit',async e=>{e.preventDefault();$('formError').textContent='';if(!athleteId)return;
 const enteredTime=$('shot_time').value.trim();if(enteredTime && !/^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(enteredTime)){$('formError').textContent='Skriv tidspunkt som HH:MM i 24-timersformat, fx 17:30.';return;}
 const data={shot_date:$('shot_date').value,shot_time:enteredTime||null,home:$('home').checked,duration_minutes:$('duration_minutes').value?Number($('duration_minutes').value):null,note:$('note').value};
 for(let i=1;i<=6;i++){const raw=$('s'+i).value,v=Number(raw);if(raw===''||!Number.isInteger(v)||v<0||v>100){$('formError').textContent='Alle serier skal være heltal mellem 0 og 100.';return;}data['s'+i]=v;}
 $('saveResult').disabled=true;try{let res;if(editing)res=await sb.from('tp_results').update(data).eq('id',editing.id).eq('athlete_id',athleteId).select('id');else res=await sb.from('tp_results').insert({...data,athlete_id:athleteId}).select('id');if(res.error)throw res.error;if(!res.data?.length)throw Error('Ingen ændringer gemt.');view('app');await loadResults();message('Resultatet er gemt.');}catch(err){$('formError').textContent='Kunne ikke gemme: '+err.message;}finally{$('saveResult').disabled=false;}});
window.addEventListener('resize',()=>{if(!$('app').hidden)drawChart();});
start().catch(e=>{view('login');$('loginError').textContent='Forbindelsen fejlede: '+e.message;});
