"use client";
import {ReturnLink} from "@/components/return-link";

import {useEffect,useState} from "react";
import Link from "next/link";
import {ArrowRight,Check,Bell,Compass,Share,SquarePlus,ChevronRight,Smartphone,UserRound,Download} from "lucide-react";
import {FaApple,FaAndroid,FaChrome} from "react-icons/fa";
import {useAuth} from "@/components/auth-context";
import {useTeam} from "@/components/team-context";
import "./install.css";

type Prompt=Event & {prompt:()=>Promise<void>};
export default function InstallPage(){
  const {session}=useAuth();
  const {players}=useTeam();
  const player=players.find(p=>p.id===session?.playerId);
  const [guide,choose]=useState("");
  const [standalone,setMode]=useState(false);
  const [added,setAdded]=useState(false);
  const [prompt,offer]=useState<Prompt>();
  useEffect(()=>{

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
  const installed=standalone||added;
  const platforms=["iPhone / iPad","Android"];
  return <main className="setup shell">
    <ReturnLink fallback="/personal" caption="Volver a Mi perfil"/>
    <span className="section-label">GUÍA DE INSTALACIÓN</span>
    <h1>El equipo en tu móvil<span>.</span></h1>
    <p>Accede al club directamente desde tu pantalla de inicio.</p>
    <section className="setup-status">
      <div>{installed?<Check className="setup-check"/>:<Smartphone/>}
        <div><h2>{installed?"Aplicación instalada":"Instala la aplicación"}</h2>
          <p>{installed?"El Aldapan Gora ya está en tu dispositivo.":"Añade Aldapan Gora a tu pantalla de inicio. Si ya tienes el icono, abre la app desde ahí."}</p>
        </div>
      </div>
      <div>{player?.photo?<img className="setup-avatar" src={player.photo} alt=""/>:<UserRound/>}
        {session ? <><b>{player?"Cuenta vinculada":"Sesión iniciada"}</b><span>{player?.name || session.name}{player && <Check size={16}/>}</span></> :
          <><Link href="/iniciar-sesion?instalar">Iniciar sesión</Link><Link href="/crear-cuenta">Crear cuenta →</Link></>}
      </div>
    </section>
    {installed ? <Link className="setup-action" href="/">Ir al inicio <ArrowRight/></Link> :
      <button className="setup-action" onClick={async()=>{
        if(prompt){offer(undefined);try {await prompt.prompt();return;} catch { /* Show the manual steps. */ }}
        choose(platforms[Number(/Android/i.test(navigator.userAgent))]);
        document.getElementById("pasos")?.scrollIntoView({block:"start"});
      }}><Download/> {prompt?"Instalar app":"Ver cómo instalar"}</button>}
    <h2 id="pasos">{installed?"Instalación en otro dispositivo":"Instalación paso a paso"}</h2>
    <p>Consulta los pasos para instalar la app en {installed?"otro":"tu"} móvil.</p>
    <section className="setup-guides">
      {platforms.map((name,i)=><div key={name}>
        <button aria-expanded={guide===name} onClick={()=>choose(guide===name?"":name)}><i className="setup-platform">{i?<FaAndroid/>:<FaApple/>}</i>
          <span>{name}<small>{i?"Chrome":"Safari"}</small></span><ChevronRight/>
        </button>
        {guide===name && <>
          <ol className="install-steps">
            <li>{i?<FaChrome/>:<Compass/>}<div><b>Abre {i?"Chrome":"Safari"}</b><small>Entra en aldapangora.es.</small></div></li>
            <li><Share/><div><b>Pulsa Compartir</b><small>Busca la caja con la flecha hacia arriba.</small></div></li>
            <li><SquarePlus/><div><b>Añadir a pantalla de inicio</b><small>{i?"Si no aparece en Compartir, abre el menú de Chrome y confirma con Instalar.":"Activa Abrir como app web si aparece y toca Añadir."}</small></div></li>
            <li><img src="/club-crest.png?v=3" alt=""/><div><b>Inicia sesión</b><small>Abre Aldapan Gora desde tu pantalla de inicio.</small></div></li>
          </ol>
          <Link className="setup-notices" href="/personal#avisos"><Bell/><span><b>Configura tus avisos</b><small>Mi perfil → Notificaciones</small></span></Link>
        </>}
      </div>)}
    </section>
  </main>;
}
