"use client";

import { useRef, useState } from "react";
import { useMatches } from "@/components/matches-context";
import { Match, MatchEvent } from "@/lib/matches";
import { calculateMatchMinutes } from "@/lib/player-stats";
import { Player } from "@/lib/team";

import { getTeamCrest, teamKey, type ClubTeam } from "@/lib/team-crests";

const blankMatch = (): Match => ({
  id: "",
  season: "2026/27",
  opponent: "",
  opponentShort: "",
  date: new Date().toISOString().slice(0, 16),
  competition: "Amistoso",
  venue: "Campo Municipal - Gora",
  status: "upcoming",
  isHome: true,
  duration: 90,
  homeScore: null,
  awayScore: null,
  starters: [],
  substitutes: [],
  events: [],
});

const eventLabels = { goal: "Gol", substitution: "Cambio", yellow: "Tarjeta amarilla", red: "Expulsión", mvp: "MVP" };

export default function MatchAdminEditor({ players,rivals=[],team }: { team:ClubTeam; players: Player[]; rivals?:{id:string;name:string}[] }) {
  const { matches, saveMatch, createMatch, deleteMatch } = useMatches();
  const own=team.id==="ALDAPANGORAFC";
  const fixtures=matches.filter(m=>own || [team.id,teamKey(team.name),...(team.aliases||[])].includes(teamKey(m.opponent)));
  const seasons=[...new Set(matches.map(m=>m.season))].sort().reverse();
  const [pickedSeason,setSeason]=useState("");
  const season=pickedSeason||seasons[0]||"2026/27";
  const [tab,setTab]=useState("Datos");
  const shown=fixtures.filter(m=>m.season===season && m.status!=="bye").sort((a,b)=>a.date.localeCompare(b.date));
  const results=shown.filter(m=>m.status==="finished" && m.homeScore!==null && m.awayScore!==null).map(m=>Math.sign((m.homeScore!-m.awayScore!)*(m.isHome===false?-1:1)));
  const [selected, setSelected] = useState<Match | null>(null);
  const [saved, setSaved] = useState(false);
  const [eventDraft, setEventDraft] = useState({ minute: "0", scorer: "", assist: "", subIn: "", subOut: "", mvp: "" });
  const editRef = useRef<HTMLElement | null>(null);
  const rivalGoal=(event:MatchEvent)=>!!selected && [teamKey(selected.opponent),teamKey(selected.opponentShort),"RIVAL"].includes(teamKey(event.player));
  const activePlayers = players.filter((player) => player.active);
  const playerName = (id: string) => players.find((player) => player.id === id)?.name || id;
  const reveal = () => window.setTimeout(() => editRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 0);

  const update = <K extends keyof Match>(field: K, value: Match[K]) => setSelected((current) => current ? { ...current, [field]: value } : current);
  const togglePlayer = (field: "starters" | "substitutes", playerId: string) => setSelected((current) => {
    if (!current) return current;
    const next = current[field].includes(playerId) ? current[field].filter((id) => id !== playerId) : [...current[field], playerId];
    const otherField = field === "starters" ? "substitutes" : "starters";
    return { ...current, [field]: next, [otherField]: current[otherField].filter((id) => id !== playerId) };
  });
  const addEvent = () => setSelected((current) => current ? { ...current, events: [...current.events, { minute: 0, type: "goal", player: players[0]?.id || "", relatedPlayer: "", detail: "Aldapan Gora" }] } : current);
  const addQuickEvent = (type: MatchEvent["type"]) => setSelected((current) => {
    if (!current) return current;
    const firstStarter = current.starters[0] || players[0]?.id || "";
    const firstSubstitute = current.substitutes[0] || players[0]?.id || "";
    const event: MatchEvent = type === "substitution"
      ? { minute: 60, type, player: firstSubstitute, relatedPlayer: firstStarter }
      : type === "mvp"
        ? { minute: 90, type, player: firstStarter }
        : { minute: 0, type, player: firstStarter, relatedPlayer: "", detail: "Aldapan Gora" };
    return { ...current, events: [...current.events, event] };
  });
  const addGoalDraft = (opponentGoal = false) => setSelected((current) => {
    if (!current) return current;
    const event: MatchEvent = {
      minute: Number(eventDraft.minute) || 0,
      type: "goal",
      player: opponentGoal ? current.opponent : eventDraft.scorer,
      relatedPlayer: opponentGoal ? "" : eventDraft.assist,
      detail: opponentGoal ? current.opponent : "Aldapan Gora",
    };
    if (!event.player) return current;
    return {
      ...current,
      homeScore: (current.homeScore ?? 0) + Number(opponentGoal === (current.isHome === false)),
      awayScore: (current.awayScore ?? 0) + Number(opponentGoal !== (current.isHome === false)),
      events: [...current.events, event],
    };
  });
  const addSubstitutionDraft = () => setSelected((current) => {
    if (!current || !eventDraft.subIn || !eventDraft.subOut) return current;
    return { ...current, events: [...current.events, { minute: Number(eventDraft.minute) || 0, type: "substitution", player: eventDraft.subIn, relatedPlayer: eventDraft.subOut }] };
  });
  const addMvpDraft = () => setSelected((current) => {
    if (!current || !eventDraft.mvp) return current;
    return { ...current, events: [...current.events.filter((event) => event.type !== "mvp"), { minute: 90, type: "mvp", player: eventDraft.mvp }] };
  });
  const updateEvent = <K extends keyof MatchEvent>(index: number, field: K, value: MatchEvent[K]) => setSelected((current) => current ? { ...current, events: current.events.map((event, eventIndex) => eventIndex === index ? { ...event, [field]: value } : event) } : current);
  const removeEvent = (index: number) => setSelected((current) => current ? { ...current, events: current.events.filter((_, eventIndex) => eventIndex !== index) } : current);
  const removePickedPlayer = (field: "starters" | "substitutes", playerId: string) => setSelected((current) => current ? { ...current, [field]: current[field].filter((id) => id !== playerId) } : current);
  const eventSummary = (event: MatchEvent) => {
    if (event.type === "goal") return `${playerName(event.player)}${event.relatedPlayer ? ` · asistencia ${playerName(event.relatedPlayer)}` : ""}`;
    if (event.type === "substitution") return `${playerName(event.player)} entra por ${playerName(event.relatedPlayer || "")}`;
    if (event.type === "mvp") return playerName(event.player);
    return event.detail || playerName(event.player);
  };

  const persist = async () => {
    if (!selected) return;
    const exists = Boolean(selected.id && matches.some((match) => match.id === selected.id));
    if (exists) {
      try { setSelected(await saveMatch(selected)); } catch { setSaved(false); alert("No se pudo guardar el partido.");return; }
    }
    else try {await createMatch(selected)} catch {alert("No se pudo crear el partido.");return}
    setSaved(true);
    if (!exists) setSelected(null);
  };

  const liveHomeGoals = selected?.events.filter((event) => event.type === "goal" && !rivalGoal(event)).length ?? 0;
  const liveAwayGoals = selected?.events.filter((event) => event.type === "goal" && rivalGoal(event)).length ?? 0;
  const usedSubstitutes = selected?.events.filter((event) => event.type === "substitution").length ?? 0;
  const selectedMinutes = selected ? calculateMatchMinutes(selected, players) : [];
  const selectedPlayerOptions = selected ? [...new Set([...selected.starters, ...selected.substitutes])] : [];
  const syncScoreFromEvents = () => setSelected((current) => {
    if (!current) return current;
    const homeGoals = current.events.filter((event) => event.type === "goal" && !rivalGoal(event)).length;
    const awayGoals = current.events.filter((event) => event.type === "goal" && rivalGoal(event)).length;
    return { ...current, homeScore: current.isHome===false ? awayGoals : homeGoals, awayScore: current.isHome===false ? homeGoals : awayGoals, status: "finished" };
  });

  function scoreboard(m:Match){
    const side=(name:string,src:string|null)=><span>{src && <img alt="" src={src}/>}<strong>{name}</strong></span>;
    const club=side("Aldapan Gora",getTeamCrest("Aldapan Gora FC")),opponent=side(m.opponent,(team.id!=="ALDAPANGORAFC" && team.crest)||getTeamCrest(m.opponent));
    return <div className="admin-scoreboard">{m.isHome===false?opponent:club}<b>{m.homeScore??"–"} – {m.awayScore??"–"}</b>{m.isHome===false?club:opponent}</div>
  }
  function open(m:Match){setTab("Datos");setSelected(m);setSaved(false);setEventDraft({minute:"0",scorer:"",assist:"",subIn:"",subOut:"",mvp:""});reveal()}
  return <div className="news-workspace">
    {!selected && <><label className="edit-card">Temporada<select value={season} onChange={e=>setSeason(e.target.value)}>{(seasons.length?seasons:[season]).map(v=><option key={v}>{v}</option>)}</select></label>
    <div className="dossier-totals">{["Victorias","Empates","Derrotas"].map((v,i)=><div key={v}><strong>{results.filter(r=>r===1-i).length}</strong>{v}</div>)}</div>
    <section className="edit-card"><h2>Enfrentamientos</h2>{shown.map(m=><article className="fixture-dossier" key={m.id}><strong>{m.competition}</strong><small>{new Date(m.date).toLocaleString("es-ES")}</small>{scoreboard(m)}<small>{m.venue}</small><button onClick={()=>open(m)}>Editar partido →</button></article>)}{!shown.length && <p>Sin partidos en esta temporada.</p>}<button onClick={()=>open({...blankMatch(),season,opponent:own?"":team.name,opponentShort:team.short||""})}>+ Añadir partido</button></section></>}
    {selected ? <section className="edit-card match-edit-card acta-detail" ref={editRef}>
      <button className="text-link" onClick={()=>setSelected(null)}>← {team.name} / Partidos</button><h1>{selected.id?"Editar partido":"Nuevo partido"}</h1>{scoreboard(selected)}
      <nav className="club-switch">{["Datos","Alineación","Eventos"].map(t=><button key={t} aria-pressed={tab===t} onClick={()=>setTab(t)}>{t}</button>)}</nav>
      {tab==="Datos" && <><h2>Información del partido</h2>
      <div className="edit-grid">
        <datalist id="registered-rivals">{rivals.map(rival=><option key={rival.id} value={rival.name}/>)}</datalist>
        <label>Rival<input list="registered-rivals" value={selected.opponent} onChange={(event) => update("opponent", event.target.value)} /></label>
        <label>Temporada<input value={selected.season} onChange={(event) => update("season", event.target.value)} placeholder="2025/26" /></label>
        <label>Siglas rival<input maxLength={5} value={selected.opponentShort} onChange={(event) => update("opponentShort", event.target.value)} placeholder="RIV" /></label>
        <label>Fecha y hora<input type="datetime-local" value={selected.date.slice(0, 16)} onChange={(event) => update("date", event.target.value)} /></label>
        <label>Competición<input value={selected.competition} onChange={(event) => update("competition", event.target.value)} /></label>
        <label className="full-field">Campo<input value={selected.venue} onChange={(event) => update("venue", event.target.value)} /></label>
        <label>Condición<select value={selected.isHome ? "home" : "away"} onChange={(event) => update("isHome", event.target.value === "home")}><option value="home">Local</option><option value="away">Visitante</option></select></label>
        <label>Estado<select value={selected.status} onChange={(event) => update("status", event.target.value as Match["status"])}><option value="upcoming">Próximo</option><option value="finished">Finalizado</option></select></label>
        <label>Duración<input type="number" value={selected.duration || 90} onChange={(event) => update("duration", Math.max(1, Number(event.target.value) || 90))} /></label>
        <label>Goles local · {selected.isHome===false ? selected.opponent : "Aldapan"}<input type="number" value={selected.homeScore ?? ""} onChange={(event) => update("homeScore", event.target.value === "" ? null : Number(event.target.value))} /></label>
        <label>Goles visitante · {selected.isHome===false ? "Aldapan" : selected.opponent}<input type="number" value={selected.awayScore ?? ""} onChange={(event) => update("awayScore", event.target.value === "" ? null : Number(event.target.value))} /></label>
      </div>

      <div className="match-live-summary">
        <div><strong>{selected.starters.length}</strong><span>Titulares</span></div>
        <div><strong>{selected.substitutes.length}</strong><span>Suplentes</span></div>
        <div><strong>{usedSubstitutes}</strong><span>Cambios</span></div>
        <div><strong>{selected.isHome===false?liveAwayGoals:liveHomeGoals} – {selected.isHome===false?liveHomeGoals:liveAwayGoals}</strong><span>Goles en acta</span></div>
      </div>
      <div className="acta-helper-bar">
        <button onClick={syncScoreFromEvents}>Actualizar resultado con el acta</button>
        <button onClick={() => update("status", "finished")}>Marcar finalizado</button>
      </div>

      </>}{tab==="Alineación" && <><div className="match-admin-section">
        <div className="detail-card-heading"><h3>Titulares</h3><span>{selected.starters.length}/11</span></div>
        {selected.starters.length ? <div className="picked-player-list">{selected.starters.map((playerId, index) => <button onClick={() => removePickedPlayer("starters", playerId)} key={playerId}><b>{index + 1}</b>{playerName(playerId)}<span>×</span></button>)}</div> : null}
        <div className="player-pick-grid">
          {activePlayers.map((player) => <button className={selected.starters.includes(player.id) ? "player-pick active" : "player-pick"} onClick={() => togglePlayer("starters", player.id)} key={player.id}>#{player.number || "-"} {player.name}</button>)}
        </div>
      </div>

      <div className="match-admin-section">
        <div className="detail-card-heading"><h3>Suplentes</h3><span>{selected.substitutes.length}</span></div>
        {selected.substitutes.length ? <div className="picked-player-list bench-picks">{selected.substitutes.map((playerId) => <button onClick={() => removePickedPlayer("substitutes", playerId)} key={playerId}>SUP {playerName(playerId)}<span>×</span></button>)}</div> : null}
        <div className="player-pick-grid">
          {activePlayers.map((player) => <button className={selected.substitutes.includes(player.id) ? "player-pick active" : "player-pick"} onClick={() => togglePlayer("substitutes", player.id)} key={player.id}>#{player.number || "-"} {player.name}</button>)}
        </div>
      </div>

      </>}{tab==="Eventos" && <><div className="match-admin-section">
        <div className="detail-card-heading"><h3>Eventos</h3><button className="text-action" onClick={addEvent}>+ Evento manual</button></div>
        <div className="quick-event-actions">
          <button onClick={() => addQuickEvent("goal")}>+ Gol Aldapan</button>
          <button onClick={() => addQuickEvent("substitution")}>+ Cambio</button>
          <button onClick={() => addQuickEvent("mvp")}>+ MVP</button>
        </div>
        <div className="visual-acta">
          <label>Minuto<input type="number" value={eventDraft.minute} onChange={(event) => setEventDraft((current) => ({ ...current, minute: event.target.value }))} /></label>
          <div className="visual-acta-block">
            <h4>Gol</h4>
            <p>Elige goleador y, si quieres, asistente.</p>
            <div className="visual-acta-columns">
              <div><span>Goleador</span><div className="mini-player-grid">{selectedPlayerOptions.map((playerId) => <button className={eventDraft.scorer === playerId ? "active" : ""} onClick={() => setEventDraft((current) => ({ ...current, scorer: playerId }))} key={playerId}>{playerName(playerId)}</button>)}</div></div>
              <div><span>Asistente</span><div className="mini-player-grid">{selectedPlayerOptions.map((playerId) => <button className={eventDraft.assist === playerId ? "active" : ""} onClick={() => setEventDraft((current) => ({ ...current, assist: current.assist === playerId ? "" : playerId }))} key={playerId}>{playerName(playerId)}</button>)}</div></div>
            </div>
            <div className="visual-acta-actions"><button onClick={() => addGoalDraft(false)}>Añadir gol Aldapan</button><button onClick={() => addGoalDraft(true)}>Gol rival</button></div>
          </div>
          <div className="visual-acta-block">
            <h4>Cambio</h4>
            <p>Marca quién entra y quién sale.</p>
            <div className="visual-acta-columns">
              <div><span>Entra</span><div className="mini-player-grid">{selected.substitutes.map((playerId) => <button className={eventDraft.subIn === playerId ? "active" : ""} onClick={() => setEventDraft((current) => ({ ...current, subIn: playerId }))} key={playerId}>{playerName(playerId)}</button>)}</div></div>
              <div><span>Sale</span><div className="mini-player-grid">{selected.starters.map((playerId) => <button className={eventDraft.subOut === playerId ? "active" : ""} onClick={() => setEventDraft((current) => ({ ...current, subOut: playerId }))} key={playerId}>{playerName(playerId)}</button>)}</div></div>
            </div>
            <div className="visual-acta-actions"><button onClick={addSubstitutionDraft}>Añadir cambio</button></div>
          </div>
          <div className="visual-acta-block">
            <h4>MVP</h4>
            <p>Selecciona el jugador del partido.</p>
            <div className="mini-player-grid">{selectedPlayerOptions.map((playerId) => <button className={eventDraft.mvp === playerId ? "active" : ""} onClick={() => setEventDraft((current) => ({ ...current, mvp: playerId }))} key={playerId}>{playerName(playerId)}</button>)}</div>
            <div className="visual-acta-actions"><button onClick={addMvpDraft}>Guardar MVP</button></div>
          </div>
        </div>
        <div className="event-editor-list">
          {selected.events.map((event, index) => <div className="event-editor-row" key={index}>
            <input type="number" value={event.minute} onChange={(change) => updateEvent(index, "minute", Number(change.target.value))} placeholder="min" />
            <select value={event.type} onChange={(change) => updateEvent(index, "type", change.target.value as MatchEvent["type"])}>
              {Object.entries(eventLabels).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
            </select>
            <select value={event.player} onChange={(change) => updateEvent(index, "player", change.target.value)}>
              <option value={selected.opponent}>{selected.opponent || "Gol rival"}</option>
              {players.map((player) => <option value={player.id} key={player.id}>{player.name}</option>)}
            </select>
            <select value={event.relatedPlayer || ""} onChange={(change) => updateEvent(index, "relatedPlayer", change.target.value)}>
              <option value="">Sin asistencia / sale nadie</option>
              {players.map((player) => <option value={player.id} key={player.id}>{playerName(player.id)}</option>)}
            </select>
            <input value={event.detail || ""} onChange={(change) => updateEvent(index, "detail", change.target.value)} placeholder="Detalle" />
            <button className="delete-button compact" onClick={() => removeEvent(index)}>Quitar</button>
            <small>{event.minute || 0}' · {eventLabels[event.type]} · {eventSummary(event)}</small>
          </div>)}
          {!selected.events.length && <p className="muted">Todavia no hay eventos. Añade goles, cambios o MVP.</p>}
        </div>
        <div className="minutes-preview">
          <div className="detail-card-heading"><h3>Minutos calculados</h3><span>{selected.duration || 90}' partido</span></div>
          {selectedMinutes.length ? <div className="minutes-preview-list">{selectedMinutes.map((row) => <div key={row.playerId}>
            <strong>{playerName(row.playerId)}</strong><span>{row.role} · {row.inMinute}' a {row.outMinute}'</span><b>{row.minutes}'</b>
          </div>)}</div> : <p className="muted">Añade titulares y cambios para ver minutos automáticamente.</p>}
        </div>
      </div>

      </>}<button className="save-button" onClick={persist}>{selected.id ? "Guardar partido" : "Crear partido"}</button>
      {selected.id && <button className="delete-button" onClick={async () => { if(!confirm("¿Eliminar este partido y su acta?"))return;try{await deleteMatch(selected.id);setSelected(null)}catch{alert("No se pudo eliminar el partido.")} }}>Eliminar</button>}
      {saved && <span className="saved-notice">Partido guardado.</span>}
    </section> : null}
  </div>;
}
