import { getRequestSession } from "@/lib/auth";
import { getDatabase } from "@/lib/db";
import { calculateMatchMinutes } from "@/lib/player-stats";

export async function GET(request:Request){
  const session=await getRequestSession();
  if(!session) return new Response(null,{status:403});
  const db=await getDatabase();
  const user=await db.get(`SELECT playerId FROM users JOIN players ON players.id=users.playerId
    WHERE email=? AND status='APPROVED' AND players.active=1`,session.email);
  const items:{title:string;detail:string;href:string}[]=[];
  const attendance:typeof items=[];
  if(user){
    const id=user.playerId;
    const now=new Date().toLocaleString("sv-SE",{timeZone:"Europe/Madrid"}).replace(" ","T");
    const games=await db.all(`SELECT m.id,m.opponent,m.date,r.confirmation FROM matches m JOIN attendance_polls a ON a.match_id=m.id AND a.opened=1
      LEFT JOIN match_responses r ON r.match_id=m.id AND r.player_id=?
      WHERE m.status='upcoming' AND m.date>? ORDER BY m.date`,id,now);
    for(const game of games){
      const answered=game.confirmation && game.confirmation!=="Pendiente";
      (answered ? attendance : items).push({title:answered ? "Ver convocatoria" : "¿Vas al partido?",
        detail:game.opponent+" · "+game.date.slice(0,10).split("-").reverse().join("/"),
        href:"/partidos/"+encodeURIComponent(game.id)+"?vista=convocatoria"});
    }
    const polls=await db.all(`SELECT m.* FROM matches m JOIN mvp_polls p ON p.game=m.id
      WHERE p.closed=0 AND m.status='finished' AND NOT EXISTS
      (SELECT 1 FROM mvp_votes WHERE game=m.id AND voter=?) ORDER BY m.date DESC`,id);
    if(polls.length){
      const players=await db.all("SELECT id,name,alias FROM players");
      for(const m of polls){
        const minutes=calculateMatchMinutes({...m,starters:JSON.parse(m.starters),substitutes:JSON.parse(m.substitutes),events:JSON.parse(m.events)},players);
        if(minutes.some(r=>r.playerId===id && r.minutes>0)) items.push({title:"Vota al MVP",detail:m.opponent,href:"/partidos/"+encodeURIComponent(m.id)+"?vista=mvp"});
      }
    }
    if(await db.get("SELECT 1 FROM tactical_notes WHERE player_id=? AND seen=0 AND body<>''",id))
      items.push({title:"Lee tu nota táctica",detail:"Nueva indicación de la Junta",href:"/modelo?vista=personal"});
  }
  return Response.json(new URL(request.url).searchParams.has("home") ? {items,attendance} : items,{headers:{"Cache-Control":"private, no-store"}});
}
