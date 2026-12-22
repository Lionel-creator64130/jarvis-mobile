import * as local from "./db";
const URL = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;
const TOKEN_KEY = "jarvis-cloud-session";
export const cloudConfigured = Boolean(URL && KEY);
type Session = {access_token:string;refresh_token:string;user:{id:string;email?:string}};
function session():Session|null{try{return JSON.parse(localStorage.getItem(TOKEN_KEY)||"null") as Session|null}catch{return null}}
function saveSession(s:Session|null){if(s)localStorage.setItem(TOKEN_KEY,JSON.stringify(s));else localStorage.removeItem(TOKEN_KEY)}
async function auth(path:string,body:unknown):Promise<any>{
 if(!cloudConfigured)throw new Error("Cloud Supabase non configuré sur cette version.");
 const r=await fetch(URL+"/auth/v1/"+path,{method:"POST",headers:{"Content-Type":"application/json","apikey":KEY!},body:JSON.stringify(body)});
 const data=await r.json();if(!r.ok)throw new Error(data.msg||data.message||data.error_description||"Erreur d'authentification");return data;
}
export async function cloudSignIn(email:string,password:string){const s=await auth("token?grant_type=password",{email,password}) as Session;saveSession(s);return s.user;}
export async function cloudSignUp(email:string,password:string){const s=await auth("signup",{email,password}) as Partial<Session>;if(s.access_token&&s.refresh_token&&s.user)saveSession(s as Session);return s;}
export async function cloudSignOut(){saveSession(null);}
export async function cloudUser(){return session()?.user??null;}
async function rest(table:string,rows:unknown[]){
 if(!rows.length)return;
 const s=session();if(!s)throw new Error("Connectez-vous avant de synchroniser.");
 const r=await fetch(URL+"/rest/v1/"+table,{method:"POST",headers:{"Content-Type":"application/json","apikey":KEY!,"Authorization":"Bearer "+s.access_token,"Prefer":"resolution=merge-duplicates,return=minimal"},body:JSON.stringify(rows)});
 if(!r.ok){const e=await r.json().catch(()=>({}));throw new Error(e.message||"Erreur de synchronisation ("+table+")");}
}
export async function syncLocalToCloud(){
 const s=session();if(!s)throw new Error("Connectez-vous avant de synchroniser.");
 const snap=await local.readSnapshot();const uid=s.user.id;const iso=(n:number)=>new Date(n).toISOString();
 await rest("profiles",[{id:uid,display_name:snap.settings.userName||null,updated_at:new Date().toISOString()}]);
 const conversations=snap.conversations.map(x=>({id:x.id,user_id:uid,title:x.title,created_at:iso(x.createdAt),updated_at:iso(x.updatedAt)}));
 await rest("conversations",conversations);
 await rest("messages",snap.messages.map(x=>({id:x.id,conversation_id:x.conversationId,user_id:uid,role:x.role,content:x.content,metadata:{source:x.source??null,action:x.action??null,error:x.error??false},created_at:iso(x.createdAt)})));
 await rest("notes",snap.notes.filter(x=>!x.demo).map(x=>({id:x.id,user_id:uid,title:x.title,content:x.content,tags:x.tags,pinned:x.pinned,created_at:iso(x.createdAt),updated_at:iso(x.updatedAt)})));
 await rest("tasks",snap.tasks.filter(x=>!x.demo).map(x=>({id:x.id,user_id:uid,title:x.title,description:x.details,status:x.done?"done":"todo",priority:x.priority==="high"?5:x.priority==="low"?1:3,due_at:x.dueAt===null?null:iso(x.dueAt),completed_at:x.done?iso(x.updatedAt):null,created_at:iso(x.createdAt),updated_at:iso(x.updatedAt)})));
 await rest("assistant_settings",[{user_id:uid,preferred_name:snap.settings.userName||null,language:snap.settings.voice.recognitionLang||"fr-FR",voice_enabled:true,settings:snap.settings,updated_at:new Date().toISOString()}]);
 return {conversations:conversations.length,messages:snap.messages.length,notes:snap.notes.filter(x=>!x.demo).length,tasks:snap.tasks.filter(x=>!x.demo).length};
}
