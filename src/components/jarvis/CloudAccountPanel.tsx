import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cloudConfigured, cloudSignIn, cloudSignOut, cloudSignUp, cloudUser, syncLocalToCloud, restoreCloudToLocal } from "@/jarvis/cloud";

export function CloudAccountPanel(){
 const [email,setEmail]=useState("");const [password,setPassword]=useState("");
 const [user,setUser]=useState<{id:string;email?:string}|null>(null);
 const [busy,setBusy]=useState(false);const [counts,setCounts]=useState<string|null>(null);
 useEffect(()=>{void cloudUser().then(setUser).catch(e=>toast.error(e.message));},[]);
 const run=async(fn:()=>Promise<void>)=>{setBusy(true);try{await fn()}catch(e){toast.error(e instanceof Error?e.message:"Une erreur est survenue")}finally{setBusy(false)}};
 if(!cloudConfigured)return <section className="glass space-y-2 rounded-2xl p-4"><h2 className="text-lg font-semibold">Compte et synchronisation</h2><p className="text-sm text-muted-foreground">Le service cloud est prêt côté base, mais cette version du site n'a pas encore reçu ses deux paramètres publics de connexion. Il faut configurer VITE_SUPABASE_URL et VITE_SUPABASE_PUBLISHABLE_KEY dans Cloudflare Pages, puis relancer le déploiement.</p></section>;
 return <section className="glass space-y-3 rounded-2xl p-4"><h2 className="text-lg font-semibold">Compte et synchronisation</h2>
 {user?<><p className="text-sm text-muted-foreground">Connecté : {user.email||user.id}</p><p className="text-xs text-muted-foreground">La synchronisation envoie une copie des données locales vers votre compte cloud. Elle ne télécharge pas encore les données d'un autre appareil.</p>
 <Button variant="glow" size="touch" disabled={busy} onClick={()=>void run(async()=>{const r=await syncLocalToCloud();setCounts(`${r.conversations} conversations · ${r.messages} messages · ${r.notes} notes · ${r.tasks} tâches`);toast.success("Sauvegarde cloud terminée.")})}>{busy?"Synchronisation…":"Synchroniser cet appareil"}</Button>
 {counts&&<p className="text-xs text-success">{counts}</p>}
 <Button variant="glass" size="touch" disabled={busy} onClick={()=>void run(async()=>{const r=await restoreCloudToLocal();setCounts(`Récupéré : ${r.conversations} conversations · ${r.messages} messages · ${r.notes} notes · ${r.tasks} tâches`);toast.success("Données cloud fusionnées avec cet appareil.")})}>Récupérer les données cloud</Button><Button variant="glass" size="touch" disabled={busy} onClick={()=>void run(async()=>{await cloudSignOut();setUser(null);setCounts(null)})}>Se déconnecter</Button></>
 :<><p className="text-sm text-muted-foreground">Créez un compte ou connectez-vous pour sauvegarder vos données dans votre espace privé.</p>
 <label className="block space-y-1 text-sm"><span>Adresse e-mail</span><input type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} className="h-11 w-full rounded-xl border border-border bg-background px-3" /></label>
 <label className="block space-y-1 text-sm"><span>Mot de passe (8 caractères minimum)</span><input type="password" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} className="h-11 w-full rounded-xl border border-border bg-background px-3" /></label>
 <div className="flex flex-wrap gap-2"><Button variant="glow" size="touch" disabled={busy||!email||password.length<8} onClick={()=>void run(async()=>{const u=await cloudSignIn(email,password);setUser(u);toast.success("Connexion réussie.")})}>Se connecter</Button>
 <Button variant="glass" size="touch" disabled={busy||!email||password.length<8} onClick={()=>void run(async()=>{const d=await cloudSignUp(email,password);if(d.user?.id&&!d.session){toast.success("Compte créé. Vérifiez votre e-mail pour confirmer l'inscription.")}else{setUser(d.user as {id:string;email?:string});toast.success("Compte créé.")}})}>Créer un compte</Button></div></>}
 </section>;
}
