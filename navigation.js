import {createClient} from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
import {SUPABASE_URL,SUPABASE_ANON_KEY} from './config.js';
const sb=createClient(SUPABASE_URL,SUPABASE_ANON_KEY);
export async function installNavigation(){
 const {data:{user}}=await sb.auth.getUser();if(!user){location.replace('index.html');return null;}
 const {data:p,error}=await sb.from('tp_profiles').select('role,active,athlete_id').eq('user_id',user.id).maybeSingle();
 if(error||!p?.active){await sb.auth.signOut();location.replace('index.html');return null;}
 const role=p.role,page=location.pathname.split('/').pop();
 if((page==='admin.html'&&!['coach','admin'].includes(role))||(page==='gaest.html'&&role!=='guest_coach')||(page==='statistik.html'&&role==='guest_coach')){location.replace(role==='guest_coach'?'gaest.html':'statistik.html');return null;}
 const bar=document.createElement('nav');bar.className='tp-nav';
 const who=document.createElement('span');who.className='tp-signed-in';who.textContent=user.email||'Logget ind';bar.append(who);bar.setAttribute('aria-label','Hovedmenu');
 const items=role==='guest_coach'?[['Mine skytter','gaest.html']]:[['Statistik','statistik.html'],...(['coach','admin'].includes(role)?[['Brugeradministration','admin.html']]:[])];
 for(const [label,url] of items){const a=document.createElement('a');a.href=url;a.textContent=label;if(page===url)a.setAttribute('aria-current','page');bar.append(a);}
 const out=document.createElement('button');out.type='button';out.textContent='Log ud';out.addEventListener('click',async()=>{await sb.auth.signOut();location.replace('index.html');});bar.append(out);
 const header=document.querySelector('header');if(header)header.append(bar);else document.body.prepend(bar);
 return p;
}
