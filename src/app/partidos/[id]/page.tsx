"use client";

import { MatchSheet } from "@/components/match-sheet";
import { Poll } from "@/components/poll";
import { Rival } from "@/components/rival";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { GiSoccerBall, GiSoccerKick } from "react-icons/gi";
import { useMatches } from "@/components/matches-context";
import { useTeam } from "@/components/team-context";
import { useAuth } from "@/components/auth-context";
import { MatchExtras } from "@/components/match-extras";
import { FixtureActions } from "@/components/fixture-actions";
import { createPlayerResolver } from "@/lib/player-stats";
const roleByIndex = (index: number) => index === 0 ? "POR" : index < 5 ? "DEF" : index < 8 ? "MED" : "ATA";
const formatDate = (date: string) => new Date(date).toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
const normalize = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/gi, "").toLowerCase();
const GoalIcon = () => <GiSoccerBall className="match-event-icon" aria-label="Gol" role="img" />;
const AssistIcon = () => <GiSoccerKick className="match-event-icon assist" aria-label="Asistencia" role="img" />;

type MatchReport = { overview: string; offensive: string; defensive: string; transitions: string; setPieces: string; strengths: string; conclusions: string; needs: string };
type MatchReportComment = { id: string; authorName: string; body: string; createdAt: string; authorPhoto?: string };
type PlayerMatchReport = { playerId: string; evaluation: string; updatedAt?: string };
const emptyReport: MatchReport = { overview: "", offensive: "", defensive: "", transitions: "", setPieces: "", strengths: "", conclusions: "", needs: "" };

export default function MatchPage() {
  const { id } = useParams<{ id: string }>();
  const view = useSearchParams().get("vista");
  const tab = view === "alineacion" ? "Alineación" : view === "cambios" ? "Cambios" : "Resumen";
  function setTab(label: string) {
    const url = new URL(window.location.href);
    if (label === "Resumen") url.searchParams.delete("vista");
    else url.searchParams.set("vista", normalize(label));
    window.history.replaceState(null, "", url);
  }
  const { matches, loading } = useMatches();
  const { players } = useTeam();
  const { session } = useAuth();
  const isAdmin = session?.role === "ADMIN";
  const [report, setReport] = useState<MatchReport>(emptyReport);
  const [comments, setComments] = useState<MatchReportComment[]>([]);
  const [playerReports, setPlayerReports] = useState<PlayerMatchReport[]>([]);
  const [selectedPlayerId, setSelectedPlayerId] = useState("");
  const [selectedPlayerReport, setSelectedPlayerReport] = useState<PlayerMatchReport | null>(null);
  const [playerReportComments, setPlayerReportComments] = useState<MatchReportComment[]>([]);
  const [editingReport, setEditingReport] = useState(false);
  const [editingPlayerReport, setEditingPlayerReport] = useState(false);
  const [savingReport, setSavingReport] = useState(false);
  const [commentDraft, setCommentDraft] = useState("");
  const [playerCommentDraft, setPlayerCommentDraft] = useState("");
  const match = matches.find((item) => item.id === id);
  const resolvePlayer = createPlayerResolver(players);
  const playerFor = (reference: string | undefined) => {
    const id = resolvePlayer(reference);
    return players.find(player => player.id === id);
  };
  const playerName = (playerId: string) => playerFor(playerId)?.name || playerId;

  const loadReport = async () => {
    const response = await fetch(`/api/admin/match-reports/${id}`, { cache: "no-store" });
    if (!response.ok) return;
    const data = await response.json();
    setReport({ ...emptyReport, ...(data.report || {}) });
    setComments(data.comments || []);
    setPlayerReports(data.playerReports || []);
    setSelectedPlayerId((current) => current || data.playerReports?.[0]?.playerId || "");
  };

  useEffect(() => { if (isAdmin && id) void loadReport(); }, [isAdmin, id]);

  const saveReport = async () => {
    setSavingReport(true);
    const response = await fetch(`/api/admin/match-reports/${id}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(report) });
    setSavingReport(false);
    if (response.ok) setEditingReport(false);
  };

  const addComment = async () => {
    const body = commentDraft.trim();
    if (!body) return;
    const response = await fetch(`/api/admin/match-reports/${id}/comments`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ body }) });
    if (!response.ok) return;
    setCommentDraft("");
    await loadReport();
  };

  const loadPlayerReport = async () => {
    if (!selectedPlayerId) return;
    const response = await fetch(`/api/admin/match-reports/${id}/player-reports/${encodeURIComponent(selectedPlayerId)}`, { cache: "no-store" });
    if (!response.ok) return;
    const data = await response.json();
    setSelectedPlayerReport(data.report || null);
    setPlayerReportComments(data.comments || []);
  };

  useEffect(() => { if (isAdmin && selectedPlayerId) void loadPlayerReport(); }, [isAdmin, selectedPlayerId, id]);

  const savePlayerReport = async () => {
    if (!selectedPlayerReport) return;
    setSavingReport(true);
    const response = await fetch(`/api/admin/match-reports/${id}/player-reports/${encodeURIComponent(selectedPlayerReport.playerId)}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ evaluation: selectedPlayerReport.evaluation }) });
    setSavingReport(false);
    if (response.ok) { setEditingPlayerReport(false); await loadReport(); }
  };

  const addPlayerComment = async () => {
    const body = playerCommentDraft.trim();
    if (!body || !selectedPlayerId) return;
    const response = await fetch(`/api/admin/match-reports/${id}/player-reports/${encodeURIComponent(selectedPlayerId)}/comments`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ body }) });
    if (!response.ok) return;
    setPlayerCommentDraft("");
    await loadPlayerReport();
  };

  if (loading) return <main className="content-page shell"><p className="muted">Cargando partido...</p></main>;
  if (!match) return <main className="content-page shell"><h1>Partido no encontrado<span>.</span></h1><Link className="text-link" href="/jornadas">Volver a jornadas</Link></main>;

  const goals = match.events.filter((event) => event.type === "goal");
  const substitutions = match.events.filter((event) => event.type === "substitution");
  const dismissals = match.events.filter((event) => event.type === "red");
  const mvp = match.events.find((event) => event.type === "mvp");
  const mvpPlayer = mvp ? playerFor(mvp.player) : undefined;
  const substitutionIn = new Map(substitutions.map((event) => [playerFor(event.player)?.id || event.player, event.minute]));
  const substitutionOut = new Map(substitutions.map((event) => [playerFor(event.relatedPlayer)?.id || event.relatedPlayer, event.minute]));
  const substitutionByIncomingPlayer = new Map(substitutions.map((event) => [playerFor(event.player)?.id || event.player, event]));
  const hasLineup = match.starters.length || match.substitutes.length;
  const aldapanFirst = match.isHome !== false;
  const clubScore = aldapanFirst ? match.homeScore : match.awayScore;
  const pendingGoals = goals.filter(goal => goal.player !== match.opponent).length < (clubScore ?? 0);
  const eventMarks = new Map<string, { goals: number; assists: number }>();
  for (const event of goals) {
    const scorer = playerFor(event.player)?.id; const assistant = playerFor(event.relatedPlayer)?.id;
    if (scorer) eventMarks.set(scorer, { ...(eventMarks.get(scorer) || { goals: 0, assists: 0 }), goals: (eventMarks.get(scorer)?.goals || 0) + 1 });
    if (assistant) eventMarks.set(assistant, { ...(eventMarks.get(assistant) || { goals: 0, assists: 0 }), assists: (eventMarks.get(assistant)?.assists || 0) + 1 });
  }
  const starterId = (name: string) => match.starters.find((reference) => normalize(playerName(reference)) === normalize(name) || normalize(reference) === normalize(name));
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
  const placedStarters = preferredFormation.flat().map(starterId).filter((playerId): playerId is string => Boolean(playerId));
  const formation = match.lineup?.map(row=>row.filter(Boolean)) ?? [...preferredFormation.map((row) => row.map(starterId).filter((playerId): playerId is string => Boolean(playerId))), ...match.starters.filter((playerId) => !placedStarters.includes(playerId)).map((playerId) => [playerId])];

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
  return <main className="content-page shell match-detail">
    <nav className="fixture-nav" aria-label="Partidos del Aldapan">
      {adjacent(-1)}
      <Link href={league ? { pathname: "/jornadas", query: { temporada: match.season, jornada: match.competition.match(/jornada\s+(\d+)/i)?.[1] } } : "/amistosos"}>{league ? "Jornadas" : "Amistosos"}</Link>
      {adjacent(1)}
    </nav>
    <header className="match-detail-header">
      <span className="section-label">{match.competition} - {formatDate(match.date)}</span>
      <div className="match-scoreboard">
        {match.status === "bye" ? <b className="bye-score">DESCANSO</b> : <><div><strong>{aldapanFirst ? "Aldapan Gora" : match.opponent}</strong><small>{aldapanFirst ? "ALG" : match.opponentShort}</small></div><b>{match.status === "upcoming" ? match.date.slice(11, 16) || "Por confirmar" : `${match.homeScore ?? "—"} - ${match.awayScore ?? "—"}`}</b><div><small>{aldapanFirst ? match.opponentShort : "ALG"}</small><strong>{aldapanFirst ? match.opponent : "Aldapan Gora"}</strong></div></>}
      </div>
      {match.status === "finished" && <p>{match.venue || "Campo por confirmar"} · Finalizado · {match.duration || 90}'</p>}
    </header>

    {isAdmin && match.status!=="bye" && <MatchSheet key={match.id} game={match} formation={formation} />}
    {match.status === "upcoming" && league && <Rival match={match} />}
    {match.status === "upcoming" && <FixtureActions key={match.id} match={match} />}
    {session && match.status === "upcoming" && <Link className="squad-link" href={`/vestuario?partido=${encodeURIComponent(match.id)}`}>Disponibilidad y convocatoria →</Link>}
    {match.status === "finished" && <>
    <nav className="match-view-switch" aria-label="Secciones del partido">
      {(["Resumen", "Alineación", "Cambios"] as const).map(label =>
        <button key={label} type="button" aria-pressed={tab === label} onClick={() => setTab(label)}>{label}</button>
      )}
    </nav>
    {tab === "Resumen" && <>
    {view==="mvp" && <Poll key={match.id} game={match} admin={isAdmin}/>}
    <section className="match-detail-card match-summary-card">
      <div className="detail-card-heading"><h2>Resumen del partido</h2>
        {match.status === "finished" && <span>{pendingGoals ? "Goleadores pendientes" : goals.length === 1 ? "1 gol" : `${goals.length} goles`}</span>}
      </div>
      <div className="scorer-summary">{goals.map((goal, index) => {
        const ownGoal = normalize(goal.player).includes("golenpropiapuerta");
        return <div key={`${goal.player}-${index}`}><strong className={ownGoal ? "own-goal-name" : undefined}>{ownGoal ? playerName(goal.player) : <><GoalIcon />{playerName(goal.player)}</>}</strong><span>{ownGoal ? "Autogol" : "Gol"}</span>{goal.relatedPlayer ? <small><AssistIcon />Asistencia: {playerName(goal.relatedPlayer)}</small> : null}</div>;
      })}</div>
      {dismissals.length ? <div className="match-discipline"><strong>Expulsiones</strong>{dismissals.map((event, index) => <span key={`${event.player}-${index}`}>{playerName(event.player)} · {event.minute}'{event.detail ? ` · ${event.detail}` : ""}</span>)}</div> : null}
      {match.status === "finished" && <MatchExtras match={match} formation={formation} playerName={playerName} portrait={mvpPlayer?.photo} />}
    </section>
    {mvp ? <section className="match-detail-card match-mvp-spotlight">
      <div><span className="section-label">JUGADOR DEL PARTIDO</span><h2>MVP: {playerName(mvp.player)}</h2><p>{mvpPlayer?.alias || "Partido enorme de principio a fin."}</p></div>
      {mvpPlayer?.photo ? <img src={mvpPlayer.photo} alt={`Foto de ${mvpPlayer.name}`} /> : <div className="mvp-photo-placeholder">{playerName(mvp.player).slice(0, 1)}</div>}
    </section> : null}
    </>}
    {tab === "Alineación" && (hasLineup ? match.competition.startsWith("Liga") ?
      <section className="match-detail-card league-lineup-card">
        <div className="league-pitch-panel">
          <div className="detail-card-heading"><h2>Alineación</h2><span>{match.starters.length} jugadores</span></div>
          <div className="league-pitch">
            <i className="league-halfway" /><i className="league-circle" /><i className="league-box top" /><i className="league-box bottom" />
            <div className="league-formation">{formation.map((row, rowIndex) => <div className={`league-line league-line-${rowIndex}`} key={rowIndex}>{row.map((playerId) => {
              const player = playerFor(playerId); const marks = eventMarks.get(player?.id || playerId);
              return <div className="league-player" key={playerId}>{player && <Link className="pitch-profile" aria-label={`Ver ficha de ${player.name}`} href={`/equipo/${encodeURIComponent(player.id)}?partido=${encodeURIComponent(match.id)}`} />}{player?.photo ? <img src={player.photo} alt={player.name} /> : <span className="league-player-placeholder">{playerName(playerId).slice(0, 1)}</span>}<span className="league-player-label">{player?.number ? <i>#{player.number}</i> : null}<b>{playerName(playerId)}</b></span>{marks?.goals || marks?.assists ? <span className="league-event-markers">{marks?.goals ? <em className="league-event goal"><GoalIcon />{marks.goals > 1 ? marks.goals : null}</em> : null}{marks?.assists ? <em className="league-event assist"><AssistIcon />{marks.assists > 1 ? marks.assists : null}</em> : null}</span> : null}{substitutionOut.has(player?.id || playerId) ? <small>CAM {substitutionOut.get(player?.id || playerId)}'</small> : null}</div>;
            })}</div>)}</div>
          </div>
        </div>
      </section> : <section className="match-detail-card lineup-overview-card">
      <div className="detail-card-heading">
        <h2>Alineacion titular</h2>
        <span>{match.starters.length} jugadores</span>
      </div>
      <div className="lineup-list lineup-starters">
        {match.starters.map((playerId, index) => {
          const changedAt = substitutionOut.get(playerId);
          return <div className={changedAt ? "changed-player" : ""} key={playerId}>
            <b>{index + 1}</b>
            <span>{playerName(playerId)}{changedAt ? <i className="change-badge">CAM {changedAt}'</i> : null}</span>
            <small>{roleByIndex(index)}</small>
          </div>;
        })}
      </div>
      </section> : <p className="muted">Alineación pendiente de registrar.</p>)}
    {tab === "Cambios" && (match.substitutes.length ?
        <aside className="league-bench-panel">
          <div className="detail-card-heading"><h2>Cambios</h2><span>{substitutions.length}</span></div>
          <p className="bench-panel-help">Suplentes utilizados</p>
          <div className="league-bench-photos">{match.substitutes.map((playerId) => {
            const player = playerFor(playerId); const incomingKey = player?.id || playerId; const substitution = substitutionByIncomingPlayer.get(incomingKey);
            return <div className="league-bench-player" key={playerId}>{player?.photo ? <img src={player.photo} alt={player.name} /> : <span>{playerName(playerId).slice(0, 1)}</span>}<div><b>{playerName(playerId)}</b>{substitution ? <small><time>{substitution.minute}'</time><i>entra por</i><strong>{playerName(substitution.relatedPlayer || "")}</strong></small> : <small className="unused-substitute">Sin minutos</small>}</div></div>;
          })}</div>
        </aside>
      : <p className="muted">Sin cambios registrados.</p>)}
    </>}
    {match.status==="finished" && tab==="Resumen" && view!=="mvp" && <Poll key={match.id} game={match} admin={isAdmin}/>}
    {isAdmin && match.status === "finished" ? <section className="match-detail-card private-match-report">
      <div className="private-player-head"><div><span className="section-label">JUNTA · INFORME PRIVADO</span><h2>Análisis del partido</h2></div><button className="admin-edit-button" type="button" onClick={() => setEditingReport((value) => !value)}>{editingReport ? "Cancelar" : "Editar informe"}</button></div>
      {editingReport ? <div className="private-report-editor">{([
        ["overview", "Contexto y resumen", "context"], ["offensive", "Organización ofensiva", "team"], ["defensive", "Organización defensiva", "team"], ["transitions", "Transición ofensiva", "team"], ["setPieces", "Transición defensiva y balón parado", "team"], ["strengths", "Fortalezas y debilidades", "neutral"], ["conclusions", "Conclusiones principales", "conclusion"], ["needs", "Necesidades del modelo", "warning"],
      ] as const).map(([field, label, tone]) => <article className={tone} key={field}><h3>{label}</h3><textarea value={report[field]} onChange={(event) => setReport((current) => ({ ...current, [field]: event.target.value }))} /></article>)}<button className="admin-save-button" disabled={savingReport} type="button" onClick={() => void saveReport()}>{savingReport ? "Guardando..." : "Guardar informe"}</button></div> : <div className="private-report-content">{([
        ["overview", "Contexto y resumen", "context"], ["offensive", "Organización ofensiva", "team"], ["defensive", "Organización defensiva", "team"], ["transitions", "Transición ofensiva", "team"], ["setPieces", "Transición defensiva y balón parado", "team"], ["strengths", "Fortalezas y debilidades", "neutral"], ["conclusions", "Conclusiones principales", "conclusion"], ["needs", "Necesidades del modelo", "warning"],
      ] as const).filter(([field]) => report[field]).map(([field, label, tone]) => <article className={tone} key={field}><h3>{label}</h3><p>{report[field]}</p></article>)}</div>}
      <div className="private-comments">
        <div className="private-comments-head"><h3>Notas de la junta</h3><span>{comments.length}</span></div>
        <div className="comment-compose"><textarea value={commentDraft} onChange={(event) => setCommentDraft(event.target.value)} placeholder="Añade una nota interna sobre el partido..." maxLength={3000} /><button className="admin-save-button" type="button" onClick={() => void addComment()}>Añadir comentario</button></div>
        <div className="comment-list">{comments.map((comment) => <article className="comment-bubble" key={comment.id}>{comment.authorPhoto ? <img src={comment.authorPhoto} alt="" /> : <span>{comment.authorName.slice(0, 1)}</span>}<div><b>{comment.authorName}</b><small>{new Date(comment.createdAt).toLocaleDateString("es-ES", { day: "numeric", month: "short", year: "numeric" })}</small><p>{comment.body}</p></div></article>)}</div>
      </div>
      {playerReports.length ? <div className="match-player-reports">
        <div className="private-comments-head"><div><span className="section-label">RENDIMIENTO INDIVIDUAL</span><h3>Valoraciones por jugador</h3></div><span>{playerReports.length}</span></div>
        <div className="match-player-report-grid">{playerReports.map((item) => { const player = playerFor(item.playerId); return <button className={selectedPlayerId === item.playerId ? "active" : ""} type="button" key={item.playerId} onClick={() => { setSelectedPlayerId(item.playerId); setEditingPlayerReport(false); }}>{player?.photo ? <img src={player.photo} alt="" /> : <span>{playerName(item.playerId).slice(0, 1)}</span>}<b>{playerName(item.playerId)}</b></button>; })}</div>
        {selectedPlayerReport ? <div className="match-player-report-detail"><div className="private-player-head"><div><span className="section-label">RENDIMIENTO · {match.opponent.toUpperCase()}</span><h3>{playerName(selectedPlayerReport.playerId)}</h3></div><button className="admin-edit-button" type="button" onClick={() => setEditingPlayerReport((value) => !value)}>{editingPlayerReport ? "Cancelar" : "Editar valoración"}</button></div>{editingPlayerReport ? <><textarea value={selectedPlayerReport.evaluation} onChange={(event) => setSelectedPlayerReport((current) => current ? { ...current, evaluation: event.target.value } : current)} /><button className="admin-save-button" disabled={savingReport} type="button" onClick={() => void savePlayerReport()}>{savingReport ? "Guardando..." : "Guardar valoración"}</button></> : <p>{selectedPlayerReport.evaluation || "Pendiente de valoración."}</p>}
          <div className="private-comments player-report-comments"><div className="private-comments-head"><h3>Comentarios sobre este rendimiento</h3><span>{playerReportComments.length}</span></div><div className="comment-compose"><textarea value={playerCommentDraft} onChange={(event) => setPlayerCommentDraft(event.target.value)} placeholder={`Añade una nota sobre ${playerName(selectedPlayerReport.playerId)}...`} maxLength={3000} /><button className="admin-save-button" type="button" onClick={() => void addPlayerComment()}>Añadir comentario</button></div><div className="comment-list">{playerReportComments.map((comment) => <article className="comment-bubble" key={comment.id}>{comment.authorPhoto ? <img src={comment.authorPhoto} alt="" /> : <span>{comment.authorName.slice(0, 1)}</span>}<div><b>{comment.authorName}</b><small>{new Date(comment.createdAt).toLocaleDateString("es-ES", { day: "numeric", month: "short", year: "numeric" })}</small><p>{comment.body}</p></div></article>)}</div></div>
        </div> : null}
      </div> : null}
    </section> : null}
  </main>;
}
