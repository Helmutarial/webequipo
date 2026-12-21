"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { House, CalendarDays, UserRound, Trophy, Users, Download } from "lucide-react";

const routes = [
  ["/", "Inicio", House], ["/equipo", "Plantilla", Users], ["/jornadas", "Jornadas", CalendarDays],
  ["/rankings", "Rankings", Trophy], ["/personal", "Personal", UserRound],
] as const;

export function ClubNav() {
  const path = usePathname();
  return <nav className="club-dock" aria-label="Navegación rápida">
    {routes.map(([href, label, Icon]) => {
      const current = path === href || path.startsWith(href + "/") || href === "/jornadas" && (path.startsWith("/partidos/") || ["/clasificacion", "/amistosos"].includes(path)) ||
        href === "/personal" && ["/vestuario", "/instalar", "/iniciar-sesion", "/crear-cuenta"].includes(path);
      return <Link key={href} href={href} aria-current={current ? "page" : undefined}><Icon size={20} aria-hidden />{label}</Link>;
    })}
  </nav>;
}

type InstallPrompt = Event & { prompt: () => Promise<void> };

export function InstallApp() {
  const [install, setInstall] = useState<InstallPrompt>();
  const [installed, setInstalled] = useState(false);
  useEffect(() => {
    const ready = (event: Event) => { event.preventDefault(); setInstall(event as InstallPrompt); };
    const done = () => setInstalled(true);
    if (matchMedia("(display-mode: standalone)").matches) done();
    window.addEventListener("beforeinstallprompt", ready);
    window.addEventListener("appinstalled", done);
    return () => {
      window.removeEventListener("beforeinstallprompt", ready);
      window.removeEventListener("appinstalled", done);
    };
  }, []);
  if (installed) return <Link className="install-app" href="/instalar">Configurar avisos</Link>;
  return install ? <button className="install-app" onClick={() => { void install.prompt(); setInstall(undefined); }}><Download size={16}/> Instalar Aldapan</button> :
    <Link className="install-app" href="/instalar">Instalar la app</Link>;
}
