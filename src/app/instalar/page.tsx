"use client";

import {useEffect,useState} from "react";
import Link from "next/link";
import {Bell,CheckCircle2,EllipsisVertical,PlusSquare,Share,Smartphone,UserRound,Download} from "lucide-react";
import {useAuth} from "@/components/auth-context";
import {useTeam} from "@/components/team-context";
import {Alerts} from "@/components/alerts";
import "./install.css";

type Prompt=Event & {prompt:()=>Promise<void>};
export default function InstallPage(){
  const {session}=useAuth();
  const {players}=useTeam();
  const player=players.find(p=>p.id===session?.playerId);
  const [android,choose]=useState(false);
  const [standalone,setMode]=useState(false);
  const [added,setAdded]=useState(false);
  const [prompt,offer]=useState<Prompt>();
  useEffect(()=>{
    choose(/Android/i.test(navigator.userAgent));
    const display=matchMedia("(display-mode: standalone)");
    const update=()=>setMode(display.matches||!!(navigator as Navigator & {standalone?:boolean}).standalone);
    const ready=(event:Event)=>{event.preventDefault();offer(event as Prompt)};
    const done=()=>{setAdded(true);offer(undefined)};
    update();
    display.addEventListener("change",update);
    window.addEventListener("beforeinstallprompt",ready);
    window.addEventListener("appinstalled",done);
    return ()=>{
      display.removeEventListener("change",update);
      window.removeEventListener("beforeinstallprompt",ready);
      window.removeEventListener("appinstalled",done);
    };
  },[]);
  return <main className="setup shell">
    <span className="section-label">Aldapan Gora · Guía rápida</span>
    <h1>El equipo en tu móvil<span>.</span></h1>
    <section>
      <h2>{standalone||added?<CheckCircle2/>:<Smartphone/>}{standalone?"App abierta desde el inicio":added?"App instalada":"Instala la app"}</h2>
      {!standalone&&!added&&<>
        <div className="setup-tabs">
          <button aria-pressed={!android} onClick={()=>choose(false)}>iPhone</button>
          <button aria-pressed={android} onClick={()=>choose(true)}>Android</button>
        </div>
        <p>Abre este enlace en <b>{android?"Chrome":"Safari"}</b>. Si estás en WhatsApp, usa el menú para abrirlo en el navegador.</p>
        {android&&prompt&&<button className="setup-install" onClick={()=>{void prompt.prompt().catch(()=>{});offer(undefined)}}><Download size={18}/> Instalar Aldapan</button>}
        <ol>
          <li>{android?<EllipsisVertical/>:<Share/>}<span>{android?"Toca los tres puntos de arriba a la derecha.":<>Toca <b>Compartir</b> (Share). Si no lo ves, abre el menú.</>}</span></li>
          <li><PlusSquare/><span>Elige <b>Añadir a pantalla de inicio</b>{android?" y pulsa Instalar.":" (Add to Home Screen)."}</span></li>
          {!android&&<li><CheckCircle2/><span>Activa <b>Abrir como app web</b> (Open as Web App) si aparece y toca <b>Añadir</b>.</span></li>}
        </ol>
      </>}
      {!standalone&&<p className="setup-note">¿Ya la tienes? Abre el icono de Aldapan y entra en <b>Inicio → Avisos</b>.</p>}
    </section>
    <section>
      <h2>{session?<CheckCircle2/>:<UserRound/>} {session?"Sesión iniciada":"Cuenta de jugador"}</h2>
      {session?<p>{session.name} · {player?"Ficha vinculada a "+player.name:"Sin ficha vinculada. Consulta con la junta."}</p>:
        <><p>Elige tu ficha al crear la cuenta. Cuando la junta la apruebe, inicia sesión desde el icono de la app.</p>
        <Link href="/crear-cuenta">Crear cuenta →</Link> · <Link href="/iniciar-sesion?instalar">Iniciar sesión →</Link></>}
    </section>
    <section>
      <h2><Bell/> Avisos en este móvil</h2>
      {standalone?<Alerts key={session?.email||"guest"} inline/>:<p>Desde el icono de la app, abre <b>Avisos</b>, marca <b>Noticias del club</b> y pulsa <b>Activar avisos</b>. Acepta el permiso. Con tu cuenta vinculada, marca también <b>Convocatorias y MVP</b>.</p>}
    </section>
    <Link href="/">Volver a Inicio →</Link>
  </main>;
}
