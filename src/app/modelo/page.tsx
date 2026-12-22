import Board from "../alineaciones/board";
import { getRequestSession } from "@/lib/auth";
import { getDatabase } from "@/lib/db";

export default async function ModelPage() {
  const session = await getRequestSession();
  const db = await getDatabase();
  const member = session && await db.get(
    "SELECT users.role,users.playerId,players.name FROM users LEFT JOIN players ON players.id=users.playerId WHERE users.email=? AND users.status='APPROVED'", session.email
  );
  const record=member && await db.get("SELECT payload FROM squad_analysis WHERE id='2026-27'");
  const model=member && await db.get("SELECT value FROM app_meta WHERE key='club_game_model'");
  const collective=["Conclusiones principales","Sistemas recomendados","Valoración cualitativa","Composición y equilibrio de la plantilla","Fortalezas y debilidades colectivas","Riesgos colectivos"];
  let sections:{title:string;text:string}[]=[];
  if(record?.payload){
    const data=JSON.parse(record.payload);
    sections=(data.sections??[]).filter((s:{title:string;text:string})=>collective.includes(s.title)&&s.text)
      .map(({title,text}:{title:string;text:string})=>({title,text}));
    if(data.teamAssessment?.detail) sections.push({title:"Valoración del equipo",text:data.teamAssessment.detail});
  }
  return <Board key={session?.email || "guest"} admin={member?.role==="ADMIN" && session?.role==="ADMIN"} linked={!!member?.playerId}
    member={!!member} playerName={member?.name} sectionsForTeam={sections} model={model?.value??""}/>;
}
