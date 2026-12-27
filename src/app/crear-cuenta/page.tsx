"use client";
import {ReturnLink} from "@/components/return-link";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { subscribeDevice } from "@/components/alerts";
import { useTeam } from "@/components/team-context";

export default function SignupPage() {
  const [legends,setLegends]=useState<{id:string;name:string}[]>([]);
  const {players}=useTeam();
  const [form, setForm] = useState({ email: "", password: "", playerId:"" });
  const [busy,setBusy]=useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [canNotify,setCanNotify]=useState(false);
  const [notify,setNotify]=useState(false);
  useEffect(()=>{
    fetch("/api/legends").then(r=>r.ok?r.json():[]).then(setLegends).catch(()=>{});
    const invited=new URLSearchParams(location.search).get("jugador");
    if(invited)setForm(f=>({...f,playerId:invited}));
    setCanNotify("serviceWorker" in navigator && "PushManager" in window && "Notification" in window && Notification.permission!=="denied");
  },[]);

  const update = (field: keyof typeof form, value: string) => setForm((current) => ({ ...current, [field]: value }));
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    setMessage("");
    setBusy(true);
    try {
    let subscription;
    if(notify){
      try{
        if(await Notification.requestPermission()==="granted")subscription=await subscribeDevice();
      }catch{ /* El aviso es opcional. */ }
    }
    const response = await fetch("/api/auth/signup", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({...form,subscription}) });
    const data = await response.json();
    if (!response.ok) {
      setError(data.error || "No se ha podido crear la solicitud.");
      return;
    }
    setMessage("Solicitud enviada. "+(data.alert?"Te avisaremos aquí cuando se apruebe tu cuenta. ":notify?"No se pudo activar el aviso. ":"")+"Cuando la junta apruebe tu cuenta, podrás iniciar sesión.");
    setForm({ email: "", password: "",playerId:"" });
    }catch{setError("No se pudo enviar. Comprueba tu conexión.");}finally{setBusy(false);}
  };

  return <main className="auth-page">
    <div className="auth-card signup-card">
      <span className="section-label">ALDAPAN GORA</span>
      {message?<><h1>¡Enviada<span>!</span></h1><p role="status">{message}</p><ReturnLink fallback="/instalar" caption="Volver a la guía"/></>:<>
      <h1>Crear cuenta<span>.</span></h1>
      <p>Elige tu ficha. La junta revisará tu solicitud antes de que puedas entrar.</p>
      <form onSubmit={submit}>
        <label>Jugador<select required value={form.playerId} onChange={event=>update("playerId",event.target.value)}>
          <option value="">Selecciona tu nombre</option><option value="@fan">Soy aficionado</option>
          {players.filter(p=>p.active).sort((a,b)=>a.name.localeCompare(b.name,"es")).map(p=><option key={p.id} value={p.id}>{p.name}{p.number?" · #"+p.number:""}</option>)}
          <optgroup label="Leyendas del club">{legends.map(p=><option key={p.id} value={"legend:"+p.id}>{p.name}</option>)}</optgroup>
        </select></label>
        <label>Correo electrónico<input required autoComplete="username" type="email" value={form.email} onChange={(event) => update("email", event.target.value)} placeholder="tu@email.com" /></label>
        <label>Contraseña<input required minLength={8} maxLength={128} autoComplete="new-password" type="password" value={form.password} onChange={(event) => update("password", event.target.value)} placeholder="Mínimo 8 caracteres" /></label>
        {canNotify?<label className="approval-option"><input type="checkbox" checked={notify} onChange={e=>setNotify(e.target.checked)}/>Avísame cuando aprueben mi cuenta</label>:
          <small>Para recibir el aviso de aprobación, abre la app instalada y permite las notificaciones. Puedes registrarte sin avisos.</small>}
        {error && <small className="form-error">{error}</small>}
        <button disabled={busy} className="primary-button" type="submit">{busy?"Enviando…":"Solicitar acceso →"}</button>
      </form></>}
      <small className="auth-note">¿Ya tienes cuenta? <Link href="/iniciar-sesion?instalar">Inicia sesión</Link></small>
    </div>
  </main>;
}

