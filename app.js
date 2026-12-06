import {createClient} from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
import {SUPABASE_URL,SUPABASE_ANON_KEY} from './config.js';
const $=id=>document.getElementById(id),show=(id,on=true)=>$(id).hidden=!on;
const status=t=>$('status').textContent=t;
let sb,profile,athletes=[],athleteId=null,rows=[],editing=null;
const num=x=>x===null||x===undefined?'–':Number(x).toLocaleString('da-DK',{maximumFractionDigits:1});
const mean=a=>a.length?a.reduce((s,v)=>s+Number(v),0)/a.length:null;
function td(tr,value){const e=document.createElement('td');e.textContent=value??'';tr.append(e);return e;}
function pair(container,label,value){const d=document.createElement('div');d.className='pair';const a=document.createElement('span');a.textContent=label;const b=document.createElement('b');b.textContent=value;d.append(a,b);container.append(d);}
function view(which){for(const s of ['login','app','editor','setup'])show(s,s===which);show('account',which==='app'||which==='editor');}
async function start(){
 if(SUPABASE_URL.includes('YOUR_PROJECT')||SUPABASE_ANON_KEY.includes('YOUR_')){view('setup');return;}
 sb=createClient(SUPABASE_URL,SUPABASE_ANON_KEY);
 const {data:{session}}=await sb.auth.getSession();if(session)await loadUser(session.user);else view('login');
 sb.auth.onAuthStateChange((event,session)=>{if(event==='SIGNED_OUT'){profile=null;rows=[];view('login');}});
}
async function loadUser(user){
 try{
 const {data,error}=await sb.from('tp_profiles').select('role,athlete_id').eq('user_id',user.id).single();if(error||!data)throw new Error('Din konto mangler en profil. Kontakt administrator.');
 profile=data;$('accountName').textContent=user.email;
 const res=await sb.from('tp_athletes').select('id,name').eq('active',true).order('name');if(res.error)throw res.error;athletes=res.data||[];
 if(profile.role==='athlete'){athleteId=profile.athlete_id;show('coachPicker',false);}else{
  show('coachPicker',true);const select=$('athleteSelect');select.replaceChildren();for(const a of athletes){const opt=new Option(a.name,a.id);select.add(opt);}athleteId=athletes[0]?.id??null;select.value=athleteId??'';
 }
 view('app');await loadResults();
 }catch(e){view('login');$('loginError').textContent=e.message;}
}
async function loadResults(){
 if(!athleteId){rows=[];render();return;}
 const {data,error}=await sb.from('tp_results').select('*').eq('athlete_id',athleteId).order('shot_date',{ascending:true}).order('shot_time',{ascending:true}).order('id',{ascending:true}).limit(10000);
 if(error)throw error;rows=data||[];render();
}
function render(){
 $('athleteName').textContent=athletes.find(a=>a.id===Number(athleteId))?.name??'Ingen skytte';
 const totals=rows.map(r=>r.total),last=rows.at(-1);
 $('latest').textContent=num(last?.total);$('average').textContent=num(mean(totals));$('recent').textContent=num(mean(totals.slice(-10)));$('best').textContent=num(totals.length?Math.max(...totals):null);
 $('series').replaceChildren();for(let i=1;i<=6;i++)pair($('series'),'Serie '+i,num(mean(rows.map(r=>r['s'+i]))));
 $('recentStats').replaceChildren();for(const n of [5,10,20])pair($('recentStats'),'Seneste '+n,num(mean(totals.slice(-n))));
 const body=$('history');body.replaceChildren();for(const r of [...rows].reverse()){
  const tr=document.createElement('tr');for(const v of [r.shot_date,r.shot_time?.slice(0,5)??'',...Array.from({length:6},(_,i)=>r['s'+(i+1)]),r.total,r.home?'Ja':'Nej',r.duration_minutes??'',r.note??''])td(tr,v);
  const cell=td(tr,'');const b=document.createElement('button');b.className='link';b.textContent='Ret';b.addEventListener('click',()=>edit(r));cell.append(b);body.append(tr);
 }draw(totals);
}
function draw(values){
 const canvas=$('chart'),w=Math.max(320,canvas.clientWidth),h=300,dpr=window.devicePixelRatio||1;canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);const c=canvas.getContext('2d');c.scale(dpr,dpr);
 const left=42,right=w-15,top=16,bottom=265,lo=Math.min(525,...values)-5,hi=Math.max(590,...values)+5;
 const x=i=>left+(right-left)*i/Math.max(1,values.length-1),y=v=>bottom-(v-lo)*(bottom-top)/(hi-lo);
 c.font='12px system-ui';c.lineWidth=1;
 for(let v=Math.ceil(lo/10)*10;v<=hi;v+=10){c.strokeStyle='#e6edf5';c.beginPath();c.moveTo(left,y(v));c.lineTo(right,y(v));c.stroke();c.fillStyle='#74849a';c.fillText(String(v),5,y(v)+4);}
 for(const [v,col] of [[565,'#8799b3'],[570,'#14a67b'],[573,'#ed9856']]){c.strokeStyle=col;c.setLineDash([6,5]);c.beginPath();c.moveTo(left,y(v));c.lineTo(right,y(v));c.stroke();}c.setLineDash([]);
 if(!values.length){c.fillStyle='#74849a';c.fillText('Ingen resultater endnu',left+25,150);return;}
 c.strokeStyle='#326cda';c.lineWidth=2;c.beginPath();values.forEach((v,i)=>i?c.lineTo(x(i),y(v)):c.moveTo(x(i),y(v)));c.stroke();
 if(values.length>1){const n=values.length,sx=n*(n-1)/2,sy=values.reduce((a,b)=>a+b,0),sxy=values.reduce((a,b,i)=>a+i*b,0),sxx=n*(n-1)*(2*n-1)/6,m=(n*sxy-sx*sy)/(n*sxx-sx*sx),b=(sy-m*sx)/n;c.strokeStyle='#119f92';c.lineWidth=3;c.beginPath();c.moveTo(x(0),y(b));c.lineTo(x(n-1),y(b+m*(n-1)));c.stroke();}
}
function edit(r=null){editing=r;$('resultForm').reset();$('formError').textContent='';$('editTitle').textContent=r?'Ret resultat':'Indberet resultat';$('shot_date').value=r?.shot_date??new Date().toLocaleDateString('en-CA');$('shot_time').value=r?.shot_time?.slice(0,5)??'';
 for(let i=1;i<=6;i++)$('s'+i).value=r?.['s'+i]??'';$('duration_minutes').value=r?.duration_minutes??'';$('home').checked=r?.home??false;$('note').value=r?.note??'';view('editor');}
for(let i=1;i<=6;i++){const label=document.createElement('label');label.textContent='Serie '+i;const inp=document.createElement('input');Object.assign(inp,{id:'s'+i,type:'number',min:'0',max:'100',required:true});label.append(inp);$('seriesInputs').append(label);}
$('loginForm').addEventListener('submit',async e=>{e.preventDefault();$('loginError').textContent='';const {data,error}=await sb.auth.signInWithPassword({email:$('email').value.trim(),password:$('password').value});if(error){$('loginError').textContent='Login mislykkedes. Kontrollér dine oplysninger.';return;}await loadUser(data.user);});
$('logout').addEventListener('click',async()=>{await sb.auth.signOut();view('login');});
$('athleteSelect').addEventListener('change',async e=>{athleteId=Number(e.target.value);try{await loadResults();}catch(err){status(err.message);}});
$('newResult').addEventListener('click',()=>edit());$('back').addEventListener('click',()=>view('app'));
$('resultForm').addEventListener('submit',async e=>{e.preventDefault();$('formError').textContent='';if(!athleteId)return;
 const data={shot_date:$('shot_date').value,shot_time:$('shot_time').value||null,home:$('home').checked,duration_minutes:$('duration_minutes').value?Number($('duration_minutes').value):null,note:$('note').value};
 for(let i=1;i<=6;i++){const raw=$('s'+i).value,v=Number(raw);if(raw===''||!Number.isInteger(v)||v<0||v>100){$('formError').textContent='Alle serier skal være heltal mellem 0 og 100.';return;}data['s'+i]=v;}
 $('saveResult').disabled=true;
 try{let res;if(editing)res=await sb.from('tp_results').update(data).eq('id',editing.id).eq('athlete_id',athleteId).select('id');else res=await sb.from('tp_results').insert({...data,athlete_id:athleteId}).select('id');if(res.error)throw res.error;if(!res.data?.length)throw new Error('Ingen ændringer gemt.');await loadResults();view('app');status('Resultatet er gemt.');}
 catch(err){$('formError').textContent='Kunne ikke gemme: '+err.message;}finally{$('saveResult').disabled=false;}
});
window.addEventListener('resize',()=>{if(!$('app').hidden)draw(rows.map(r=>r.total));});
start().catch(e=>{view('login');$('loginError').textContent='Forbindelsen fejlede: '+e.message;});
