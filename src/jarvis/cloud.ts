import * as local from "./db";
const URL = (import.meta.env.VITE_SUPABASE_URL as string | undefined) || "https://yrmekdwbukzfdqptzyuf.supabase.co";
const KEY = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined) || "sb_publishable_xIJPeEU_3uzyDhYArOPrsA_Uk05tWaX";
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

async function fetchRows<T>(table:string,uid:string):Promise<T[]>{
 const s=session();if(!s)throw new Error("Connectez-vous avant de récupérer vos données.");
 const r=await fetch(URL+"/rest/v1/"+table+"?user_id=eq."+encodeURIComponent(uid)+"&select=*",{headers:{"apikey":KEY!,"Authorization":"Bearer "+s.access_token}});
 if(!r.ok){const e=await r.json().catch(()=>({}));throw new Error(e.message||"Erreur de lecture ("+table+")");}
 return await r.json() as T[];
}
export async function restoreCloudToLocal(){
 const s=session();if(!s)throw new Error("Connectez-vous avant de récupérer vos données.");
 const uid=s.user.id;
 const [conversations,messages,notes,tasks,settings]=await Promise.all([
 fetchRows<any>("conversations",uid),fetchRows<any>("messages",uid),fetchRows<any>("notes",uid),fetchRows<any>("tasks",uid),
 (async()=>{const r=await fetch(URL+"/rest/v1/assistant_settings?user_id=eq."+encodeURIComponent(uid)+"&select=*",{headers:{"apikey":KEY!,"Authorization":"Bearer "+s.access_token}});if(!r.ok)throw new Error("Impossible de lire les paramètres cloud.");return await r.json() as any[]})()
 ]);
 const snap=await local.readSnapshot();
 const toMs=(x:string)=>new Date(x).getTime();
 const cloudConversations=conversations.map(x=>({id:x.id,title:x.title,createdAt:toMs(x.created_at),updatedAt:toMs(x.updated_at)}));
 const cloudMessages=messages.map(x=>({id:x.id,conversationId:x.conversation_id,role:x.role as "user"|"assistant",content:x.content,createdAt:toMs(x.created_at),source:x.metadata?.source??undefined,action:x.metadata?.action??undefined,error:x.metadata?.error??false}));
 const cloudNotes=notes.map(x=>({id:x.id,title:x.title,content:x.content,tags:x.tags??[],pinned:x.pinned??false,createdAt:toMs(x.created_at),updatedAt:toMs(x.updated_at)}));
 const cloudTasks=tasks.map(x=>({id:x.id,title:x.title,details:x.description??"",dueAt:x.due_at?toMs(x.due_at):null,reminder:Boolean(x.due_at),priority:x.priority>=5?"high" as const:x.priority<=1?"low" as const:"normal" as const,done:x.status==="done",createdAt:toMs(x.created_at),updatedAt:toMs(x.updated_at)}));
 const merged=new Map(snap.conversations.map(x=>[x.id,x]));cloudConversations.forEach(x=>merged.set(x.id,x));
 const mm=new Map(snap.messages.map(x=>[x.id,x]));cloudMessages.forEach(x=>mm.set(x.id,x));
 const nn=new Map(snap.notes.map(x=>[x.id,x]));cloudNotes.forEach(x=>nn.set(x.id,x));
 const tt=new Map(snap.tasks.map(x=>[x.id,x]));cloudTasks.forEach(x=>tt.set(x.id,x));
 const cloudSettings=settings[0]?.settings;
 await local.writeSnapshot({conversations:[...merged.values()],messages:[...mm.values()],notes:[...nn.values()],tasks:[...tt.values()],settings:cloudSettings?local.mergeSettings(cloudSettings):snap.settings},"replace");
 return {conversations:cloudConversations.length,messages:cloudMessages.length,notes:cloudNotes.length,tasks:cloudTasks.length};
}
