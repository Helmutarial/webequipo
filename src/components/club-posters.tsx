import { Layers, Download, MapPin } from "lucide-react";
import { useState } from "react";
import type { Player } from "@/lib/team";
import type { Match } from "@/lib/matches";
import { getTeamCrest } from "@/lib/team-crests";

async function picture(src?:string|null){
  if(!src)return;
  const image=new Image();
  image.crossOrigin="anonymous";
  image.src=src;
  try {await image.decode();return image;} catch {return;}
}

function poster(){
  const canvas=document.createElement("canvas");
  canvas.width=1080;canvas.height=1350;
  const c=canvas.getContext("2d")!;
  const gold="#e0c58e";
  const bg=c.createLinearGradient(0,0,1080,1350);
  bg.addColorStop(0,"#34302a");bg.addColorStop(.52,"#15171c");bg.addColorStop(1,"#070809");
  c.fillStyle=bg;c.fillRect(0,0,1080,1350);
  c.strokeStyle=gold;c.lineWidth=4;c.strokeRect(32,32,1016,1286);
  function text(value:string,x:number,y:number,size:number,width:number,color="#faf9f5"){
    c.font='700 '+size+'px "Space Grotesk",sans-serif';c.fillStyle=color;c.textAlign="center";c.fillText(value,x,y,width);
  }
  function draw(img:HTMLImageElement|undefined,x:number,y:number,size:number){
    if(!img)return;
    const r=size/Math.max(img.width,img.height);
    c.drawImage(img,x-img.width*r/2,y-img.height*r/2,img.width*r,img.height*r);
  }
  return {canvas,c,gold,text,draw};
}

function Export({make,id}:{make:()=>Promise<HTMLCanvasElement>;id:string}){
  const [busy,set]=useState(false);
  const [error,warn]=useState("");
  async function run(share:boolean){
    set(true);warn("");
    try {
      await document.fonts.ready;
      const canvas=await make();
      const blob=await new Promise<Blob>((ok,no)=>canvas.toBlob(b=>b?ok(b):no(),"image/png"));
      const file=new File([blob],"aldapan-"+id+".png",{type:"image/png"});
      if(share&&navigator.canShare?.({files:[file]})){
        try {await navigator.share({files:[file]});return;}
        catch(e){if(e instanceof DOMException&&e.name==="AbortError")return;}
      }
      const a=document.createElement("a");a.href=URL.createObjectURL(file);a.download=file.name;a.click();
      setTimeout(()=>URL.revokeObjectURL(a.href),30000);
      if(share)warn("Imagen descargada para compartir desde tu dispositivo.");
    }catch{warn("Error al crear el PNG. Vuelve a intentarlo.");}finally{set(false);}
  }
  return <><div className="club-switch"><button disabled={busy} onClick={()=>run(false)}>Descargar PNG</button>
    <button disabled={busy} onClick={()=>run(true)}>Compartir</button></div>{error&&<p role="status">{error}</p>}</>;
}

type Stats=Pick<Player,"minutes"|"appearances"|"goals"|"assists"|"mvpCount">;
export function TradingCard({player,stats,season,competition}:{player:Player;stats:Stats;season:string;competition:string}){
  const score=Math.min(99,Math.round(50+stats.minutes/90+stats.goals*3+stats.assists*2+stats.mvpCount*4));
  const value=stats.minutes?String(score):"—";
  async function make(){
    const {canvas,c,gold,text,draw}=poster();
    const [badge,photo]=await Promise.all([picture("/aldapan-256.png"),picture(player.photo)]);
    c.save();c.beginPath();c.moveTo(40,630);c.lineTo(1040,130);c.lineTo(1040,450);c.lineTo(40,950);c.fillStyle="#c7aa7620";c.fill();c.restore();
    text("ALDAPAN GORA     /     "+season+"     /     "+competition.toUpperCase(),540,116,34,900,gold);
    draw(badge,947,268,140);
    text(value,132,329,124,145,gold);
    text(player.position,132,395,34,145);
    if(photo)draw(photo,540,505,650);else text(player.name[0],540,628,350,450,gold);
    c.fillStyle="#101216";c.fillRect(38,840,1004,450);
    text(player.name.toUpperCase(),540,966,96,912);
    text(player.number?"#"+player.number+"   ·   "+player.alias:player.alias,540,1020,31,900,gold);
    [stats.appearances,stats.minutes,stats.goals,stats.assists,stats.mvpCount].forEach((n,i)=>{
      text(String(n),156+i*192,1170,66,182,gold);
      text(["PJ","MIN","GOLES","ASIST.","MVP"][i],156+i*192,1224,29,172);
    });
    return canvas;
  }
  return <details className="record player-card-export"><summary><Layers size={20}/>Cromo del jugador<Download size={18}/><span><small>Media</small><b>{value}</b> / 99</span></summary>
    <p>Valoración recreativa de {competition} · {season}. Base 50, más 1 por 90 minutos, 3 por gol, 2 por asistencia y 4 por MVP. Máximo 99.</p>
    <Export make={make} id={player.id}/></details>;
}

export function CallPoster({game,names}:{game:Match;names:string[]}){
  async function make(){
    const {canvas,gold,text,draw}=poster();
    const teams=["Aldapan Gora",game.opponent];
    if(game.isHome===false)teams.reverse();
    const badges=await Promise.all(teams.map(team=>picture(getTeamCrest(team))));
    text("CONVOCATORIA",540,148,88,910,gold);
    teams.forEach((team,i)=>{draw(badges[i],278+i*524,282,172);text(team,278+i*524,424,38,443);});
    text("VS",540,293,38,90,gold);
    text(new Date(game.date).toLocaleDateString("es-ES",{weekday:"long",day:"numeric",month:"long"})+" · "+game.date.slice(11,16),540,510,42,928);
    text(game.venue,540,568,32,928,gold);
    const count=Math.ceil(names.length/2),step=Math.min(76,590/count);
    names.forEach((name,i)=>text(name,names.length===1?540:300+i%2*480,640+step/2+Math.floor(i/2)*step,Math.min(42,step*.8),430));
    text(game.competition+"   ·   "+game.season,540,1280,28,900,gold);
    return canvas;
  }
  return <details className="record"><summary>Cartel de convocatoria · {names.length}</summary>
    <p>{names.join(" · ")||"Selecciona los convocados para generar el cartel."}</p>
    {!!names.length&&<Export make={make} id={"convocatoria-"+game.id}/>}
    <MapLink venue={game.venue}/></details>;
}

export function MapLink({venue,compact}:{venue:string;compact?:boolean}){
  return venue ? <a className="text-link" href={"https://www.google.com/maps/search/?api=1&query="+encodeURIComponent(venue.split("·").at(-1)?.trim()+", Madrid")} target="_blank" rel="noopener noreferrer">{compact?<><MapPin/>Ubicación</>:"Abrir en Google Maps ↗"}</a>:null;
}
