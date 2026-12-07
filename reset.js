import {createClient} from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
import {SUPABASE_URL,SUPABASE_ANON_KEY} from './config.js';
const sb=createClient(SUPABASE_URL,SUPABASE_ANON_KEY),$=id=>document.getElementById(id);
$('form').addEventListener('submit',async e=>{e.preventDefault();const p=$('pass').value;if(p.length<8||p!==$('repeat').value){$('status').textContent='Adgangskoderne skal være ens og mindst 8 tegn.';return;}
 const {data:{session}}=await sb.auth.getSession();if(!session){$('status').textContent='Linket er udløbet. Bestil et nyt fra login.';return;}
 const {error}=await sb.auth.updateUser({password:p});if(error){$('status').textContent=error.message;return;}
 await sb.auth.signOut();history.replaceState({},'',location.pathname);$('form').hidden=true;$('status').textContent='Adgangskoden er ændret. ';const a=document.createElement('a');a.href='index.html';a.textContent='Gå til login';$('status').append(a);
});
