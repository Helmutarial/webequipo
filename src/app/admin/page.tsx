"use client";
import {ReturnLink} from "@/components/return-link";

import {RichTextDisplay,RichTextEditor} from "@/components/rich-text-editor";
import {NewsCopy,NewsCopyEditor} from "@/components/news-copy";
import { Eye, Info, Newspaper, Pencil, Search } from "lucide-react";
import { ProfilePicker } from "@/components/profile-picker";
import { playerStates } from "@/lib/team";
import { birthdayKey } from "@/lib/club-date";
import { RosterRow } from "@/components/roster-row";
import { LegendEditor } from "@/components/legends";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/components/auth-context";
import { useTeam } from "@/components/team-context";
import { useNews } from "@/components/news-context";
import { TeamsAdminEditor } from "@/components/teams-admin-editor";
import { NewsFeed } from "@/components/admin-feed";
import UsersAdminEditor from "@/components/users-admin-editor";
import { PendingBadge } from "@/components/users-context";
import { NewsItem } from "@/lib/news";
import { Player } from "@/lib/team";

const blankNews = (): NewsItem => ({ id: "", title: "", slug: "", excerpt: "", content: "", tag: "CLUB", date: new Date().toISOString().slice(0, 10), image: "", accent: "gold", published: true });
const blankPlayer = (): Player => ({ id: "", name: "", alias: "", number: 0, position: "Jugador", photo: "", goals: 0, assists: 0, appearances: 0, minutes: 0, starterAppearances: 0, substituteAppearances: 0, mvpCount: 0, bio: "Jugador del Aldapan Gora.", active: true });
type PrivateProfile = { birthday?:string; playerId: string; age: number | null; heightCm: number | null; weightKg: number | null; dominantFoot: string; naturalPosition: string; secondaryPositions: string; analysis: string; keysToUse: string; cautions: string; tacticalFit: string };
type ProfileComment = { id: string; authorName: string; body: string; createdAt: string };
const blankPrivateProfile = (playerId: string): PrivateProfile => ({ playerId, age: null, heightCm: null, weightKg: null, dominantFoot: "", naturalPosition: "", secondaryPositions: "", analysis: "", keysToUse: "", cautions: "", tacticalFit: "" });

export default function AdminPage() {
  const router = useRouter();
  const { session } = useAuth();
  const { players, updatePlayer, createPlayer, deletePlayer } = useTeam();
  const { news, refresh, saveNews, createNews, deleteNews } = useNews();
  const [playerTab,setPlayerTab]=useState("Datos");
  const [legends,setLegends]=useState(false);
  const [query,setQuery]=useState("");
  const normalize=(text:string)=>text.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
  const filtered=players.filter(p=>normalize([p.name,p.alias,p.number].join(" ")).includes(normalize(query.trim())));
  const [section, setSection] = useState<"players" | "news" | "matches" | "users">("players");
  const [selected, setSelected] = useState<Player | null>(null);
  const [previewNews,setPreviewNews]=useState(false);
  const [selectedNews, setSelectedNews] = useState<NewsItem | null>(null);
  const [saved, setSaved] = useState(false);
  const [photoStatus, setPhotoStatus] = useState("");
  const [newsImageStatus, setNewsImageStatus] = useState("");
  const [privateProfile, setPrivateProfile] = useState<PrivateProfile | null>(null);
  const [profileComments, setProfileComments] = useState<ProfileComment[]>([]);
  const [profileStatus, setProfileStatus] = useState("");
  const [commentDraft, setCommentDraft] = useState("");
  const editPanelRef = useRef<HTMLElement | null>(null);

  const isAdmin = session?.role === "ADMIN";
  const staff=isAdmin;

  useEffect(() => {
    if (session && !isAdmin) router.replace("/");
    if (staff) {
      if(new URLSearchParams(window.location.search).has("usuarios"))setSection("users");
      void refresh(true);
    }
  }, [router, session,isAdmin]);

  useEffect(() => {
    if (!selected?.id || !staff) {
      setPrivateProfile(null);
      setProfileComments([]);
      return;
    }
    let active=true;
    setProfileComments([]);setCommentDraft("");
    setPrivateProfile(null);
    setProfileStatus("Cargando ficha interna…");
    void fetch(`/api/admin/player-profiles/${selected.id}`, { cache: "no-store" }).then(async (response) => {
      if (!response.ok) throw new Error();
      const data = await response.json();
      if (!active) return;
      setPrivateProfile(data.profile || blankPrivateProfile(selected.id));
      setProfileComments(data.comments || []);
      setProfileStatus("");
    }).catch(() => active && setProfileStatus("No se ha podido cargar la ficha interna."));
    return ()=>{active=false;};
  }, [selected?.id, staff]);

  if (!isAdmin || !session) return <main className="shell"><a className="text-link" href="/iniciar-sesion?usuarios">Iniciar sesión · Junta</a></main>;

  const save = async () => {
    if (staff && selected) {
      if (!selected.name.trim()) {
        setPhotoStatus("El nombre del jugador es obligatorio.");
        return;
      }
      if (privateProfile && birthdayKey(privateProfile.birthday ?? "")===null) {
        setPlayerTab("Perfil deportivo");setProfileStatus("Revisa el cumpleaños. Usa día y mes, por ejemplo 08/04.");
        return;
      }
      if (selected.id) await updatePlayer(selected);
      else {
        const created = await createPlayer(selected);
        if (created) { setSelected(created); setSaved(true); return; }
      }
      if (selected.id && privateProfile?.playerId===selected.id) {
        const response = await fetch(`/api/admin/player-profiles/${selected.id}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(privateProfile) });
        if (!response.ok) { setProfileStatus("No se ha podido guardar la ficha interna."); return; }
        setProfileStatus("Ficha interna guardada.");
      }
      setSaved(true);
    }
  };

  const revealEditPanel = () => {
    setPlayerTab("Datos");
    window.setTimeout(() => editPanelRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 0);
  };

  const updateSelected = (field: keyof Player, value: string | number | boolean) => setSelected((current) => current ? { ...current, [field]: value } : current);
  const updatePrivateProfile = (field: keyof PrivateProfile, value: string | number | null) => setPrivateProfile((current) => current ? { ...current, [field]: value } : current);
  const updateSelectedNews = (field: keyof NewsItem, value: string | boolean) => setSelectedNews((current) => current ? { ...current, [field]: value } : current);
  const uploadPlayerPhoto = async (file: File) => {
    if (!selected) return;
    if (!selected.id) {
      setPhotoStatus("Guarda el jugador antes de subir foto.");
      return;
    }
    setPhotoStatus("Subiendo foto...");
    const formData = new FormData();
    formData.append("photo", file);
    const response = await fetch(`/api/players/${selected.id}/photo`, { method: "POST", body: formData });
    if (!response.ok) {
      setPhotoStatus("No se ha podido subir la foto.");
      return;
    }
    const result = await response.json();
    const nextPlayer = { ...selected, photo: result.photo };
    setSelected(nextPlayer);
    updatePlayer(nextPlayer);
    setPhotoStatus("Foto subida.");
  };
  const uploadNewsImage = async (file: File) => {
    if (!selectedNews) return;
    setNewsImageStatus("Subiendo imagen...");
    const formData = new FormData();
    formData.append("image", file);
    const response = await fetch("/api/news/image", { method: "POST", body: formData });
    if (!response.ok) {
      setNewsImageStatus("No se ha podido subir la imagen.");
      return;
    }
    const result = await response.json();
    setSelectedNews({ ...selectedNews, image: result.image });
    setNewsImageStatus("Imagen subida.");
  };
  const addProfileComment = async () => {
    if (!selected?.id || !commentDraft.trim()) return;
    const response = await fetch(`/api/admin/player-profiles/${selected.id}/comments`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ body: commentDraft }) });
    if (!response.ok) { setProfileStatus("No se ha podido guardar el comentario."); return; }
    const data = await fetch(`/api/admin/player-profiles/${selected.id}`, { cache: "no-store" }).then((result) => result.json());
    setProfileComments(data.comments || []);
    setCommentDraft("");
  };
  const saveNewsItem = async () => {
    if (!selectedNews) return;
    if (selectedNews.id) await saveNews(selectedNews);
    else await createNews(selectedNews);
    setSelectedNews(null);
  };

  return <main className="content-page shell management">
    {!(selectedNews && section==="news") && <>
    <ReturnLink optional fallback="/personal" caption="Mi perfil"/>
    <header className="management-title">
      <span className="section-label">GESTIÓN DEL CLUB</span>
      <h1>Administración<span>.</span></h1>
      <p>Gestiona la información y los miembros del club.</p>
    </header>
    <div className="admin-tabs">
      {([["news","Noticias"],["players","Jugadores"],["matches","Equipos"],["users","Usuarios"]] as const).filter(([key])=>staff || key==="news").map(([key,title])=>
        <button key={key} className={section===key?"active":""} aria-pressed={section===key} onClick={()=>setSection(key)}>{title}{key==="users" && <PendingBadge/>}</button>)}
    </div>
    </>}
    {section === "users" && staff ? <UsersAdminEditor readOnly={!isAdmin}/> : section === "matches" && staff ? <TeamsAdminEditor readOnly={!isAdmin} players={players} /> : section === "players" && staff ? <>
      <nav className="club-switch squad-switch" aria-label="Jugadores">
        <button aria-pressed={!legends} onClick={()=>setLegends(false)}>Plantilla actual</button>
        <button aria-pressed={legends} onClick={()=>setLegends(true)}>Leyendas del club</button>
      </nav>
      {legends ? <LegendEditor board={!isAdmin}/> : <div className="admin-layout roster-layout">
      <div className="roster-browser">
        <div className="roster-tools">
          <label><Search size={18}/><input aria-label="Buscar jugador" type="search" placeholder="Buscar jugador…" value={query} onChange={e=>setQuery(e.target.value)}/></label>
        {isAdmin && <button className="save-button" onClick={() => { setSelected(blankPlayer()); setSaved(false); setPhotoStatus(""); revealEditPanel(); }}>+ Nuevo jugador</button>}
        </div>
        <div className="admin-player-list">
        {!filtered.length && <p>Sin resultados.</p>}
        {filtered.map(player => <RosterRow key={player.id} name={player.name} photo={player.photo} selected={selected?.id===player.id}
          inactive={!player.active} detail={[player.active?"Activo":"Inactivo",player.number?"#"+player.number:"Sin dorsal",player.position].join(" · ")}
          onSelect={()=>{setSelected(player);setSaved(false);setPhotoStatus("");revealEditPanel();}}/>)}
      </div>
      </div>
      {selected ? <section className="admin-dossier news-workspace" ref={editPanelRef}><button className="text-link" onClick={()=>setSelected(null)}>← Jugadores</button><h1>{selected.id?"Editar jugador":"Nuevo jugador"}</h1><header className="player-edit-identity"><div className="photo-upload-preview">{selected.photo ? <img src={selected.photo} alt={selected.name} /> : <span>{selected.name.slice(0, 1)}</span>}</div>
            <div className="player-edit-name"><h2>{selected.name}</h2><small>{selected.position} · #{selected.number}</small></div><div className="player-photo-actions">
            <label className="file-upload-button">Cambiar foto<input type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml,.svg" onChange={(e) => { const file = e.target.files?.[0]; if (file) void uploadPlayerPhoto(file); e.currentTarget.value = ""; }} /></label>
            {selected.photo && <button className="reset-button" type="button" onClick={() => updateSelected("photo", "")}>Quitar foto</button>}
          </div>
            {photoStatus && <small role="status">{photoStatus}</small>}
          </header><nav className="club-switch">{["Datos","Perfil deportivo","Comentarios"].map(t=><button key={t} aria-pressed={t===playerTab} onClick={()=>setPlayerTab(t)}>{t}</button>)}</nav>{playerTab==="Datos" && <><section className="edit-card"><h2>Datos del jugador</h2><div className="edit-grid"><label>Nombre<input value={selected.name} onChange={(e) => updateSelected("name", e.target.value)} /></label>
          <label>Alias<input value={selected.alias} onChange={(e) => updateSelected("alias", e.target.value)} /></label>
          <label>Dorsal<input type="number" value={selected.number} onChange={(e) => updateSelected("number", Number(e.target.value))} /></label>
          <label>Posición<input value={selected.position} onChange={(e) => updateSelected("position", e.target.value)} /></label>
          <label className="checkbox-field"><input type="checkbox" checked={selected.active} onChange={(e) => updateSelected("active", e.target.checked)} /> Jugador activo en plantilla</label>
          </div></section><section className="edit-card"><h2>Estadísticas</h2><div className="edit-grid"><label>Goles<input type="number" value={selected.goals} onChange={(e) => updateSelected("goals", Number(e.target.value))} /></label>
          <label>Asistencias<input type="number" value={selected.assists} onChange={(e) => updateSelected("assists", Number(e.target.value))} /></label>
          <label>Partidos<input type="number" value={selected.appearances} onChange={(e) => updateSelected("appearances", Number(e.target.value))} /></label>
          <label>Minutos<input type="number" value={selected.minutes} onChange={(e) => updateSelected("minutes", Number(e.target.value))} /></label>
          <label>Titularidades<input type="number" value={selected.starterAppearances} onChange={(e) => updateSelected("starterAppearances", Number(e.target.value))} /></label>
          <label>Suplencias<input type="number" value={selected.substituteAppearances} onChange={(e) => updateSelected("substituteAppearances", Number(e.target.value))} /></label>
          <label>MVP conseguidos<input type="number" value={selected.mvpCount} onChange={(e) => updateSelected("mvpCount", Number(e.target.value))} /></label>
          <ProfilePicker label="Estado del jugador" value={selected.availability ?? "Disponible"} options={playerStates.map(value=>({value,label:value}))} onChange={value=>updateSelected("availability",value)}/>
          </div></section><section className="edit-card"><label className="full-field">Descripción<textarea value={selected.bio} onChange={(e) => updateSelected("bio", e.target.value)} /></label></section></>}{playerTab==="Perfil deportivo" && <section className="private-profile-editor">
          <div className="private-profile-heading"><div><span className="section-label">FICHA INTERNA · SOLO JUNTA</span><h3>Perfil deportivo</h3><p>Estos datos no se muestran en la web pública.</p></div><span>Privado</span></div>
          {privateProfile ? <div className="edit-grid private-profile-grid">
            <label>Edad<input type="number" value={privateProfile.age ?? ""} onChange={(e) => updatePrivateProfile("age", e.target.value ? Number(e.target.value) : null)} /></label>
            <label>Cumpleaños (DD/MM)<input placeholder="08/04" maxLength={5} value={privateProfile.birthday ?? ""} onChange={e=>updatePrivateProfile("birthday",e.target.value)} /></label>
            <label>Altura (cm)<input type="number" value={privateProfile.heightCm ?? ""} onChange={(e) => updatePrivateProfile("heightCm", e.target.value ? Number(e.target.value) : null)} /></label>
            <label>Peso (kg)<input type="number" value={privateProfile.weightKg ?? ""} onChange={(e) => updatePrivateProfile("weightKg", e.target.value ? Number(e.target.value) : null)} /></label>
            <label>Pie dominante<input value={privateProfile.dominantFoot} onChange={(e) => updatePrivateProfile("dominantFoot", e.target.value)} /></label>
            <label>Posición natural<input value={privateProfile.naturalPosition} onChange={(e) => updatePrivateProfile("naturalPosition", e.target.value)} /></label>
            <label>Posiciones secundarias<input value={privateProfile.secondaryPositions} onChange={(e) => updatePrivateProfile("secondaryPositions", e.target.value)} /></label>
            <details className="full-field"><summary>Análisis</summary>{isAdmin?<RichTextEditor label="Análisis" value={privateProfile.analysis} onChange={value=>updatePrivateProfile("analysis",value)}/>:<RichTextDisplay value={privateProfile.analysis}/>}</details>
            <details className="full-field"><summary>Claves de aprovechamiento</summary>{isAdmin?<RichTextEditor label="Claves de aprovechamiento" value={privateProfile.keysToUse} onChange={value=>updatePrivateProfile("keysToUse",value)}/>:<RichTextDisplay value={privateProfile.keysToUse}/>}</details>
            <details className="full-field"><summary>Precauciones</summary>{isAdmin?<RichTextEditor label="Precauciones" value={privateProfile.cautions} onChange={value=>updatePrivateProfile("cautions",value)}/>:<RichTextDisplay value={privateProfile.cautions}/>}</details>
            <details className="full-field"><summary>Encaje táctico</summary>{isAdmin?<RichTextEditor label="Encaje táctico" value={privateProfile.tacticalFit} onChange={value=>updatePrivateProfile("tacticalFit",value)}/>:<RichTextDisplay value={privateProfile.tacticalFit}/>}</details>
          </div> : <p className="muted">{profileStatus || "Selecciona un jugador guardado para cargar su ficha interna."}</p>}
          {profileStatus && privateProfile && <p className="private-profile-status">{profileStatus}</p>}
          </section>}{playerTab==="Comentarios" && <section className="edit-card"><div className="private-comments"><h4>Comentarios de la junta</h4>{profileComments.length ? <div className="private-comment-list">{profileComments.map((comment) => <article key={comment.id}><strong>{comment.authorName}</strong><time>{new Date(comment.createdAt.replace(" ", "T") + "Z").toLocaleDateString("es-ES")}</time><p>{comment.body}</p></article>)}</div> : <p className="muted">Todavía no hay comentarios para esta ficha.</p>}<label>Añadir comentario<textarea value={commentDraft} onChange={(e) => setCommentDraft(e.target.value)} placeholder="Tu observación para la junta…" /></label><button className="text-action" type="button" onClick={() => void addProfileComment()}>Guardar comentario</button></div>
        </section>}<button className="save-button" onClick={save}>{selected.id ? "Guardar cambios" : "Crear jugador"}</button>
        {isAdmin && selected.id && <button className="delete-button" onClick={async () => { if (!confirm(`¿Eliminar a ${selected.name}? Se quitará también de partidos y alineaciones guardadas.`)) return; await deletePlayer(selected.id); setSelected(null); }}>Eliminar jugador</button>}
        {saved && <span className="saved-notice">Cambios guardados.</span>}
      </section> : <section className="edit-empty"><span>←</span><p>Selecciona un jugador para editar su ficha.</p></section>}
    </div>}</> : <div className="feed-news-editor">
      {!selectedNews && <NewsFeed news={news} edit={item=>{setSelectedNews(item || blankNews());setNewsImageStatus("");setPreviewNews(false);window.scrollTo(0,0)}}/>}
      {selectedNews ? <section className="news-workspace" ref={editPanelRef}>
        <button className="text-link" onClick={()=>setSelectedNews(null)}>← Administración</button>
        <h1>{selectedNews.id?"Editar noticia":"Nueva noticia"}</h1>
        <section className="edit-card"><h2><Info/>Información</h2><div className="edit-grid">
          <label className="full-field">Título<input value={selectedNews.title} onChange={(e) => updateSelectedNews("title", e.target.value)} /></label>
          <label>Etiqueta<select value={selectedNews.tag} onChange={e=>updateSelectedNews("tag",e.target.value)}>{Array.from(new Set([selectedNews.tag,"CLUB","JUGADORES","PARTIDOS"])).filter(Boolean).map(tag=><option key={tag} value={tag}>{tag.slice(0,1).toUpperCase()+tag.slice(1).toLowerCase()}</option>)}</select></label>
          <label>Fecha<input type="date" value={selectedNews.date} onChange={(e) => updateSelectedNews("date", e.target.value)} /></label>
          <label className="full-field">Estilo<select value={selectedNews.accent} onChange={(e) => updateSelectedNews("accent", e.target.value)}><option value="gold">Dorado</option><option value="dark">Oscuro</option><option value="cream">Crema</option></select></label>
        </div></section><section className="edit-card"><h2><Pencil/>Redacción</h2>
          <label className="full-field">Resumen<textarea value={selectedNews.excerpt} onChange={(e) => updateSelectedNews("excerpt", e.target.value)} /></label>
          <NewsCopyEditor value={selectedNews.content} onChange={v=>updateSelectedNews("content",v)}/></section>
          <section className="edit-card"><h2><Newspaper/>Publicación</h2>
          <div className="photo-upload-field news-image-upload full-field">
            <span>Imagen de la noticia</span>
            <div className="news-upload-preview">{selectedNews.image ? <img src={selectedNews.image} alt={selectedNews.title || "Imagen de noticia"} /> : <span>IMG</span>}</div>
            <label className="file-upload-button">{selectedNews.image?"Cambiar imagen":"Subir imagen"}<input type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml,.svg" onChange={(e) => { const file = e.target.files?.[0]; if (file) void uploadNewsImage(file); e.currentTarget.value = ""; }} /></label>
            {selectedNews.image && <button className="reset-button" type="button" onClick={() => updateSelectedNews("image", "")}>Quitar imagen</button>}
            {newsImageStatus && <small>{newsImageStatus}</small>}
          </div>
          <label className="checkbox-field"><input type="checkbox" checked={selectedNews.published} onChange={(e) => updateSelectedNews("published", e.target.checked)} /> Publicar noticia</label>
        </section>
        {previewNews && <article className="edit-card news-preview"><h2>{selectedNews.title}</h2><p>{selectedNews.excerpt}</p>{selectedNews.image && <img alt="" src={selectedNews.image}/>}<NewsCopy value={selectedNews.content}/></article>}
        <div className="news-actions"><button className="reset-button" aria-expanded={previewNews} onClick={()=>setPreviewNews(!previewNews)}><Eye size={16}/> Vista previa</button><button className="save-button" onClick={saveNewsItem}>{selectedNews.id ? "Guardar noticia" : "Crear noticia"}</button></div>
        {isAdmin && selectedNews.id && <button className="delete-button" onClick={async () => { await deleteNews(selectedNews.id); setSelectedNews(null); }}>Eliminar noticia</button>}
      </section> : <Link className="text-link" href="/noticias">Ver noticias →</Link>}
    </div>}
  </main>;
}
