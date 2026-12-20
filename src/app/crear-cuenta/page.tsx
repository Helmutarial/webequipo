"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { useTeam } from "@/components/team-context";

export default function SignupPage() {
  const {players}=useTeam();
  const [form, setForm] = useState({ email: "", password: "", playerId:"" });
  const [busy,setBusy]=useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const update = (field: keyof typeof form, value: string) => setForm((current) => ({ ...current, [field]: value }));
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    setMessage("");
    setBusy(true);
    try {
    const response = await fetch("/api/auth/signup", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
    const data = await response.json();
    if (!response.ok) {
      setError(data.error || "No se ha podido crear la solicitud.");
      return;
    }
    setMessage("Solicitud enviada. Cuando la junta confirme tu ficha, inicia sesión en la app y activa Convocatorias y MVP en Avisos.");
    setForm({ email: "", password: "",playerId:"" });
    }catch{setError("No se pudo enviar. Comprueba tu conexión.");}finally{setBusy(false);}
  };

  return <main className="auth-page">
    <div className="auth-card signup-card">
      <span className="section-label">ALDAPAN GORA</span>
      {message?<><h1>¡Enviada<span>!</span></h1><p role="status">{message}</p><Link className="primary-button" href="/instalar">Volver a la guía</Link></>:<>
      <h1>Crear cuenta<span>.</span></h1>
      <p>Elige tu ficha. La junta revisará tu solicitud antes de que puedas entrar.</p>
      <form onSubmit={submit}>
        <label>Jugador<select required value={form.playerId} onChange={event=>update("playerId",event.target.value)}>
          <option value="">Selecciona tu nombre</option>
          {players.filter(p=>p.active).sort((a,b)=>a.name.localeCompare(b.name,"es")).map(p=><option key={p.id} value={p.id}>{p.name}{p.number?" · #"+p.number:""}</option>)}
        </select></label>
        <label>Correo electrónico<input required autoComplete="username" type="email" value={form.email} onChange={(event) => update("email", event.target.value)} placeholder="tu@email.com" /></label>
        <label>Contraseña<input required minLength={8} maxLength={128} autoComplete="new-password" type="password" value={form.password} onChange={(event) => update("password", event.target.value)} placeholder="Mínimo 8 caracteres" /></label>
        {error && <small className="form-error">{error}</small>}
        <button disabled={busy} className="primary-button" type="submit">{busy?"Enviando…":"Solicitar acceso →"}</button>
      </form></>}
      <small className="auth-note">¿Ya tienes cuenta? <Link href="/iniciar-sesion?instalar">Inicia sesión</Link></small>
    </div>
  </main>;
}

