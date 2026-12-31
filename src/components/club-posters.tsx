import { ClipboardList, ChevronDown, Snowflake, Layers, Download, MapPin } from "lucide-react";
import { useState, useCallback, useEffect, useRef } from "react";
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

import { cleanSheetWeight } from "@/lib/player-stats";

type Stats={cleanSheets?:number; cleanSheetBonus?:number} & Pick<Player,"minutes"|"appearances"|"goals"|"assists"|"mvpCount">;
type CardProps={player:Player;stats:Stats;season:string;competition:string;christmas?:boolean};

async function renderCard({player,stats,season,competition,christmas}:CardProps,value:string){
  const {canvas,c,text,draw}=poster();
  const [badge,photo,hat]=await Promise.all([picture("/club-crest.png?v=3"),picture(player.photo),christmas?picture("/navidad-2026.webp"):undefined]);
  const gold="#f4cf8f";
  const bg=c.createRadialGradient(510,575,35,540,545,810);
  bg.addColorStop(0,"#101011");bg.addColorStop(.58,"#171719");bg.addColorStop(1,"#09090b");
  c.fillStyle=bg;c.fillRect(0,0,1080,1350);
  function path(d:string,color:string,width=0){
    const p=new Path2D(d);
    if(width){c.strokeStyle=color;c.lineWidth=width;c.stroke(p)}
    else {c.fillStyle=color;c.fill(p)}
  }
  path("M30 520L820 30H1035L30 786Z","#ffffff04");
  path("M1040 943L590 1320H1040Z","#ffffff04");
  path("M30 326L150 410V880 M150 478a76 76 0 1 0 .1 0 M1054 492H976V707H1054 M976 561Q912 596 976 638","#f8e6c545",2);
  if(player.number){
    c.font="italic 700 370px 'Space Grotesk',sans-serif";c.textAlign="right";
    c.strokeStyle="#f1c47d55";c.lineWidth=2;c.strokeText(String(player.number),960,585,305);
  }
  if(christmas){
    let seed=2026;
    const random=()=> (seed=seed*16807%2147483647)/2147483647;
    for(let i=0;i<580;i++){
      const x=34+random()*1012,y=35+random()*1280,r=random()**4*3+.6;
      c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle="rgba(255,251,238,"+random()*.65+")";c.fill();
    }
    for(const d of ["M30 950 Q160 1050 250 1050 Q117 1020 30 1090Z","M1050 900 Q920 940 796 1050 Q920 996 1050 977Z","M30 1215 Q450 1370 620 1310 Q870 1210 1050 1235 L1050 1320H30Z"]){
      path(d,"#49141d");path(d,"#dcbb81",2);
    }
    path("M80 1320Q293 1200 532 1316Q862 1198 1030 1235Q791 1260 692 1320Z","#173129");
    path("M80 1320Q293 1200 532 1316Q862 1198 1030 1235",gold,2);
    for(const [x,y,a] of [[40,66,-1.06],[1040,712,.25],[1040,813,1.10]]){
      c.save();c.translate(x,y);c.rotate(a);
      if(x===40)c.scale(.66,.66);
      for(let j=0;j<130;j++){
        const dy=j+random()*18,dx=(j%2?1:-1)*random()*38;
        path("M0 "+dy+" l"+dx+" "+(25+random()*32),["#597258","#233e2e","#a3a98a","#2c4434"][j%4],2);
      }
      for(const [u,v] of [[0,47],[12,64],[-10,68]]){
        c.beginPath();c.arc(u,v,10,0,Math.PI*2);c.fillStyle="#9f1925";c.fill();c.fillStyle="#f18f76";c.fillRect(u-5,v-6,4,3);
      }
      c.restore();
    }
  }
  if(photo){
    const layer=document.createElement("canvas");layer.width=1080;layer.height=1350;
    const ctx=layer.getContext("2d")!;
    const top=christmas?165:100,height=christmas?748:836;
    const width=Math.min(900,height*photo.width/photo.height);
    ctx.drawImage(photo,540-width/2,top,width,height);
    ctx.globalCompositeOperation="destination-in";
    const fade=ctx.createLinearGradient(0,730,0,christmas?866:896);
    fade.addColorStop(0,"#000");fade.addColorStop(1,"transparent");
    ctx.fillStyle=fade;ctx.fillRect(0,0,1080,1350);
    const edge=ctx.createLinearGradient(540-width/2,0,540+width/2,0);
    for(const pos of [0,.12,.88,1])edge.addColorStop(pos,pos===0||pos===1?"transparent":"#000");
    ctx.fillStyle=edge;ctx.fillRect(0,0,1080,1350);
    c.save();c.globalCompositeOperation="screen";c.drawImage(layer,0,0);c.restore();
  } else text(player.name[0],540,684,470,445,gold);
  if(hat)c.drawImage(hat,358,137,435,270);
  path("M92 72H203 M877 72H988",gold,2);
  text("ALDAPAN GORA     /     "+season+"     /     "+competition.toUpperCase(),540,82,30,635,gold);
  if(christmas)text("E D I C I Ó N     N A V I D E Ñ A",540,121,22,540,gold);
  draw(badge,925,christmas?228:199,136);
  text(value,155,christmas?268:252,154,186,gold);
  text(player.position.split("/")[0].trim(),155,christmas?326:310,47,194);
  const offset=christmas?-27:0;
  text(player.name.toUpperCase(),540,975+offset,132,885);
  text([player.number?"#"+player.number:"",player.alias].filter(Boolean).join("   ·   "),540,1029+offset,39,christmas?631:890,gold);
  [stats.appearances,stats.minutes,stats.goals,stats.assists,stats.mvpCount].forEach((n,i)=>{
    const x=156+i*192;
    if(i)path("M"+(x-96)+" "+(1098+offset)+"v130",gold,1.4);
    text(String(n),x,1162+offset,76,176,gold);
    text(["PJ","MIN","GOLES","ASIST.","MVP"][i],x,1214+offset,30,172);
  });
  const frame="M73 21H1007L1058 72V1278L1007 1329H73L22 1278V72Z";
  if(christmas)path(frame,"#a67644",10);
  path(frame,gold,4);
  path("M32 403V76L77 31H248 M832 31H1003L1048 76V679 M1048 1000V1274L1003 1319H738 M342 1319H77L32 1274V1000",gold,2);
  return canvas;
}

export function TradingCard(props:CardProps){
  const {player,stats,season,competition,christmas}=props;
  const score=Math.min(99,Math.round(50+stats.minutes/90+stats.goals*3+stats.assists*2+stats.mvpCount*4+(stats.cleanSheetBonus ?? (stats.cleanSheets ?? 0)*cleanSheetWeight(props.player.position))));
  const value=stats.minutes?String(score):"—";
  const [open,setOpen]=useState(false);
  const preview=useRef<HTMLCanvasElement>(null);
  const title=christmas?"Edición navideña":"Cromo del jugador";
  const make=useCallback(()=>renderCard({player,stats,season,competition,christmas},value),[player,stats,season,competition,christmas,value]);
  useEffect(()=>{
    if(!open)return;
    let cancelled=false;
    document.fonts.ready.then(make).then(image=>{
      if(!cancelled)preview.current?.getContext("2d")?.drawImage(image,0,0);
    });
    return ()=>{cancelled=true};
  },[open,make]);
  return <details className="record player-card-export" data-christmas={christmas||undefined} onToggle={e=>setOpen(e.currentTarget.open)}>
    <summary>{christmas?<Snowflake size={20}/>:<Layers size={20}/>}{title}<Download size={18}/><span><small>Media</small><b>{value}</b> / 99</span></summary>
    {open&&<canvas ref={preview} width={1080} height={1350} role="img" aria-label={title+" · "+player.name+" · "+stats.appearances+" partidos, "+stats.minutes+" minutos, "+stats.goals+" goles, "+stats.assists+" asistencias, "+stats.mvpCount+" MVP"}/>}
    <p>{christmas?"Liga 2026/27 · Estadísticas fijas de 2026.":"Valoración recreativa de "+competition+" · "+season+". Base 50, más 1 por 90 minutos, 3 por gol, 2 por asistencia y 4 por MVP. Por portería a cero: 3 en defensa o portería, 2 en el medio y 1 en ataque. Máximo 99."}</p>
    <Export make={make} id={player.id+(christmas?"-navidad-2026":"")}/></details>;
}

type Called=Pick<Player,"name"|"position"|"number">;

function groupOf(position:string){
  const first=position.trim().toUpperCase().split(/[\s/,-]+/)[0];
  if(/^(POR|PT|GK|PORTERO)$/.test(first))return 0;
  if(/^(DF|LI|LD|CAR|DEF|LAT)/.test(first))return 1;
  if(/^(M|CENTRO|VOL)/.test(first))return 2;
  if(/^(DC|DEL|EI|ED|EXT|SD|ATA)/.test(first))return 3;
  return 4;
}

async function renderCall(game:Match,squad:Called[]){
  await document.fonts.ready;
  const {canvas,c,draw}=poster();
  const teams=["Aldapan Gora",game.opponent];
  if(game.isHome===false)teams.reverse();
  const [field,...badges]=await Promise.all([picture("/convocatoria.png"),...teams.map(team=>picture(getTeamCrest(team)))]);
  if(!field)throw Error("Fondo no disponible");
  c.drawImage(field,0,0,1080,1350);
  const shade=c.createLinearGradient(0,0,0,1350);
  shade.addColorStop(0,"#15397144");shade.addColorStop(.4,"#12346144");shade.addColorStop(.5,"#00000000");
  shade.addColorStop(.58,"#00160892");shade.addColorStop(1,"#00110885");
  c.fillStyle=shade;c.fillRect(0,0,1080,1350);
  const gold="#ffe19c";
  function label(value:string,x:number,y:number,size:number,width:number,color="white",space=0){
    c.textAlign="left";c.fillStyle=color;c.font="700 "+size+"px 'Space Grotesk',sans-serif";
    c.letterSpacing=space+"px";c.shadowColor="#0006";c.shadowBlur=5;
    c.fillText(value,x,y,width);c.shadowBlur=0;c.letterSpacing="0px";
  }
  function rule(x:number,y:number,w:number,h=3){c.fillStyle=gold;c.fillRect(x,y,w,h)}
  badges.forEach((badge,i)=>{
    if(badge)draw(badge,170+i*184,171,126);
    else label(teams[i].slice(0,3).toUpperCase(),119+i*184,185,40,108);
  });
  rule(261,145,3,54);
  label("CONVOCATORIA",110,314,46,850,"white",10);rule(112,349,69,4);
  label(teams.join(" vs "),110,411,35,880);
  label(game.competition,110,446,26,870,gold,1);
  const day=new Date(game.date).toLocaleDateString("es-ES",{weekday:"long",day:"numeric",month:"long"}).replace(",","").replace(/^./,s=>s.toUpperCase());
  label(day+" · "+game.date.slice(11,16),110,504,30,870);
  label(game.venue.split("·").map(s=>s.trim().replace(/^Fútbol 11\s*/i,"")).reverse().filter(Boolean).join(" · "),110,540,26,870,gold,1);
  const groups=["Porteros","Defensas","Centrocampistas","Delanteros","Sin posición"].map((title,i)=>({
    title,rows:squad.filter(p=>groupOf(p.position)===i).sort((a,b)=>(a.number||999)-(b.number||999)||a.name.localeCompare(b.name,"es"))
  }));
  const columns=[[groups[0],groups[1]],[groups[2]],[groups[3],groups[4]]];
  const height=Math.max(...columns.map(col=>col.reduce((total,g)=>total+(g.rows.length?g.rows.length+1.9:0),0)));
  const step=Math.min(37,420/height);
  columns.forEach((col,i)=>{
    const x=[110,350,658][i],width=[220,286,330][i];
    let y=799;
    for(const {title,rows} of col){
      if(!rows.length)continue;
      label(title.toUpperCase(),x,y,Math.min(20,step*.64),width,gold,3.8);
      rule(x,y+step*.4,33);y+=step*1.48;
      for(const player of rows){
        const size=Math.min(27,step*.78);
        label(player.number?String(player.number).padStart(2,"0"):"—",x,y,size,48,gold);
        label(player.name.replace(/^Juan Baroffi$/i,"Baroffi"),x+57,y,size,width-57);
        y+=step;
      }
      y+=step*.42;
    }
  });
  rule(112,1227,45,2);label("TEMPORADA "+game.season,110,1266,23,800,"white",4);
  return canvas;
}

export function CallPoster({game,squad,expanded=false}:{game:Match;squad:Called[];expanded?:boolean}){
  const [show,setShow]=useState(expanded);
  const [preview,setPreview]=useState("");
  const signature=JSON.stringify([game,squad]);
  useEffect(()=>{
    if(!show)return;
    let live=true;
    const [match,players]=JSON.parse(signature);
    renderCall(match,players).then(canvas=>{if(live)setPreview(canvas.toDataURL("image/png"))})
      .catch(()=>{if(live)setPreview("error")});
    return ()=>{live=false};
  },[show,signature]);
  return <details className="call-letter" open={show} onToggle={e=>setShow(e.currentTarget.open)}>
    <summary className="cv-disclosure"><ClipboardList/>Carta de convocatoria <span>{squad.length}</span><ChevronDown/></summary>
    {show&&<>
      {preview&&preview!=="error"?<img src={preview} alt={"Convocatoria contra "+game.opponent+" · "+squad.map(p=>p.name).join(", ")}/>:<p>{preview?"No se pudo cargar la carta.":"Generando carta…"}</p>}
      <Export make={()=>renderCall(game,squad)} id={"convocatoria-"+game.id}/>
      <MapLink venue={game.venue}/>
    </>}
  </details>;
}

export function MapLink({venue,compact}:{venue:string;compact?:boolean}){
  return venue ? <a className="text-link" href={"https://www.google.com/maps/search/?api=1&query="+encodeURIComponent(venue.split("·").at(-1)?.trim()+", Madrid")} target="_blank" rel="noopener noreferrer">{compact?<><MapPin/>Ubicación</>:"Abrir en Google Maps ↗"}</a>:null;
}
