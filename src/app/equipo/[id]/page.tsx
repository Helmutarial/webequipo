"use client";
import {useEntryState} from "@/components/return-link";
import {ReturnLink} from "@/components/return-link";

import { FileText, ChevronDown } from "lucide-react";
import { useParams, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useTeam } from "@/components/team-context";
import { useMatches } from "@/components/matches-context";
import { PlayerPerformance, type PlayerTab } from "@/components/player-performance";
import { getMatchSeason, getSeasons } from "@/lib/season-utils";
import { useAuth } from "@/components/auth-context";
import { footLabel, PlayerReportText } from "@/components/player-report-text";
import { RichTextEditor } from "@/components/rich-text-editor";

import { ProfilePicker } from "@/components/profile-picker";

export default function PlayerPage() {
  const { session } = useAuth();
  const { id } = useParams<{ id: string }>();
  return <PlayerContent key={JSON.stringify([id,session?.email,session?.role,session?.playerId])}/>;
}

function PlayerContent() {
  const { id } = useParams<{ id: string }>();
  const origin = useSearchParams().get("partido");
  const { players } = useTeam();
  const { matches, loading } = useMatches();
  const { session } = useAuth();
  const player = players.find((item) => item.id === id);
  const league = useMemo(() => matches.filter(match => match.competition.startsWith("Liga")), [matches]);
  const seasons = getSeasons(league);
  const [tab, setTab] = useEntryState<PlayerTab>("tab","Resumen");
  const [selectedSeason, setSelectedSeason] = useEntryState("selectedSeason","2026/27");
  const visibleSeason = seasons.includes(selectedSeason) ? selectedSeason : seasons[0];
  const scopedMatches = league.filter(match => getMatchSeason(match) === visibleSeason);
  const [privateProfile, setPrivateProfile] = useState<{ ratings:{matchId:string;evaluation:string}[]; age: number | null; heightCm: number | null; weightKg: number | null; dominantFoot: string; naturalPosition: string; secondaryPositions: string; analysis: string; keysToUse: string; cautions: string; tacticalFit: string; comments: { id: string; authorName: string; body: string; createdAt: string; authorPhoto?: string }[] } | null>(null);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [commentDraft, setCommentDraft] = useState("");
  const isAdmin = session?.role === "ADMIN";

  const staff=isAdmin || session?.role==="BOARD";
  const canRead = staff || session?.playerId === id;
  useEffect(() => {
    if (!canRead || !id) { setPrivateProfile(null); return; }
    const controller=new AbortController();
    setPrivateProfile(null);setEditing(false);
    void fetch(`/api/admin/player-profiles/${id}`, { cache: "no-store",signal:controller.signal }).then(async (response) => {
      if (!response.ok) return setPrivateProfile(null);
      const data = await response.json();
      if(controller.signal.aborted)return;
      setPrivateProfile({ ...data.profile, ratings:data.ratings||[], comments: data.comments || [] });
    }).catch(() => {if(!controller.signal.aborted)setPrivateProfile(null)});
    return ()=>controller.abort();
  }, [id, canRead, session?.email,session?.role]);

  const savePrivateProfile = async () => {
    if (!privateProfile) return;
    setSaving(true);
    const response = await fetch(`/api/admin/player-profiles/${id}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(privateProfile) });
    setSaving(false);
    if (response.ok) setEditing(false);
  };
  const addComment = async () => {
    if (!commentDraft.trim()) return;
    const response = await fetch(`/api/admin/player-profiles/${id}/comments`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ body: commentDraft }) });
    if (!response.ok) return;
    setCommentDraft("");
    const data = await fetch(`/api/admin/player-profiles/${id}`, { cache: "no-store" }).then((result) => result.json());
    setPrivateProfile({ ...data.profile, ratings:data.ratings||[], comments: data.comments || [] });
  };

  if (!player) return <main className="content-page shell"><p>Jugador no encontrado.</p><ReturnLink fallback="/equipo" caption="Volver al equipo"/></main>;

  const sections = [["Análisis", "analysis", "analysis"], ["Claves de aprovechamiento", "keysToUse", "positive"], ["Precauciones", "cautions", "warning"], ["Encaje táctico", "tacticalFit", "fit"]] as const;
  return <main className="content-page shell player-page"><ReturnLink fallback={origin?"/partidos/"+encodeURIComponent(origin)+"?vista=alineacion":"/equipo"} caption={origin?"Volver a la alineación":"Volver a la plantilla"}/><section className="player-profile"><div className="profile-photo">{player.photo ? <img src={player.photo} alt={player.name} /> : <span>{player.name.slice(0, 1)}</span>}<b>{player.number ? `#${player.number}` : "Sin dorsal"}</b></div><div className="profile-copy"><span className="section-label">FICHA DEL JUGADOR</span><h1>{player.name}<em>.</em></h1><p className="profile-alias">“{player.alias}”</p>{player.bio && player.bio !== "Jugador del Aldapan Gora." && <p>{player.bio}</p>}<div className="player-stats-filter">
          <ProfilePicker label="Temporada" value={visibleSeason} options={seasons.map(value => ({ value, label:value }))} onChange={setSelectedSeason} />
          <div className="profile-competition">Competición<strong>Liga</strong></div>
        </div>
          {loading ? <p>Cargando estadísticas…</p> : <PlayerPerformance key={player.id} ratings={canRead ? privateProfile?.ratings : undefined} tab={tab} setTab={setTab} player={player} players={players} matches={scopedMatches} competition="Liga" />}
        </div></section>{tab === "Resumen" && canRead && privateProfile && <details className="player-report"><summary><FileText size={19}/>Informe deportivo<ChevronDown size={18}/></summary><section className="private-player-view"><div className="private-player-head"><div><span className="section-label">{staff ? "VESTUARIO · JUNTA" : "MI INFORME · PRIVADO"}</span></div>{isAdmin && <button className="text-action" onClick={() => setEditing(!editing)}>{editing ? "Cancelar" : "Editar ficha"}</button>}</div>
        <div className="private-player-facts"><span>{privateProfile.age ?? "—"} años</span><span>{privateProfile.heightCm ?? "—"} cm</span><span>{privateProfile.weightKg ?? "—"} kg</span><span>{footLabel(privateProfile.dominantFoot)}</span><span>{player.position?.replace(/\s*\/\s*/g, "/") || "—"}</span></div>{sections.map(([title, field, tone]) => <article className={`private-section ${tone}`} key={field}><h3>{title}</h3>{editing ? <RichTextEditor label={title} value={privateProfile[field]} onChange={(value) => setPrivateProfile({ ...privateProfile, [field]: value })} /> : <PlayerReportText field={field} value={privateProfile[field]} />}</article>)}{editing && <button className="primary-button" onClick={savePrivateProfile} disabled={saving}>{saving ? "Guardando…" : "Guardar cambios"}</button>}{staff && <article className="private-comments"><h3>Comentarios de la junta</h3><div className="comment-compose"><textarea value={commentDraft} onChange={(event) => setCommentDraft(event.target.value)} placeholder="Añadir un comentario interno…" /><button className="text-action" onClick={addComment}>Enviar</button></div>{privateProfile.comments.map((comment) => <div className="comment-bubble" key={comment.id}>{comment.authorPhoto ? <img src={comment.authorPhoto} alt="" /> : <span>{comment.authorName.slice(0, 1)}</span>}<p><strong>{comment.authorName}</strong>{comment.body}</p></div>)}</article>}</section></details>}</main>;
}
