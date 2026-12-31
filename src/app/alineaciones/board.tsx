"use client";

import { useState } from "react";
import Link from "next/link";
import { useAuth } from "@/components/auth-context";
import { TacticalNotes } from "@/components/tactical-notes";
import { useSearchParams } from "next/navigation";
import AlignmentBuilder from "./alignment-builder";
import { ChevronRight, ClipboardList, FileText } from "lucide-react";
import { librarySections, tacticalDocuments } from "@/lib/tactical-library";

import { SportsAnalysis } from "@/components/sports-analysis";

export default function Board({member,playerName,model,admin,linked}:{member:boolean;playerName?:string;model:string;admin:boolean;linked:boolean}) {
  const { session } = useAuth();
  const params=useSearchParams();
  const view=params.get("vista");
  const isAdmin=admin && session?.role==="ADMIN";
  const staff=isAdmin || session?.role==="BOARD";
  const personal=!!session && (linked || staff);
  const tab=view==="biblioteca" ? "biblioteca" : view==="alineaciones" ? "alineaciones" : view==="personal" ? "personal" : member && view==="analisis" ? "analisis" : "modelo";
  const [built,setBuilt]=useState(view==="alineaciones");
  function select(key:string){
    if(key==="alineaciones") setBuilt(true);
    window.history.replaceState(null,"","/modelo?vista="+key);
  }
  return <main className="content-page shell pizarra-page">
    <div className="page-intro"><div><span className="section-label">ALDAPAN GORA</span><h1>Pizarra<em>.</em></h1><p>El fútbol también se juega con la cabeza. Descubre cómo jugamos y ponte en la piel del míster.</p></div></div>
    <div className="club-switch board-tabs">
      {[["analisis","Análisis deportivo"],["modelo","Modelo de juego"],["alineaciones","Crea tu alineación"],["personal",playerName?"Mi táctica · "+playerName:"Mi táctica"],["biblioteca","Biblioteca"]].filter(([key])=>member || key!=="analisis").map(([key,title])=>
        <button key={key} style={key==="biblioteca"?{gridColumn:"1 / -1"}:undefined} aria-pressed={tab===key} onClick={()=>select(key)}>{title}</button>)}
    </div>
    {!member && tab!=="alineaciones" && <section className="club-box"><p>Entra con tu cuenta aprobada para ver este apartado.</p><Link className="text-link" href="/iniciar-sesion">Iniciar sesión →</Link></section>}
    {member && tab==="biblioteca" && <section className="club-box tactical-library" aria-label="Biblioteca">
      {librarySections.map(section => <section key={section.title}>
        <h2>{section.title}</h2>
        <p>{section.description}</p>
        <ul>{tacticalDocuments.filter(doc => doc.section === section.title).map(doc => <li key={doc.slug}>
          <Link href={"/modelo/biblioteca/"+doc.slug}>
            <FileText aria-hidden/><strong>{doc.title}</strong><ChevronRight aria-hidden/>
          </Link>
        </li>)}</ul>
      </section>)}
    </section>}
    {member && <div hidden={tab!=="modelo"}><Model published={model}/></div>}
    {(tab==="alineaciones" || built) && <div hidden={tab!=="alineaciones"} className="pizarra-builder"><AlignmentBuilder admin={staff} owner={session?.email??"guest"} key={session?.email??"guest"} /></div>}
    {tab==="personal" && member && !personal && <p>Necesitas una ficha vinculada para recibir indicaciones.</p>}
    {tab==="personal" && personal && <TacticalNotes key={session?.email} admin={staff} linked={linked}/>}
    {tab==="analisis" && member && <SportsAnalysis/>}
  </main>;
}

function Model({published}:{published:string}){
  return <div className="tactic-stack collective">
    <section className="club-box tactic-card">
      {published ? <><h2>Plan de juego</h2><p>{published}</p></> : <>
        <p>Pronto podrás consultar aquí cómo queremos jugar como equipo.</p>
        <div className="tactic-status"><ClipboardList aria-hidden/><strong>En desarrollo</strong></div>
      </>}
    </section>
  </div>;
}
