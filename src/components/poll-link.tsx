import { useState } from "react";
import { Copy, MessageCircle } from "lucide-react";
import type { Match } from "@/lib/matches";

export function PollLink({game,kind}:{game:Match;kind:"convocatoria"|"mvp"}){
  const [feedback,setFeedback]=useState("");
  const url=window.location.origin+"/partidos/"+encodeURIComponent(game.id)+"?vista="+kind;
  const when=game.date.slice(0,10).split("-").reverse().join("/")+" · "+game.date.slice(11,16);
  const title=kind==="mvp"?"Vota al MVP":"¿Vienes al partido?";
  const text=title+" · Aldapan Gora vs. "+game.opponent+" · "+when+"\n"+url;
  return <>
    <div className="poll-links">
      <a target="_blank" rel="noopener noreferrer" href={"https://wa.me/?text="+encodeURIComponent(text)}><MessageCircle size={16}/>WhatsApp</a>
      <button type="button" onClick={async()=>{
        try {await navigator.clipboard.writeText(url);setFeedback("Enlace copiado");}
        catch {setFeedback(url);}
      }}><Copy size={16}/>Copiar enlace</button>
    </div>
    {feedback===url?<input aria-label="Enlace del grupo" readOnly value={url} onFocus={e=>e.target.select()}/>:<small role="status">{feedback}</small>}
  </>;
}
