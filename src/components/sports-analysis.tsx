"use client";

import { Activity, ArrowLeftRight, CircleDot, Goal, Shield, ShieldAlert, TrendingUp } from "lucide-react";
import { useState } from "react";
import { useMatches } from "./matches-context";
import { useOfficialCompetition } from "./official-competition";
import { ProfilePicker } from "./profile-picker";
import { Rival } from "./rival";
import { registeredFixtures, tableFromFixtures } from "@/lib/registered-standings";
import { teamKey, teamLabel } from "@/lib/team-crests";

function Adversaries() {
  const season = "2026/27";
  const [picked,setPicked] = useState("");
  const {matches,loading:loadingMatches} = useMatches();
  const {data,loading} = useOfficialCompetition(season);
  const games = data ? registeredFixtures(data,matches,season) : [];
  const table = data ? tableFromFixtures(data,games) : [];
  const clubKey = teamKey("Aldapan Gora");
  const options = table.filter(row=>teamKey(row.team)!==clubKey).map(row=>({value:row.team,label:teamLabel(row.team)}));
  const opponent = options.find(row=>row.value===picked)?.value ?? options[0]?.value;
  return loading || loadingMatches ? <p>Cargando datos de Liga…</p> : opponent ? <>
      <ProfilePicker filter label="Adversario" value={opponent} options={options} onChange={setPicked}/>
      <div className="fixture-page"><Rival key={opponent} opponent={opponent} season={season}/></div>
    </> : <p>Sin adversarios registrados en esta temporada.</p>;
}

const phases = [
  {icon:Shield, title:"Defensa", status:"Fortaleza", tone:"green", detail:["Centrales complementarios · Laterales versátiles","Recuperación hacia delante con cobertura"]},
  {icon:CircleDot, title:"Centro del campo", status:"Potencial", tone:"amber", detail:["Pase, conducción, asociación y carrera","Requiere organización bajo presión"]},
  {icon:Goal, title:"Ataque", status:"Por desarrollar", tone:"amber", detail:["Mucho apoyo · Poca profundidad natural","Gol colectivo · 1 vs 1 selectivo"]},
  {icon:ArrowLeftRight, title:"Transición defensiva", status:"Riesgo principal", tone:"red", detail:["Evitar que el equipo se parta","Distancias cortas y coberturas"]},
  {icon:Activity, title:"Capacidad física", status:"Heterogénea", tone:"amber", detail:["Recorrido e intensidad en perfiles concretos","Evitar un partido de ida y vuelta"]},
];

const assessments = [
  {title:"Fortalezas colectivas", icon:TrendingUp, tone:"green", items:[
    ["Transición ofensiva","Recuperar y encontrar compañeros en ventaja."],
    ["Progresión asociativa","Organización distribuida entre varios jugadores."],
    ["Variedad ante la presión","Pase, conducción, regate y aceleración."],
    ["Complementariedad ofensiva","Atraer rivales y aprovechar espacios."],
    ["Complementariedad defensiva","Potencial para construir un bloque fiable."],
  ]},
  {title:"Vulnerabilidades colectivas", icon:ShieldAlert, tone:"red", items:[
    ["Dependencia aérea","Necesidad de distribuir bien los emparejamientos."],
    ["Desigualdad física","Distinta capacidad para sostener esfuerzos."],
    ["Producción ofensiva","Escasa transformación de ventajas en ocasiones."],
    ["Falta de profundidad","Demasiados apoyos y pocas rupturas."],
    ["Pérdidas comprometidas","Riesgos innecesarios en zonas sensibles."],
    ["Desequilibrio tras pérdida","Desprotección de espacios al atacar."],
  ]},
];

function ClubAssessment() {
  return <>
    <section className="club-box assessment-card phase-list"><h2>Radiografía táctica</h2><ul>
      {phases.map(({icon:Icon,title,status,tone,detail})=><li key={title}>
        <Icon aria-hidden/><div><h3>{title}</h3><p>{detail.join(". ")}.</p></div><span className="phase-status"><i data-tone={tone}/>{status}</span></li>)}
    </ul></section>
    {assessments.map(({title,icon:Icon,tone,items})=><section className="club-box assessment-card" key={title}>
      <h2><Icon aria-hidden/>{title}</h2><ul>{items.map(([label,detail])=><li key={label}>
        <i data-tone={tone}/><div><h3>{label}</h3><p>{detail}</p></div></li>)}</ul>
    </section>)}
  </>;
}

export function SportsAnalysis() {
  const [view,setView] = useState("Aldapan Gora");
  return <section className="sports-analysis">
    <ProfilePicker filter label="Análisis deportivo" value={view} options={["Aldapan Gora","Adversarios"].map(label=>({label,value:label}))} onChange={setView}/>
    {view==="Adversarios" ? <Adversaries/> : <ClubAssessment/>}
  </section>;
}
