import Link from "next/link";
import { ArrowDown, ArrowRight, ArrowUp, RefreshCcw } from "lucide-react";
import { GiSoccerBall } from "react-icons/gi";
import "./starting-eleven.css";

type Starter={
  name:string; id?:string; photo?:string; number?:number;
  goals?:number; assists?:number; exit?:number;
};
import { positions as lines } from "@/lib/recorded-formations";

function Boot(){
  return <svg viewBox="0 0 32 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M3 16c1-3 5-2 9-5l6-6c2 2 5 2 8-2 2 2 3 6 3 9L5 20q-4 0-2-4Z M7 20l.6 1.5m4-3 .6 1.5m9-5 .6 1.5m4-3 .6 1.5M13 11l2 1m1-4 2 1"/>
  </svg>;
}

export function Grass(){
  return <svg className="xi-lines" viewBox="0 0 730 950" preserveAspectRatio="none" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden>
    <path d="M0 475H730"/><circle cx="365" cy="475" r="74"/><circle cx="365" cy="475" r="3" fill="currentColor"/>
    {[0,180].map(angle=><g key={angle} transform={"rotate("+angle+" 365 475)"}>
      <path d="M166 0V120H564V0 M254 0V33H476V0 M284 120Q365 205 446 120 M0 22A22 22 0 0 0 22 0 M708 0A22 22 0 0 0 730 22"/>
    </g>)}
  </svg>;
}

function PlayerSpot({player,position,match}:{player:Starter;position:string;match?:string}){
  const {name,id,photo,number,goals=0,assists=0,exit}=player;
  const content=<>
    <div className="xi-face">
      {photo?<img src={photo} alt=""/>:name[0]}
      {exit!=null&&<span className="xi-exit" aria-label={"Sale en el minuto "+exit}><b>{exit}′</b><RefreshCcw aria-hidden/></span>}
      {match && (goals>0||assists>0) && <span className="xi-events">
        {goals>0&&<span aria-label={"Goles "+goals}><GiSoccerBall className="xi-ball"/>{goals>1&&goals}</span>}
        {assists>0&&<span aria-label={"Asistencias "+assists}><Boot/>{assists>1&&assists}</span>}
      </span>}
    </div>
    <strong>{name.replace(/^Juan Baroffi$/i,"Baroffi")}</strong>
    <small>{match&&number?<span>#{number}</span>:null}{position}</small>
  </>;
  return id?<Link className="xi-spot" href={"/equipo/"+encodeURIComponent(id)+(match?"?partido="+encodeURIComponent(match):"")}>{content}</Link>:<div className="xi-spot">{content}</div>;
}

export function StartingEleven({rows,match,season}:{rows:(Starter|null)[][];match?:string;season?:string}){
  const count=rows.flat().filter(Boolean).length;
  return <section className="xi-sheet">
    <header>
      <div><h2>{match?"Alineación inicial":"XI ideal de la temporada"}</h2>
        <p>{match?count+(count===1?" titular":" titulares"):season+" · Rendimiento por posición"}</p></div>
      <b>4-2-3-1</b>
    </header>
    <div className="xi-pitch">
      <Grass/>
      {lines.map((line,i)=><div className="xi-line" key={i}>
        {line.map((position,j)=>{
          const player=rows[i]?.[j];
          return player?<PlayerSpot key={j} player={player} position={position} match={match}/>:<div key={j} className="xi-spot"/>;
        })}
      </div>)}
    </div>
    {match?<div className="xi-key">
      <span><GiSoccerBall className="xi-ball"/>Gol</span><span><Boot/>Asistencia</span><span><RefreshCcw/>Cambio</span>
    </div>:<details className="xi-rules">
      <summary>Selección según rendimiento y posiciones registradas.<strong>Ver criterios <ArrowRight/></strong></summary>
      <dl>
        <dt>Rendimiento · 60 %</dt><dd>Un gol vale 3 puntos en defensa o portería, 2 en MC o MCD y 1 en ataque. Una asistencia vale 1. Defensas y porteros suman 1 por una portería a cero jugando el partido completo.</dd>
        <dt>Minutos · 25 %</dt><dd>Tiempo en el puesto registrado en el acta de Liga. Una sustitución por sí sola no acredita una posición.</dd>
        <dt>MVP · 15 %</dt><dd>Cada premio cuenta en el puesto registrado en ese partido.</dd>
        <dt>Selección</dt><dd>Cada criterio se compara con el mejor registro del puesto. Se cubren los puestos acreditados y se elige la combinación con mayor puntuación total. Cada jugador aparece una vez.</dd>
      </dl>
    </details>}
  </section>;
}

export function MatchChanges({changes,unused}:{changes:{minute:number;incoming:string;outgoing?:string}[];unused:string[]}){
  return <section className="xi-changes">
    <h2>Cambios</h2>
    {!changes.length&&<p>Sin cambios registrados.</p>}
    {changes.map(({minute,incoming,outgoing},i)=><article key={i}>
      <time>{minute}′</time><strong><ArrowUp aria-label="Entra"/>{incoming}</strong>
      {outgoing&&<><small>por</small><span><ArrowDown aria-label="Sale"/>{outgoing}</span></>}
    </article>)}
    {!!unused.length&&<p><b>Sin minutos</b> · {unused.join(" · ")}</p>}
  </section>;
}
