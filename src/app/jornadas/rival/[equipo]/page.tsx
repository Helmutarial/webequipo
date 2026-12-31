"use client";
import {useParams} from "next/navigation";
import {Rival} from "@/components/rival";
import {ReturnLink} from "@/components/return-link";
import {teamLabel} from "@/lib/team-crests";

export default function History(){
  const {equipo}=useParams<{equipo:string}>();
  const team=decodeURIComponent(equipo);
  const season="2026/27";
  return <main className="shell content-page squad-page"><ReturnLink fallback="/jornadas" caption="Competición"/>
    <header className="page-intro"><span className="section-label">Temporada {season}</span><h1>{teamLabel(team).replace(/\.$/,"")}<span>.</span></h1></header>
    <div className="fixture-page"><Rival opponent={team} season={season}/></div>
  </main>;
}
