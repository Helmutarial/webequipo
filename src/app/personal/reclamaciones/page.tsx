"use client";
import {ReturnLink} from "@/components/return-link";

import {useEffect,useState} from "react";
import Link from "next/link";
import {useAuth} from "@/components/auth-context";

import {Lightbulb,MessageSquareWarning,Smartphone,MessageCircleMore,MessageSquareText,Send,Shield} from "lucide-react";
import {categories,maxMessage,maxSubject} from "@/lib/claims";

const icons=[Lightbulb,MessageSquareWarning,Smartphone,MessageCircleMore];
const prompts=["Cuéntanos qué podemos mejorar…","¿Qué se le ha escapado al VAR?","¿Qué le falta a la app para jugar en Primera?","Suéltalo, que aquí no sacamos tarjetas…"];
type Claim={id:number;subject:string;category:string;name:string;body:string;created:string};

export default function Claims(){
  const {session}=useAuth();
  return <main className="shell content-page mailbox">
    <ReturnLink fallback="/personal" caption="Mi perfil"/>
    <div className="page-intro">
      <span className="section-label">BUZÓN DEL CLUB</span>
      <h1>Reclamaciones<span>.</span></h1>
      <p>Tu opinión cuenta. Incluso cuando no estemos de acuerdo contigo.</p>
    </div>
    {session ? <Inbox key={session.email} admin={session.role==="ADMIN"}/> :
      <Link href="/iniciar-sesion" className="text-link">Iniciar sesión →</Link>}
  </main>;
}

function Inbox({admin}:{admin:boolean}){
  const [index,choose]=useState(0);
  const [body,write]=useState("");
  const [disguise,mask]=useState(false);
  const [claims,setClaims]=useState<Claim[]>();
  const [message,setMessage]=useState("");
  const [busy,setBusy]=useState(false);
  async function load(){
    try{
      const response=await fetch("/api/reclamaciones",{cache:"no-store"});
      if(!response.ok) throw Error();
      setClaims(await response.json());
    }catch{setMessage("No se pudieron cargar las reclamaciones.")}
  }
  useEffect(()=>{void load()},[]);
  return <>
    <form className="claim-card" onSubmit={async event=>{
      event.preventDefault();
      const form=event.currentTarget;
      const subject=String(new FormData(form).get("subject")||"").trim();
      if(!subject || !body.trim()){setMessage("Escribe un asunto y un mensaje.");return;}
      setBusy(true);
      try{
        const result=await fetch("/api/reclamaciones",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({body,subject,category:categories[index]})});
        if(!result.ok) throw Error();
        form.reset();write("");choose(0);mask(false);
        setMessage("¡Mensaje enviado! La pelota está en el tejado de la junta.");
        await load();
      }catch{setMessage("No se pudo enviar. Revisa el texto e inténtalo de nuevo.")}
      finally{setBusy(false)}
    }}>
      <h2><MessageSquareText/>¿Qué tienes que contarnos?</h2>
      <fieldset disabled={busy}>
        <legend>Tipo de mensaje</legend>
        <div className="claim-options">
          {categories.map((category,i)=>{
            const Icon=icons[i];
            return <button key={category} type="button" aria-pressed={i===index} onClick={()=>choose(i)}><Icon/><span>{category}</span></button>;
          })}
        </div>
        <label>Asunto<input name="subject" required maxLength={maxSubject} placeholder="Ponle un título a tu obra maestra"/></label>
        <label>Mensaje<textarea required rows={4} maxLength={maxMessage} value={body} onChange={e=>write(e.target.value)} placeholder={prompts[index]}/></label>
        <small className="claim-count">{body.length}/{maxMessage}</small>
        <label className="claim-mask">
          <input type="checkbox" checked={disguise} onChange={e=>mask(e.target.checked)}/>
          <span>Hacer el comentario anónimo
            {disguise && <small role="status">¿Anónimo? Al presi no se le escapa nada</small>}
          </span>
        </label>
        <button className="claim-submit" type="submit"><Send/>{busy?"Enviando…":disguise?"Enviar con mi nombre a la junta":"Enviar a la junta"}</button>
      </fieldset>
      {message && <p role="status">{message}</p>}
    </form>
    <aside className="claim-sign"><Shield/><div><strong>La junta te lee.</strong><small>Prometemos leerlo todo. Lo de subirte la cláusula ya lo negociamos.</small></div></aside>
    {!!claims?.length && <details className="claim-history">
      <summary>{admin?"Buzón de la junta":"Mis reclamaciones"} ({claims.length})</summary>
      {claims.map(c=><article className="legend-info" key={c.id}>
        {c.category && <span className="section-label">{c.category.toUpperCase()}</span>}
        {c.subject && <h2>{c.subject}</h2>}
        <small>{c.name} · {new Date(c.created.replace(" ","T")+"Z").toLocaleString("es-ES",{dateStyle:"short",timeStyle:"short"})}</small>
        <p>{c.body}</p>
      </article>)}
    </details>}
  </>;
}
