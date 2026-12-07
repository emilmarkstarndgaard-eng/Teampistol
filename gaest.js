import {installNavigation} from './navigation.js';
import {createClient} from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
import {SUPABASE_URL,SUPABASE_ANON_KEY} from './config.js';
const sb=createClient(SUPABASE_URL,SUPABASE_ANON_KEY),$=id=>document.getElementById(id);
let allowed=[];
const msg=s=>$('status').textContent=s;
async function boot(){const {data:{user}}=await sb.auth.getUser();if(!user){$('loginBox').hidden=false;$('viewer').hidden=true;return;}
 const {data:profile}=await sb.from('tp_profiles').select('role').eq('user_id',user.id).maybeSingle();if(profile?.role!=='guest_coach'){msg('Denne side er kun til gæstetrænere.');return;}
 const {data:athletes,error}=await sb.from('tp_athletes').select('id,name').eq('active',true).order('name');if(error)throw error;allowed=athletes||[];
 $('athlete').replaceChildren();for(const a of allowed)$('athlete').add(new Option(a.name,a.id));$('loginBox').hidden=true;$('viewer').hidden=false;await load();}
async function load(){const id=Number($('athlete').value);if(!id)return;
 const {data,error}=await sb.from('tp_results').select('shot_date,shot_time,s1,s2,s3,s4,s5,s6,total,home,duration_minutes,note').eq('athlete_id',id).order('shot_date').order('shot_time').limit(10000);if(error){msg(error.message);return;}
 const rows=data||[],total=rows.reduce((a,r)=>a+r.total,0);$('stats').textContent=`${rows.length} resultater · Gennemsnit: ${rows.length?(total/rows.length).toFixed(1):'–'} · Bedste: ${rows.length?Math.max(...rows.map(r=>r.total)):'–'}`;
 const table=$('results');table.replaceChildren();const tr=document.createElement('tr');for(const name of ['Dato','Tid','Serie 1','2','3','4','5','6','Total','Hjemme','Min.','Note']){const th=document.createElement('th');th.textContent=name;th.style.padding='8px';tr.append(th);}table.append(tr);
 for(const r of [...rows].reverse()){const row=document.createElement('tr');for(const v of [r.shot_date,r.shot_time?.slice(0,5)||'',r.s1,r.s2,r.s3,r.s4,r.s5,r.s6,r.total,r.home?'Ja':'Nej',r.duration_minutes??'',r.note??'']){const td=document.createElement('td');td.textContent=v;td.style.padding='8px';td.style.borderBottom='1px solid #e5ebf3';row.append(td);}table.append(row);}
 const canvas=$('chart'),c=canvas.getContext('2d');c.clearRect(0,0,920,280);c.fillStyle='#607087';c.font='13px system-ui';
 for(let v=500;v<=600;v+=20){const y=255-(v-500)*2.3;c.strokeStyle='#e2e8f0';c.beginPath();c.moveTo(40,y);c.lineTo(900,y);c.stroke();c.fillText(String(v),2,y+4);}
 if(rows.length){c.strokeStyle='#176e79';c.lineWidth=2;c.beginPath();rows.forEach((r,i)=>{const x=40+i*860/Math.max(1,rows.length-1),y=255-(r.total-500)*2.3;i?c.lineTo(x,y):c.moveTo(x,y);});c.stroke();}
}
$('loginForm').addEventListener('submit',async e=>{e.preventDefault();const {error}=await sb.auth.signInWithPassword({email:$('email').value,password:$('password').value});if(error)msg('Login mislykkedes.');else await boot();});
$('athlete').addEventListener('change',load);installNavigation().then(p=>{if(p)boot();}).catch(e=>msg(e.message));
