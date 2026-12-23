"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/auth-context";

export default function LoginPage() {
  const router = useRouter();
  const { login, session } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  useEffect(()=>{
    if(!session)return;
    const query=new URLSearchParams(window.location.search);
    if(query.has("usuarios") && session.role==="ADMIN"){router.replace("/admin?usuarios");return;}
    if(query.get("next")==="/vestuario"){router.replace("/vestuario");return;}
    const attendance=query.get("convocatoria");
    if(attendance){router.replace("/partidos/"+encodeURIComponent(attendance)+"?vista=convocatoria");return;}
    const game=query.get("mvp");
    router.replace(game ? "/partidos/"+encodeURIComponent(game)+"?vista=mvp" : query.has("instalar")?"/instalar":"/equipo");
  },[session,router]);
  if(session)return null;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const result = await login(email, password);
    if (!result.ok) setError(result.message);
  };

  return <main className="auth-page">
    <div className="auth-card">
      <span className="section-label">ALDAPAN GORA</span>
      <h1>Iniciar sesión<span>.</span></h1>
      <p>Accede con tu cuenta del equipo.</p>
      <form onSubmit={submit}>
        <label>Correo electrónico<input type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} /></label>
        <label>Contraseña<input type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} /></label>
        {error && <small className="form-error">{error}</small>}
        <button className="primary-button" type="submit">Entrar ↗</button>
      </form>
      <small className="auth-note">¿Aún no tienes cuenta? <Link href="/crear-cuenta">Crear cuenta</Link></small>
    </div>
  </main>;
}
