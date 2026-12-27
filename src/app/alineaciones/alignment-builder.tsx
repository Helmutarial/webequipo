"use client";

import { Check, RotateCcw, Share } from "lucide-react";
import { Grass } from "@/components/starting-eleven";
import "./builder.css";
import { useEffect, useMemo, useRef, useState } from "react";
import { useTeam } from "@/components/team-context";

type FormationKey = "4-3-3" | "4-4-2" | "4-2-3-1" | "4-1-4-1" | "4-5-1" | "3-5-2" | "3-4-3" | "3-4-1-2" | "5-3-2" | "5-4-1" | "5-2-3";
type Position = { id: string; label: string; x: number; y: number };
type PickerRole = "starter" | "substitute";


const formations: Record<FormationKey, Position[]> = {
  "4-3-3": [
    { id: "por", label: "POR", x: 50, y: 91 },
    { id: "ld", label: "DEF", x: 14, y: 72 },
    { id: "dfc1", label: "DEF", x: 38, y: 76 },
    { id: "dfc2", label: "DEF", x: 62, y: 76 },
    { id: "li", label: "DEF", x: 86, y: 72 },
    { id: "mc1", label: "MED", x: 28, y: 52 },
    { id: "mc2", label: "MED", x: 50, y: 57 },
    { id: "mc3", label: "MED", x: 72, y: 52 },
    { id: "ed", label: "ATA", x: 18, y: 25 },
    { id: "dc", label: "ATA", x: 50, y: 18 },
    { id: "ei", label: "ATA", x: 82, y: 25 },
  ],
  "4-4-2": [
    { id: "por", label: "POR", x: 50, y: 91 },
    { id: "ld", label: "DEF", x: 14, y: 72 },
    { id: "dfc1", label: "DEF", x: 38, y: 76 },
    { id: "dfc2", label: "DEF", x: 62, y: 76 },
    { id: "li", label: "DEF", x: 86, y: 72 },
    { id: "md", label: "MED", x: 14, y: 48 },
    { id: "mc1", label: "MED", x: 38, y: 54 },
    { id: "mc2", label: "MED", x: 62, y: 54 },
    { id: "mi", label: "MED", x: 86, y: 48 },
    { id: "dc1", label: "ATA", x: 38, y: 23 },
    { id: "dc2", label: "ATA", x: 62, y: 23 },
  ],
  "4-2-3-1": [
    { id: "por", label: "POR", x: 50, y: 91 },
    { id: "ld", label: "DEF", x: 14, y: 72 },
    { id: "dfc1", label: "DEF", x: 38, y: 76 },
    { id: "dfc2", label: "DEF", x: 62, y: 76 },
    { id: "li", label: "DEF", x: 86, y: 72 },
    { id: "mcd1", label: "MED", x: 36, y: 58 },
    { id: "mcd2", label: "MED", x: 64, y: 58 },
    { id: "mp", label: "MED", x: 50, y: 38 },
    { id: "md", label: "EI/MI", x: 18, y: 36 },
    { id: "mi", label: "ED/MD", x: 82, y: 36 },
    { id: "dc", label: "ATA", x: 50, y: 19 },
  ],
  "4-1-4-1": [
    { id: "por", label: "POR", x: 50, y: 91 },
    { id: "ld", label: "DEF", x: 14, y: 72 },
    { id: "dfc1", label: "DEF", x: 38, y: 76 },
    { id: "dfc2", label: "DEF", x: 62, y: 76 },
    { id: "li", label: "DEF", x: 86, y: 72 },
    { id: "mcd", label: "MED", x: 50, y: 59 },
    { id: "md", label: "MED", x: 15, y: 42 },
    { id: "mc1", label: "MED", x: 38, y: 45 },
    { id: "mc2", label: "MED", x: 62, y: 45 },
    { id: "mi", label: "MED", x: 85, y: 42 },
    { id: "dc", label: "ATA", x: 50, y: 20 },
  ],
  "4-5-1": [
    { id: "por", label: "POR", x: 50, y: 91 },
    { id: "ld", label: "DEF", x: 14, y: 72 },
    { id: "dfc1", label: "DEF", x: 38, y: 76 },
    { id: "dfc2", label: "DEF", x: 62, y: 76 },
    { id: "li", label: "DEF", x: 86, y: 72 },
    { id: "md", label: "MED", x: 12, y: 49 },
    { id: "mc1", label: "MED", x: 32, y: 54 },
    { id: "mc2", label: "MED", x: 50, y: 49 },
    { id: "mc3", label: "MED", x: 68, y: 54 },
    { id: "mi", label: "MED", x: 88, y: 49 },
    { id: "dc", label: "ATA", x: 50, y: 22 },
  ],
  "3-5-2": [
    { id: "por", label: "POR", x: 50, y: 91 },
    { id: "dfc1", label: "DEF", x: 25, y: 74 },
    { id: "dfc2", label: "DEF", x: 50, y: 78 },
    { id: "dfc3", label: "DEF", x: 75, y: 74 },
    { id: "md", label: "MED", x: 10, y: 50 },
    { id: "mc1", label: "MED", x: 30, y: 56 },
    { id: "mc2", label: "MED", x: 50, y: 49 },
    { id: "mc3", label: "MED", x: 70, y: 56 },
    { id: "mi", label: "MED", x: 90, y: 50 },
    { id: "dc1", label: "ATA", x: 37, y: 23 },
    { id: "dc2", label: "ATA", x: 63, y: 23 },
  ],
  "3-4-3": [
    { id: "por", label: "POR", x: 50, y: 91 },
    { id: "dfc1", label: "DEF", x: 25, y: 74 },
    { id: "dfc2", label: "DEF", x: 50, y: 78 },
    { id: "dfc3", label: "DEF", x: 75, y: 74 },
    { id: "md", label: "MED", x: 14, y: 52 },
    { id: "mc1", label: "MED", x: 38, y: 55 },
    { id: "mc2", label: "MED", x: 62, y: 55 },
    { id: "mi", label: "MED", x: 86, y: 52 },
    { id: "ed", label: "ATA", x: 18, y: 25 },
    { id: "dc", label: "ATA", x: 50, y: 18 },
    { id: "ei", label: "ATA", x: 82, y: 25 },
  ],
  "3-4-1-2": [
    { id: "por", label: "POR", x: 50, y: 91 },
    { id: "dfc1", label: "DEF", x: 25, y: 74 },
    { id: "dfc2", label: "DEF", x: 50, y: 78 },
    { id: "dfc3", label: "DEF", x: 75, y: 74 },
    { id: "md", label: "MED", x: 14, y: 52 },
    { id: "mc1", label: "MED", x: 38, y: 56 },
    { id: "mc2", label: "MED", x: 62, y: 56 },
    { id: "mi", label: "MED", x: 86, y: 52 },
    { id: "mp", label: "MED", x: 50, y: 38 },
    { id: "dc1", label: "ATA", x: 38, y: 21 },
    { id: "dc2", label: "ATA", x: 62, y: 21 },
  ],
  "5-3-2": [
    { id: "por", label: "POR", x: 50, y: 94 },
    { id: "carr1", label: "DEF", x: 8, y: 67 },
    { id: "dfc1", label: "DEF", x: 29, y: 72 },
    { id: "dfc2", label: "DEF", x: 50, y: 75 },
    { id: "dfc3", label: "DEF", x: 71, y: 72 },
    { id: "carr2", label: "DEF", x: 92, y: 67 },
    { id: "mc1", label: "MED", x: 30, y: 52 },
    { id: "mc2", label: "MED", x: 50, y: 56 },
    { id: "mc3", label: "MED", x: 70, y: 52 },
    { id: "dc1", label: "ATA", x: 38, y: 22 },
    { id: "dc2", label: "ATA", x: 62, y: 22 },
  ],
  "5-4-1": [
    { id: "por", label: "POR", x: 50, y: 94 },
    { id: "ld", label: "DEF", x: 8, y: 67 },
    { id: "dfc1", label: "DEF", x: 29, y: 72 },
    { id: "dfc2", label: "DEF", x: 50, y: 75 },
    { id: "dfc3", label: "DEF", x: 71, y: 72 },
    { id: "li", label: "DEF", x: 92, y: 67 },
    { id: "md", label: "MED", x: 14, y: 47 },
    { id: "mc1", label: "MED", x: 38, y: 53 },
    { id: "mc2", label: "MED", x: 62, y: 53 },
    { id: "mi", label: "MED", x: 86, y: 47 },
    { id: "dc", label: "ATA", x: 50, y: 22 },
  ],
  "5-2-3": [
    { id: "por", label: "POR", x: 50, y: 94 },
    { id: "ld", label: "DEF", x: 8, y: 67 },
    { id: "dfc1", label: "DEF", x: 29, y: 72 },
    { id: "dfc2", label: "DEF", x: 50, y: 75 },
    { id: "dfc3", label: "DEF", x: 71, y: 72 },
    { id: "li", label: "DEF", x: 92, y: 67 },
    { id: "mc1", label: "MED", x: 38, y: 53 },
    { id: "mc2", label: "MED", x: 62, y: 53 },
    { id: "ed", label: "ATA", x: 18, y: 25 },
    { id: "dc", label: "ATA", x: 50, y: 18 },
    { id: "ei", label: "ATA", x: 82, y: 25 },
  ],
};

export default function AlignmentBuilder({owner,admin}:{owner:string;admin:boolean}) {
  const { players: teamPlayers } = useTeam();
  const players = useMemo(() => teamPlayers.filter((player) => player.active).map((player) => ({ id: player.id, name: player.name, number: player.number, position: player.position, initials: player.name.slice(0, 1).toUpperCase() })), [teamPlayers]);
  const [formation, setFormation] = useState<FormationKey>("4-3-3");
  const [lineup, setLineup] = useState<Record<string, string[]>>({});
  const [slotPicker, setSlotPicker] = useState<string | null>(null);
  const [pickerRole, setPickerRole] = useState<PickerRole>("starter");
  const [saved, setSaved] = useState(false);
  const [query,setQuery] = useState("");
  const [sharing, setSharing] = useState(false);
  const [shareMessage, setShareMessage] = useState("");
  const captureRef = useRef<HTMLDivElement | null>(null);

  const storageKey="aldapan-lineup:"+owner;
  useEffect(()=>{
    try{
      const data=JSON.parse(localStorage.getItem(storageKey)||"null");
      if(data && Object.hasOwn(formations,data.formation) && data.lineup){
        setFormation(data.formation);
        setLineup(data.lineup);
        setSaved(true);
      }
    }catch{setShareMessage("No se pudo recuperar el once guardado.")}
  },[storageKey]);
  function saveLineup(){
    try{
      localStorage.setItem(storageKey,JSON.stringify({formation,lineup}));
      setSaved(true);setShareMessage("");
    }catch{setShareMessage("No se pudo guardar en este dispositivo.")}
  }
  const positions = formations[formation];
  const starters=positions.filter(p=>lineup[p.id]?.length).length;
  const assigned = useMemo(() => Object.values(lineup).flat(), [lineup]);


  const pickerPlayers = players.filter(p => !assigned.includes(p.id) &&
    [p.name,p.position,String(p.number)].join(" ").toLocaleLowerCase("es").includes(query.trim().toLocaleLowerCase("es")))
    .sort((a,b)=>(a.number||Infinity)-(b.number||Infinity) || a.name.localeCompare(b.name,"es"));
  const ordered = [...positions].sort((a,b)=>a.y-b.y);
  const rows = [...formation.split("-").map(Number).reverse(),1].map(size=>ordered.splice(0,size).sort((a,b)=>a.x-b.x));
  const chooseFormation = (value: FormationKey) => {
    if(value===formation) return;
    setFormation(value);
    setLineup({});
    setSaved(false);
  };

  const openPicker = (positionId: string) => {
    const existing = lineup[positionId] ?? [];
    setQuery("");
    setSlotPicker(positionId);
    setPickerRole(existing.length === 0 ? "starter" : "substitute");
  };

  const choosePlayer = (playerId: string) => {
    if (!slotPicker) return;
    setLineup((current) => {
      const existing = current[slotPicker] ?? [];
      if (existing.includes(playerId)) return current;
      if (pickerRole === "starter") return { ...current, [slotPicker]: [playerId, existing[1]].filter(Boolean) };
      if (existing.length >= 2) return current;
      return { ...current, [slotPicker]: [...existing, playerId] };
    });
    setSlotPicker(null);
    setSaved(false);
  };

  const removePlayer = (positionId: string, playerId: string) => {
    setLineup((current) => {
      const nextPlayers = (current[positionId] ?? []).filter((id) => id !== playerId);
      const next = { ...current };
      if (nextPlayers.length) next[positionId] = nextPlayers;
      else delete next[positionId];
      return next;
    });
    setSaved(false);
  };

  const getPlayer = (id: string) => players.find((player) => player.id === id);
  const getPhoto = (id: string) => teamPlayers.find((player) => player.id === id)?.photo || "";

  const shareLineup = async () => {
    setSharing(true);
    setShareMessage("");
    try {
      if (!captureRef.current) throw new Error("No se encontró la alineación");
      const { toBlob } = await import("html-to-image");
      const pngBlob = await toBlob(captureRef.current, {
        cacheBust: true,
        pixelRatio: 2,
        backgroundColor: "#15171c",
        filter: (node) => !(node instanceof HTMLElement && node.classList.contains("share-skip")),
      });
      if (!pngBlob) throw new Error("No se pudo exportar la imagen");
      const file = new File([pngBlob], `alineacion-${formation}.png`, { type: "image/png" });
      if (navigator.share && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ title: `Alineacion Aldapan Gora - ${formation}`, text: "Nuestra alineacion del Aldapan Gora", files: [file] });
        setShareMessage("Imagen lista para compartir");
      } else {
        const downloadUrl = URL.createObjectURL(pngBlob);
        const link = document.createElement("a");
        link.href = downloadUrl;
        link.download = file.name;
        link.click();
        URL.revokeObjectURL(downloadUrl);
        window.open("https://wa.me/?text=" + encodeURIComponent(`Alineacion Aldapan Gora - ${formation}`), "_blank", "noopener,noreferrer");
        setShareMessage("Imagen descargada. Adjunta el PNG en WhatsApp.");
      }
    } catch (error) {
      if ((error as Error).name !== "AbortError") setShareMessage("No se pudo preparar la imagen. Intentalo de nuevo.");
    } finally {
      setSharing(false);
    }
  };

  return <div className="builder-page">
    <section className="builder-workspace shell">


      <div className="pitch-panel builder-card">
        <div className="pitch-toolbar">
          <div><span className="section-label">SISTEMA DE JUEGO</span><h2>{formation}</h2></div>
          <div className="formation-options share-skip">
            {(Object.keys(formations) as FormationKey[]).map((item) => <button key={item} className={formation === item ? "active" : ""} onClick={() => chooseFormation(item)}>{item}</button>)}
          </div>
        </div>
        <div className="xi-sheet builder-sheet" ref={captureRef}>
          <header><div><h2>Mi alineación</h2><p>Aldapan Gora · {starters}/11 titulares</p></div><b>{formation}</b></header>
          <div className="xi-pitch builder-field" data-personal={!admin}>
            <Grass/>
            {rows.map((row,i)=><div className="builder-line" key={i} style={{top:(4+i*78/(rows.length-1))+"%"}}>
              {row.map((position,j)=>{
                const [id,sub]=lineup[position.id] ?? [];
                const player=getPlayer(id);
                const labels:Record<string,string[]>={DEF:row.length===5?["LI","DFC","DFC","DFC","LD"]:row.length===3?["DFC","DFC","DFC"]:["LI","DFC","DFC","LD"],ATA:row.length===3?["EI","DC","ED"]:row.map(()=>"DC")};
                const role=formation==="4-2-3-1"?[["DC"],["EI","MP","ED"],["MC","MCD"],["LI","DFC","DFC","LD"],["POR"]][i][j]:labels[position.label]?.[j] ?? position.id.replace(/[0-9]/g,"").toUpperCase();
                return <button key={position.id} className="xi-spot" aria-label={role+" · "+(player?.name||"Seleccionar jugador")} onClick={()=>openPicker(position.id)}>
                  <span className="xi-face">{id&&getPhoto(id)?<img src={getPhoto(id)} alt=""/>:player?.initials||"+"}</span>
                  {player&&<strong>{player.name}</strong>}<small>{role}</small>{sub&&<small>Supl. {getPlayer(sub)?.name}</small>}
                </button>;
              })}
            </div>)}
          </div>
        </div>
        <div className="pitch-hint">Pulsa cualquier posición para elegir titular, suplente o quitar jugadores</div>
      </div>

      <aside className="summary-panel eleven">
        <span className="section-label">RESUMEN</span>
        <header><h2>Tu once</h2><span><b>{starters}/11</b>{starters===11?"Completo":(11-starters)+" por cubrir"}</span></header>
        <strong className="system-pill">{formation}</strong>
        {["Portería","Defensa","Medio","Ataque"].map((title,index)=>{
          const line=positions.filter(p=>({POR:0,DEF:1,ATA:3}[p.label] ?? 2)===index);
          return <div className="eleven-line" key={title}>
            <strong>{title}<span>{line.filter(p=>lineup[p.id]?.length).length}/{line.length}</span></strong>
            <div>{line.map(p=>{
              const [id,sub]=lineup[p.id] ?? [];
              const photo=id && getPhoto(id);
              return <button key={p.id} onClick={()=>openPicker(p.id)}>
                <span className="slot-face">{photo && <img src={photo} alt=""/>}</span>
                <span>{getPlayer(id)?.name || "Sin asignar"}{sub && <small>Supl. {getPlayer(sub)?.name}</small>}</span>
              </button>;
            })}</div>
          </div>;
        })}
        <div className="eleven-actions">
          <button onClick={shareLineup} disabled={sharing || !starters}><Share/>{sharing?"Preparando…":"Compartir"}</button>
          <button className="save-button" onClick={saveLineup} disabled={!starters}><Check/>{saved?"Guardada":"Guardar alineación"}</button>
          <button onClick={() => { setLineup({}); setSaved(false); setShareMessage(""); }}><RotateCcw/>Reiniciar</button>
        </div>
        {shareMessage && <p className="share-message" aria-live="polite">{shareMessage}</p>}
      </aside>
    </section>

    {slotPicker && <div className="picker-backdrop" role="presentation" onClick={() => setSlotPicker(null)}>
      <section className="player-picker" role="dialog" aria-modal="true" aria-label="Elegir jugador" onClick={(event) => event.stopPropagation()}>
        <div className="picker-header">
          <div><span className="section-label">EDITAR POSICIÓN</span><h2>{positions.find((position) => position.id === slotPicker)?.label}</h2></div>
          <button className="picker-close" aria-label="Cerrar" onClick={() => setSlotPicker(null)}>×</button>
        </div>
        {(lineup[slotPicker] ?? []).length > 0 && <div className="picker-current">
          {(lineup[slotPicker] ?? []).map((playerId, index) => {
            const player = getPlayer(playerId);
            return <div key={playerId}>
              <span><strong>{player?.name}</strong><small>{index ? "Suplente" : "Titular"}</small></span>
              <button onClick={() => removePlayer(slotPicker, playerId)}>Quitar {index ? "suplente" : "titular"}</button>
            </div>;
          })}
        </div>}
        <div className="picker-tabs">
          <button className={pickerRole === "starter" ? "active" : ""} onClick={() => setPickerRole("starter")}>Titular</button>
          <button className={pickerRole === "substitute" ? "active" : ""} onClick={() => setPickerRole("substitute")}>Suplente</button>
        </div>
        <p className="picker-help">Selecciona al jugador para esta posición.</p>
        <input type="search" className="builder-search" aria-label="Buscar jugador" placeholder="Buscar jugador" value={query} onChange={e=>setQuery(e.target.value)}/>
        <div className="picker-grid">
          {pickerPlayers.map((player) => <button className="picker-player" key={player.id} onClick={() => choosePlayer(player.id)}>
            <span className="player-avatar">{getPhoto(player.id) ? <img className="builder-face" src={getPhoto(player.id)} alt="" /> : player.initials}</span>
            <span className="player-data"><strong>{player.name}</strong><small>{player.position} - #{player.number || "SD"}</small></span>
            <span>+</span>
          </button>)}
          {pickerPlayers.length === 0 && <p className="picker-empty">Sin jugadores disponibles para esta selección.</p>}
        </div>
      </section>
    </div>}
  </div>;
}
