import {createClient} from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
import {SUPABASE_URL,SUPABASE_ANON_KEY} from './config.js';
const sb=createClient(SUPABASE_URL,SUPABASE_ANON_KEY),$=id=>document.getElementById(id);
let ready=false;
async function start(){const {data:{session}}=await sb.auth.getSession();ready=Boolean(session);if(!ready)$('status').textContent='Linket er udløbet eller endnu ikke bekræftet. Prøv at åbne invitationslinket igen.';}
$('form').addEventListener('submit',async e=>{e.preventDefault();const p=$('password').value;if(p.length<8||p!==$('confirm').value){$('status').textContent='Adgangskoderne skal være ens og mindst 8 tegn.';return;}
 $('save').disabled=true;try{const {data:{session}}=await sb.auth.getSession();if(!session)throw Error('Invitationen er udløbet.');const {error}=await sb.auth.updateUser({password:p});if(error)throw error;await sb.auth.signOut();history.replaceState({},'',location.pathname);$('status').textContent='Adgangskoden er gemt. Du kan nu logge ind på Team Pistol.';const a=document.createElement('a');a.href='index.html';a.textContent='Gå til login';$('status').append(document.createElement('br'),a);$('form').hidden=true;}catch(err){$('status').textContent=err.message;}finally{$('save').disabled=false;}});
start().catch(e=>$('status').textContent=e.message);
