import {createClient} from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
import {SUPABASE_URL,SUPABASE_ANON_KEY} from './config.js';
const sb=createClient(SUPABASE_URL,SUPABASE_ANON_KEY);
const $=id=>document.getElementById(id);
const destination=role=>role==='guest_coach'?'gaest.html':'statistik.html';
async function route(){const {data:{user}}=await sb.auth.getUser();if(!user)return;
 const {data,error}=await sb.from('tp_profiles').select('role,active').eq('user_id',user.id).maybeSingle();
 if(error||!data?.active){$('status').textContent='Din konto mangler adgang. Kontakt en træner.';return;}
 location.replace(destination(data.role));
}
$('loginForm').addEventListener('submit',async e=>{e.preventDefault();$('status').textContent='';$('loginButton').disabled=true;
 try{const {data,error}=await sb.auth.signInWithPassword({email:$('email').value.trim(),password:$('password').value});if(error)throw error;await route();}
 catch(e){$('status').textContent='Login mislykkedes. Kontrollér dine oplysninger.';}finally{$('loginButton').disabled=false;}});
$('forgot').addEventListener('click',()=>{$('loginView').hidden=true;$('forgotView').hidden=false;});
$('back').addEventListener('click',()=>{$('forgotView').hidden=true;$('loginView').hidden=false;});
$('resetForm').addEventListener('submit',async e=>{e.preventDefault();$('status').textContent='';const {error}=await sb.auth.resetPasswordForEmail($('resetEmail').value.trim(),{redirectTo:location.origin+'/reset.html'});$('status').textContent=error?'Kunne ikke sende link. Prøv igen senere.':'Hvis e-mailen findes, modtager du et nulstillingslink.';});
route().catch(()=>{});
