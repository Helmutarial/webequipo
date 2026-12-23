"use client";
import {ReturnLink} from "@/components/return-link";

import { MatchAttendance } from "@/components/attendance-panel";

import { GiSoccerBall } from "react-icons/gi";
import { StartingEleven, MatchChanges } from "@/components/starting-eleven";
import { PlayerReportText } from "@/components/player-report-text";
import { ReportEditor } from "@/components/report-editor";
import { sections,type Version } from "@/lib/report-format";
import { MatchSheet } from "@/components/match-sheet";
import { Poll } from "@/components/poll";
import { Rival } from "@/components/rival";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useMatches } from "@/components/matches-context";
import { useTeam } from "@/components/team-context";
import { useAuth } from "@/components/auth-context";
import { Check, ChevronDown, FileChartColumn, LockKeyhole } from "lucide-react";
import { getTeamCrest } from "@/lib/team-crests";
import { Laurel } from "@/components/laurel";
import { ShareResult, Timeline } from "@/components/match-extras";
import { FixtureActions } from "@/components/fixture-actions";
import { createPlayerResolver } from "@/lib/player-stats";
const normalize = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/gi, "").toLowerCase();

type MatchReport = { overview: string; offensive: string; defensive: string; transitions: string; setPieces: string; strengths: string; conclusions: string; needs: string };
type MatchReportComment = { id: string; authorName: string; body: string; createdAt: string; authorPhoto?: string };
type PlayerMatchReport = { playerId: string; evaluation: string; updatedAt?: string };
const emptyReport: MatchReport = { overview: "", offensive: "", defensive: "", transitions: "", setPieces: "", strengths: "", conclusions: "", needs: "" };

export default function MatchPage() {
  const { session } = useAuth();
  const { id } = useParams<{ id: string }>();
  return <MatchContent key={JSON.stringify([id,session?.email,session?.role,session?.playerId])}/>;
}

function MatchContent() {
  const { id } = useParams<{ id: string }>();
  const view = useSearchParams().get("vista");
  const tab = view === "alineacion" || view === "cambios" ? "Alineación" : "Resumen";
  function setTab(label: string) {
    const url = new URL(window.location.href);
    if (label === "Resumen") url.searchParams.delete("vista");
    else url.searchParams.set("vista", normalize(label));
    window.history.replaceState({clubFrom:history.state?.clubFrom}, "", url);
  }
  const { matches, loading } = useMatches();
  const { players } = useTeam();
  const { session } = useAuth();
  const isAdmin = session?.role === "ADMIN";
  const canRead = isAdmin || Boolean(session?.playerId);
  const [report, setReport] = useState<MatchReport>(emptyReport);
  const [comments, setComments] = useState<MatchReportComment[]>([]);
  const [playerReports, setPlayerReports] = useState<PlayerMatchReport[]>([]);
  const [selectedPlayerId, setSelectedPlayerId] = useState("");
  const [selectedPlayerReport, setSelectedPlayerReport] = useState<PlayerMatchReport | null>(null);
  const [playerReportComments, setPlayerReportComments] = useState<MatchReportComment[]>([]);
  const [versions,setVersions]=useState<Version[]>([]);
  const [loaded,setLoaded]=useState("");
  const [notice,setNotice]=useState("");
  const [editingPlayerReport, setEditingPlayerReport] = useState(false);

  const [commentDraft, setCommentDraft] = useState("");
  const [playerCommentDraft, setPlayerCommentDraft] = useState("");
  const [savingNote,setSavingNote] = useState(false);
  const [notesVersion,refreshNotes] = useState(0);
  const match = matches.find((item) => item.id === id);
  const resolvePlayer = createPlayerResolver(players);
  const playerFor = (reference: string | undefined) => {
    const id = resolvePlayer(reference);
    return players.find(player => player.id === id);
  };
  const playerName = (playerId: string) => playerFor(playerId)?.name || playerId;

  const loadReport = async (commentsOnly=false,signal?:AbortSignal) => {
    const response = await fetch(`/api/admin/match-reports/${id}`, { cache: "no-store", signal });
    if (!response.ok) {setNotice("No se pudo cargar el informe.");return;}
    const data = await response.json();
    if(signal?.aborted)return;
    if(commentsOnly){setComments(data.comments||[]);return;}
    setLoaded(id);setVersions(data.versions||[]);
    setReport({ ...emptyReport, ...(data.report || {}) });
    setComments(data.comments || []);
    setPlayerReports(data.playerReports || []);
    setSelectedPlayerId(data.playerReports?.[0]?.playerId || "");
  };

  useEffect(() => {
    const controller=new AbortController();
    setLoaded("");setSelectedPlayerId("");setSelectedPlayerReport(null);setPlayerReportComments([]);
    setNotice("");setEditingPlayerReport(false);setCommentDraft("");setPlayerCommentDraft("");
    if(canRead && id)void loadReport(false,controller.signal).catch(()=>{
      if(!controller.signal.aborted)setNotice("No se pudo cargar el informe.");
    });
    return ()=>controller.abort();
  },[canRead,id]);

  useEffect(()=>{
    if(loaded===id && window.location.hash==="#analisis"){
      const panel=document.querySelector<HTMLDetailsElement>("#analisis");
      if(panel){panel.open=true; panel.scrollIntoView();}
    }
  },[loaded,id]);

  const addComment = async () => {
    const body = commentDraft.trim();
    if (!isAdmin || !body) return;
    const response = await fetch(`/api/admin/match-reports/${id}/comments`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ body }) });
    if (!response.ok) return;
    setCommentDraft("");
    await loadReport(true);
  };

  const loadPlayerReport = async (signal?:AbortSignal) => {
    if (!selectedPlayerId) return;
    const response = await fetch(`/api/admin/match-reports/${id}/player-reports/${encodeURIComponent(selectedPlayerId)}`, { cache: "no-store", signal });
    if (!response.ok) return;
    const data = await response.json();
    if(signal?.aborted)return;
    setSelectedPlayerReport(data.report || null);
    setPlayerReportComments(data.comments || []);
  };

  useEffect(()=>{
    const controller=new AbortController();
    setPlayerReportComments([]);
    setSelectedPlayerReport(playerReports.find(r=>r.playerId===selectedPlayerId)||null);
    if(isAdmin && selectedPlayerId && loaded===id)void loadPlayerReport(controller.signal).catch(()=>{
      if(!controller.signal.aborted)setNotice("No se pudieron cargar las notas del jugador.");
    });
    return ()=>controller.abort();
  },[isAdmin,selectedPlayerId,id,loaded,playerReports,notesVersion]);

  const addPlayerComment = async () => {
    const body = playerCommentDraft.trim();
    if (!isAdmin || !body || !selectedPlayerId || selectedPlayerReport?.playerId!==selectedPlayerId) return;
    setSavingNote(true);
    try {
      const response = await fetch(`/api/admin/match-reports/${id}/player-reports/${encodeURIComponent(selectedPlayerId)}/comments`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ body }) });
      if (!response.ok) throw Error();
      setPlayerCommentDraft("");
      refreshNotes(n=>n+1);
    } catch {setNotice("No se pudo guardar la nota privada.");}
    finally {setSavingNote(false);}
  };

  if (loading) return <main className="content-page shell"><p className="muted">Cargando partido...</p></main>;
  if (!match) return <main className="content-page shell"><h1>Partido no encontrado<span>.</span></h1><ReturnLink fallback="/jornadas" caption="Volver a jornadas"/></main>;

  const goals = match.events.filter((event) => event.type === "goal");
  const substitutions = match.events.filter((event) => event.type === "substitution");
  const dismissals = match.events.filter((event) => event.type === "red");
  const mvp = match.events.find((event) => event.type === "mvp");
  const mvpPlayer = mvp ? playerFor(mvp.player) : undefined;

  const substitutionOut = new Map(substitutions.map((event) => [playerFor(event.relatedPlayer)?.id || event.relatedPlayer, event.minute]));
  const aldapanFirst = match.isHome !== false;
  const clubScore = aldapanFirst ? match.homeScore : match.awayScore;
  const pendingGoals = goals.filter(goal => goal.player !== match.opponent).length < (clubScore ?? 0);
  const eventMarks = new Map<string, { goals: number; assists: number }>();
  for (const event of goals) {
    const scorer = playerFor(event.player)?.id; const assistant = playerFor(event.relatedPlayer)?.id;
    if (scorer) eventMarks.set(scorer, { ...(eventMarks.get(scorer) || { goals: 0, assists: 0 }), goals: (eventMarks.get(scorer)?.goals || 0) + 1 });
    if (assistant) eventMarks.set(assistant, { ...(eventMarks.get(assistant) || { goals: 0, assists: 0 }), assists: (eventMarks.get(assistant)?.assists || 0) + 1 });
  }
  const preferredFormation = match.id === "liga-2026-27-atletico-jabalis"
    ? [["juan-baroffi"], ["ortiz", "juanjo", "caspilla"], ["corisco", "molinpower"], ["dani", "mauro-m", "juanma", "dan"], ["javi"]]
    : match.id === "liga-2026-27-estrella-coja"
    ? [["ortiz"], ["ivan", "juanjo", "krepox"], ["molinpower", "corisco"], ["dani", "mauro-m", "rey", "dan"], ["juan-baroffi"]]
    : match.id === "liga-2026-27-boston-turradores"
    ? [["juan-baroffi"], ["moreno", "padri", "krepox"], ["juanma", "molinpower"], ["ivan", "mauro-m", "rey", "dan"], ["javi"]]
    : match.id === "liga-2026-27-aula"
    ? [["juanjo"], ["moreno", "juan-baroffi", "ortiz"], ["corisco", "molinpower"], ["dani", "mauro-m", "juanma", "krepox"], ["javi"]]
    : match.id === "liga-2026-27-acdm-cam"
    ? [["juan-baroffi"], ["ortiz", "moreno", "krepox"], ["corisco", "molinpower"], ["dani", "juanma", "rey", "dan"], ["eskuh"]]
    : match.id === "liga-2026-27-ef-tejar"
    ? [["ortiz"], ["moreno", "corisco", "caspilla"], ["juanma", "molinpower"], ["martin", "dan", "mauro-m", "dani"], ["padri"]]
    : match.id === "liga-2026-27-alacran"
    ? [["juan-baroffi"], ["ortiz", "moreno", "martin"], ["molinpower", "corisco"], ["dani", "plaza", "rey", "krepox"], ["javi"]]
    : [["juanjo"], ["ortiz", "corisco", "caspilla"], ["izan", "molinpower"], ["dani", "mauro-m", "rey", "dan"], ["javi"]];
  // Las actas antiguas guardan referencias de plantilla, a veces con un alias anterior.
  const canonical = (ref:string) => resolvePlayer(ref) || normalize(ref);
  const remaining = new Set(match.starters);
  const template = preferredFormation.map(row => row.map(name => {
    const ref = [...remaining].find(id => canonical(id) === canonical(name));
    if (ref) remaining.delete(ref);
    return ref;
  }));
  const unplaced = [...remaining];
  const positions = match.lineup ?? template.map(row=>row.map(id=>id ?? unplaced.shift() ?? ""));
  const formation = positions.map(row=>row.filter(Boolean));

  const league = match.competition.startsWith("Liga");
  const games = matches.filter(game => game.season === match.season && game.status !== "bye" &&
    (league ? game.competition.startsWith("Liga") : game.competition === match.competition))
    .sort((a, b) => a.date.localeCompare(b.date));
  const current = games.findIndex(game => game.id === match.id);
  const adjacent = (offset: number) => {
    const game = games[current + offset];
    if (!game || current < 0) return <span />;
    const query = game.status === "finished" && tab !== "Resumen" ? "?vista=" + normalize(tab) : "";
    const label = offset < 0 ? "Anterior" : "Siguiente";
    return <Link href={`/partidos/${encodeURIComponent(game.id)}${query}`} title={game.opponent}
      aria-label={`Partido ${label.toLowerCase()} contra ${game.opponent}`}>
      {offset < 0 ? "← Anterior" : "Siguiente →"}
    </Link>;
  };
  const finished = match.status === "finished";
  const against = aldapanFirst ? match.awayScore : match.homeScore;
  const outcome = clubScore == null || against == null ? "" : clubScore === against ? "Empate" : clubScore > against ? "Victoria" : "Derrota";
  const side = (club: boolean) => {
    const crest = club ? "/aldapan-256.png" : getTeamCrest(match.opponent);
    return <div className="fixture-team">
      {crest ? <img src={crest} alt=""/> : <b>{match.opponentShort}</b>}
      <strong>{club ? "Aldapan Gora" : match.opponent}</strong>
    </div>;
  };
  const scorers = new Map<string, {name:string; photo?:string; count:number; assists:string[]}>();
  for (const goal of goals) {
    if(goal.player === match.opponent) continue;
    const player = playerFor(goal.player);
    const key = player?.id || goal.player;
    const row = scorers.get(key) ?? {name:playerName(goal.player),photo:player?.photo,count:0,assists:[] as string[]};
    row.count++;
    if(goal.relatedPlayer) row.assists.push(playerName(goal.relatedPlayer));
    scorers.set(key,row);
  }
  const marks = mvpPlayer && eventMarks.get(mvpPlayer.id);
  const contributions = [marks?.goals && (marks.goals + (marks.goals===1?" gol":" goles")),
    marks?.assists && (marks.assists + (marks.assists===1?" asistencia":" asistencias"))].filter(Boolean).join(" · ");
  const date = new Date(match.date).toLocaleDateString("es-ES", {
    weekday:finished ? undefined : "short", day:"2-digit", month:"short", year:"numeric"
  }).toUpperCase();
  if (view==="convocatoria" || view==="mvp") {
    const attendance=view==="convocatoria";
    return <main className="content-page shell fixture-page poll-page">
    <ReturnLink optional fallback="/personal" caption="Mi perfil"/>
      <span className="section-label">{attendance?"Convocatoria":"Votación MVP"}</span>
      <h1>Aldapan Gora · {match.opponent}</h1>
      <p>{date} · {match.date.slice(11,16)}</p>
      {attendance && match.status!=="upcoming" ? <p>Esta convocatoria ya ha terminado.</p> :
        !attendance && !finished ? <p>La votación aún no está disponible.</p> :
        !session ? <section className="poll-login">
          <Link className="club-action" href={{pathname:"/iniciar-sesion",query:{[view]:match.id}}}>Inicia sesión para {attendance?"responder":"votar"}</Link>
          <p>Si ya tienes sesión en la app, ábrela desde su icono y busca el partido en Inicio, en la campana de recordatorios.</p>
        </section> : attendance ?
          <MatchAttendance initialOpen key={match.id} match={match.id} day={match.date.slice(0,10)}/> :
          <Poll key={match.id} game={match} admin={isAdmin}/>}
      <Link className="poll-return" href={"/partidos/"+encodeURIComponent(match.id)}>Ver ficha del partido →</Link>
    </main>;
  }
  return <main className="content-page shell match-detail fixture-page">
    <ReturnLink optional fallback="/jornadas" caption="Volver a jornadas"/>
    <nav className="fixture-nav" aria-label="Partidos del Aldapan">
      {adjacent(-1)}
      <Link href={league ? { pathname: "/jornadas", query: { temporada: match.season, jornada: match.competition.match(/jornada\s+(\d+)/i)?.[1] } } : "/jornadas"}>Jornadas</Link>
      {adjacent(1)}
    </nav>
    <header className="fixture-hero" data-finished={finished}>
      <h1>{match.competition} · {date}</h1>
      {match.status === "bye" ? <strong>Descanso</strong> : <>
        <div className="fixture-score">
          {side(aldapanFirst)}
          <div className="fixture-center">
            <b>{finished ? (match.homeScore ?? "—")+" – "+(match.awayScore ?? "—") : match.date.slice(11,16) || "Por confirmar"}</b>
            {finished ? <>
              {outcome && <span data-outcome={outcome}>{outcome==="Victoria" && <Check size={14}/>}{outcome}</span>}
              <small>Finalizado · {match.duration || 90}′</small>
            </> : <span>Próximo partido</span>}
          </div>
          {side(!aldapanFirst)}
        </div>
        <div className="fixture-venue">{match.venue || "Campo por confirmar"}
          {!finished && <span>{aldapanFirst ? "Local" : "Visitante"}</span>}
        </div>
        {(!finished || tab==="Resumen") && <div className="fixture-tools">
          {isAdmin && <MatchSheet key={match.id} game={match} formation={formation} />}
          {finished && <ShareResult match={match} formation={formation} playerName={playerName} portrait={mvpPlayer?.photo}/>}
        </div>}
      </>}
    </header>
    {session && match.status === "upcoming" && <MatchAttendance initialOpen={false} key={"attendance-"+match.id+view+session.email} match={match.id} day={match.date.slice(0,10)} />}
    {match.status === "upcoming" && league && <Rival match={match} />}
    {match.status === "upcoming" && <FixtureActions key={"actions-"+match.id} match={match} />}
    {match.status === "finished" && <>
    <nav className="match-view-switch" aria-label="Secciones del partido">
      {(["Resumen", "Alineación"] as const).map(label =>
        <button key={label} type="button" aria-pressed={tab === label} onClick={() => setTab(label)}>{label}</button>
      )}
    </nav>
    {tab === "Resumen" && <>
    <section className="scorer-list">
      <h2>Goleadores</h2>
      {pendingGoals && <small>Goleadores pendientes de registrar</small>}
      {!pendingGoals && !scorers.size && <p>Sin goles del Aldapan.</p>}
      {!!scorers.size && <div>{Array.from(scorers, ([key,row]) =>
        <article key={key}>
          {row.photo ? <img src={row.photo} alt=""/> : <i>{row.name[0]}</i>}
          <div><strong>{row.name}</strong>
            {!!row.assists.length && <small>{row.assists.length===1?"Asistencia":"Asistencias"}: {row.assists.join(", ")}</small>}
          </div>
          <span><GiSoccerBall/>{row.count} {row.count===1?"gol":"goles"}</span>
        </article>)}</div>}
    </section>
      {dismissals.length ? <div className="match-discipline"><strong>Expulsiones</strong>{dismissals.map((event, index) => <span key={`${event.player}-${index}`}>{playerName(event.player)} · {event.minute}'{event.detail ? ` · ${event.detail}` : ""}</span>)}</div> : null}
    {mvp && <section className="match-star">
      {mvpPlayer?.photo ? <img src={mvpPlayer.photo} alt=""/> : <i>{playerName(mvp.player)[0]}</i>}
      <div><small>MVP del partido</small><strong>{playerName(mvp.player)}</strong>
        {contributions && <span>{contributions}</span>}
      </div>
      <Laurel/>
    </section>}
    <Timeline match={match} playerName={playerName}/>
    </>}
    {tab==="Alineación" && <>
      {match.starters.length ? <StartingEleven match={match.id} rows={positions.map(row=>row.map(ref=>{
        if(!ref)return null;
        const player=playerFor(ref);
        const key=player?.id||ref;
        return {id:player?.id,name:playerName(ref),number:player?.number,photo:player?.photo,
          ...eventMarks.get(key),exit:substitutionOut.get(key)};
      }))}/> : <p className="muted">Alineación pendiente de registrar.</p>}
      <MatchChanges changes={substitutions.sort((a,b)=>a.minute-b.minute).map(event=>({
        minute:event.minute,incoming:playerName(event.player),outgoing:event.relatedPlayer?playerName(event.relatedPlayer):undefined
      }))} unused={match.substitutes.filter(ref=>!substitutions.some(e=>canonical(e.player)===canonical(ref))).map(playerName)}/>
    </>}
    </>}
    {canRead && finished && tab==="Resumen" ? <details key={"report-"+match.id} id="analisis" className="fixture-report">
      <summary><FileChartColumn/>Análisis del partido <small><LockKeyhole size={12}/> Privado</small><ChevronDown/></summary>
      <section className="match-detail-card private-match-report">
      {notice&&<p role="status">{notice}</p>}
      {loaded===id&&<>
      <div className="private-report-content private-player-view">{sections.filter(([field])=>report[field]).map(([field,label,tone])=>
        <article className={"private-section "+tone} key={field}><h3>{label}</h3>
          <PlayerReportText field={field==="strengths" ? "strengths" : field==="needs" || field==="conclusions" ? "keysToUse" : "analysis"} value={report[field]} /></article>)}</div>
      {isAdmin && <>
      <ReportEditor key={id+":"+ (versions[0]?.id??0)+(editingPlayerReport?":"+selectedPlayerId:"")} game={match} formation={formation}
        data={{report,playerReports,versions}} editPlayer={editingPlayerReport?selectedPlayerId:undefined}
        onClose={()=>setEditingPlayerReport(false)}
        onSaved={result=>{
          setReport(result.report);setPlayerReports(result.playerReports);setVersions(result.versions);
          setSelectedPlayerId(current=>result.playerReports.some(r=>r.playerId===current)?current:result.playerReports[0]?.playerId||"");
          setNotice("Informe guardado.");
        }}/>
      <div className="private-comments">
        <div className="private-comments-head"><h3>Notas del partido</h3><span>{comments.length}</span></div>
        <small className="board-only"><LockKeyhole size={13}/> Solo visible para la junta</small>
        <div className="comment-compose"><textarea value={commentDraft} onChange={(event) => setCommentDraft(event.target.value)} placeholder="Añade una nota interna sobre el partido..." maxLength={3000} /><button className="admin-save-button" type="button" onClick={() => void addComment()}>Guardar nota privada</button></div>
        <div className="comment-list">{comments.map((comment) => <article className="comment-bubble" key={comment.id}>{comment.authorPhoto ? <img src={comment.authorPhoto} alt="" /> : <span>{comment.authorName.slice(0, 1)}</span>}<div><b>{comment.authorName}</b><small>{new Date(comment.createdAt).toLocaleDateString("es-ES", { day: "numeric", month: "short", year: "numeric" })}</small><p>{comment.body}</p></div></article>)}</div>
      </div>
      </>}
      {playerReports.length ? <div className="match-player-reports">
        {isAdmin && <>
        <div className="private-comments-head"><div><span className="section-label">RENDIMIENTO INDIVIDUAL</span><h3>Valoraciones por jugador</h3></div><span>{playerReports.length}</span></div>
        <div className="match-player-report-grid">{playerReports.map((item) => { const player = playerFor(item.playerId); return <button disabled={savingNote} className={selectedPlayerId === item.playerId ? "active" : ""} type="button" key={item.playerId} onClick={() => { setPlayerCommentDraft("");setSelectedPlayerId(item.playerId); setEditingPlayerReport(false); }}>{player?.photo ? <img src={player.photo} alt="" /> : <span>{playerName(item.playerId).slice(0, 1)}</span>}<b>{playerName(item.playerId)}</b></button>; })}</div>
        </>}
        {selectedPlayerReport && selectedPlayerReport.playerId===selectedPlayerId ? <div className="match-player-report-detail private-player-view"><header className="review-title"><span>Rendimiento · {match.opponent}</span><strong>{playerName(selectedPlayerReport.playerId)}</strong></header>
          <PlayerReportText field="analysis" value={selectedPlayerReport.evaluation || "Pendiente de valoración."}/>
          {isAdmin && <><button className="admin-edit-button" type="button" onClick={()=>{setEditingPlayerReport(true);document.querySelector(".analysis-tools")?.scrollIntoView();}}>Editar valoración</button>
          <div className="private-comments player-report-comments"><div className="private-comments-head"><h3>Notas sobre {playerName(selectedPlayerReport.playerId)}</h3><span>{playerReportComments.length}</span></div>
          <small className="board-only"><LockKeyhole size={13}/> Solo visible para la junta</small><div className="comment-compose"><textarea disabled={savingNote} value={playerCommentDraft} onChange={(event) => setPlayerCommentDraft(event.target.value)} placeholder={`Añade una nota sobre ${playerName(selectedPlayerReport.playerId)}...`} maxLength={3000} /><button className="admin-save-button" type="button" disabled={savingNote} onClick={() => void addPlayerComment()}>Guardar nota privada</button></div><div className="comment-list">{playerReportComments.map((comment) => <article className="comment-bubble" key={comment.id}>{comment.authorPhoto ? <img src={comment.authorPhoto} alt="" /> : <span>{comment.authorName.slice(0, 1)}</span>}<div><b>{comment.authorName}</b><small>{new Date(comment.createdAt).toLocaleDateString("es-ES", { day: "numeric", month: "short", year: "numeric" })}</small><p>{comment.body}</p></div></article>)}</div></div>
          </>}
        </div> : null}
      </div> : null}
    </>}
    </section></details> : null}
    {finished && tab==="Resumen" && <Poll key={match.id} game={match} admin={isAdmin}/>}
  </main>;
}
