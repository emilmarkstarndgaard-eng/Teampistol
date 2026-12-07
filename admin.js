import {installNavigation} from './navigation.js';
import {createClient} from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
import {SUPABASE_URL,SUPABASE_ANON_KEY} from './config.js';
const $=id=>document.getElementById(id),sb=createClient(SUPABASE_URL,SUPABASE_ANON_KEY);
let state={profiles:[],athletes:[],assignments:[],authUsers:[]},callerRole='';
const status=s=>$('status').textContent=s;
async function invoke(action,extra={}){
 const {data:{session}}=await sb.auth.getSession();if(!session)throw Error('Log ind igen.');
 const {data,error}=await sb.functions.invoke('tp-manage-users',{body:{action,...extra}});
 if(error)throw Error((await error.context?.json?.().catch(()=>null))?.error||error.message);
 if(data?.error)throw Error(data.error);return data;
}
async function boot(){const {data:{user}}=await sb.auth.getUser();if(!user){$('loginBox').hidden=false;$('workspace').hidden=true;return;}
 const {data:profile}=await sb.from('tp_profiles').select('role').eq('user_id',user.id).maybeSingle();
 if(!profile||!['coach','admin'].includes(profile.role)){status('Du har ikke adgang til brugeradministration.');$('workspace').hidden=true;return;}
 callerRole=profile.role;$('loginBox').hidden=true;$('workspace').hidden=false;
 $('role').querySelector('option[value="admin"]').disabled=callerRole!=='admin';await refresh();}
async function refresh(){try{state=await invoke('list');render();status('Brugerlisten er opdateret.');}catch(e){status('Fejl: '+e.message);}}
function guestList(container,selected=[]){container.replaceChildren();for(const a of state.athletes.filter(a=>a.active)){
 const label=document.createElement('label');label.className='check';const box=document.createElement('input');box.type='checkbox';box.value=a.id;box.checked=selected.includes(a.id);label.append(box,document.createTextNode(' '+a.name));container.append(label);
}}
function render(){guestList($('guestOptions'));
 const list=$('users');list.replaceChildren();const emails=new Map(state.authUsers.map(u=>[u.id,u.email]));const names=new Map(state.athletes.map(a=>[a.id,a.name]));
 for(const p of state.profiles){const row=document.createElement('article');row.className='user';const title=document.createElement('div');const roleLabel={athlete:'Atlet',coach:'Træner',guest_coach:'Gæstetræner',admin:'Administrator'}[p.role];
 title.textContent=`${emails.get(p.user_id)||p.user_id} · ${roleLabel} · ${p.active?'Aktiv':'Deaktiveret'}${p.athlete_id?' · '+(names.get(p.athlete_id)||'Atlet '+p.athlete_id):''}`;row.append(title);
 if(p.role==='guest_coach'&&p.active){const choices=document.createElement('div');choices.className='choices';guestList(choices,state.assignments.filter(x=>x.user_id===p.user_id).map(x=>x.athlete_id));row.append(choices);
 const save=document.createElement('button');save.type='button';save.textContent='Gem skytteadgang';save.addEventListener('click',async()=>{save.disabled=true;try{await invoke('set_access',{userId:p.user_id,guestIds:[...choices.querySelectorAll('input:checked')].map(x=>Number(x.value))});await refresh();}catch(e){status(e.message);}finally{save.disabled=false;}});row.append(save);}
 if(p.active&&!(p.role==='admin'&&callerRole!=='admin')){const b=document.createElement('button');b.type='button';b.className='danger';b.textContent='Deaktiver';b.addEventListener('click',async()=>{if(!confirm('Deaktiver brugerens adgang? Historiske resultater bevares.'))return;b.disabled=true;try{await invoke('deactivate',{userId:p.user_id});await refresh();}catch(e){status(e.message);}finally{b.disabled=false;}});row.append(b);}
 list.append(row);}
}
function updateRoleFields(){
 const role=$('role').value;
 $('guestField').hidden=role!=='guest_coach';
 $('ownAthleteRow').hidden=role!=='coach';
 $('ownAthlete').disabled=role!=='coach';
 if(role!=='coach')$('ownAthlete').checked=false;
 $('category').disabled=role==='guest_coach'||role==='admin';
 if($('category').disabled)$('category').value='';
}
$('role').addEventListener('change',updateRoleFields);
updateRoleFields();
$('createForm').addEventListener('submit',async e=>{e.preventDefault();const button=$('createButton');button.disabled=true;
 try{const role=$('role').value;await invoke('create',{name:$('name').value.trim(),email:$('newEmail').value.trim(),role,category:$('category').value||null,ownAthlete:role==='athlete'||(role==='coach'&&$('ownAthlete').checked),guestIds:role==='guest_coach'?[...$('guestOptions').querySelectorAll('input:checked')].map(x=>Number(x.value)):[]});$('createForm').reset();updateRoleFields();status('Invitation sendt og bruger oprettet.');await refresh();}catch(err){status('Kunne ikke oprette: '+err.message);}finally{button.disabled=false;}});
$('loginForm').addEventListener('submit',async e=>{e.preventDefault();const {error}=await sb.auth.signInWithPassword({email:$('email').value,password:$('password').value});if(error)status('Login mislykkedes.');else await boot();});
$('refresh').addEventListener('click',refresh);
installNavigation().then(p=>{if(p)boot();}).catch(e=>status(e.message));
