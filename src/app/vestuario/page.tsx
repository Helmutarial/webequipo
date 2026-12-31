"use client";
import {CallSchedule} from "@/components/call-schedule";
import {ParticipationPanel} from "@/components/participation-panel";
import {ReturnLink} from "@/components/return-link";

import { Suspense, useState } from "react";
import Link from "next/link";
import {useAuth} from "@/components/auth-context";

export default function Room(){
  const {session}=useAuth();

  const staff=session?.role==="ADMIN"||session?.role==="BOARD";
  const [section,choose]=useState("Convocatorias");
  return <main className="shell content-page mailbox calls management">
    <ReturnLink fallback="/personal" caption="Mi perfil"/>
    <div className="page-intro"><span className="section-label">Área privada</span>
      <h1>{staff?"Participación":"Convocatorias"}<span>.</span></h1>
      <p>{staff?"Consulta y gestiona las convocatorias, votaciones y actividad de nuestra comunidad":"Consulta las convocatorias y gestiona tu disponibilidad."}</p>
    </div>
    {staff&&<nav className="admin-tabs" aria-label="Participación">{["Convocatorias","Votaciones","Comunidad"].map(t=><button key={t} className={section===t?"active":""} aria-pressed={section===t} onClick={()=>choose(t)}>{t}</button>)}</nav>}
    {staff&&section!=="Convocatorias"?<ParticipationPanel key={section} tab={section==="Votaciones"?"ballots":"community"}/>:session?<Suspense fallback={<p>Cargando…</p>}><CallSchedule key={session.email+":"+session.role}/></Suspense>:<Link className="text-link" href="/iniciar-sesion?next=/vestuario">Inicia sesión para ver las convocatorias →</Link>}

  </main>;
}

