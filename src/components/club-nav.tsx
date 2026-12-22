"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { House, Shield, Trophy, Users, Download } from "lucide-react";

function Pitch({ size }: { size: number }) {
  return <svg width={size + 5} height={size} viewBox="0 0 26 20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" aria-hidden>
    <rect x="1.5" y="1.5" width="23" height="17" rx="2.5" />
    <path d="M13 1.5v17M1.5 6.5h4v7h-4M24.5 6.5h-4v7h4" />
    <circle cx="13" cy="10" r="3.3" />
  </svg>;
}

const routes = [
  ["/", "Inicio", House, []],
  ["/equipo", "Plantilla", Users, []],
  ["/jornadas", "Competición", Shield, ["/partidos", "/clasificacion", "/amistosos", "/calendario"]],
  ["/rankings", "Rankings", Trophy, []],
  ["/modelo", "Pizarra", Pitch, ["/alineaciones"]],
] as const;

export function ClubNav() {
  const path = usePathname();
  return <nav className="club-dock" aria-label="Navegación rápida">
    {routes.map(([href, label, Icon, sections]) => {
      const current = [href, ...sections].some(route => path === route || path.startsWith(route + "/"));
      return <Link key={href} href={href} prefetch={href === "/modelo" ? false : undefined} aria-current={current ? "page" : undefined}>
        <Icon size={20} aria-hidden />{label}
      </Link>;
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
    if (matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone) done();
    window.addEventListener("beforeinstallprompt", ready);
    window.addEventListener("appinstalled", done);
    return () => {
      window.removeEventListener("beforeinstallprompt", ready);
      window.removeEventListener("appinstalled", done);
    };
  }, []);
  if (installed) return null;
  return install ? <button className="install-app" onClick={() => { void install.prompt(); setInstall(undefined); }}><Download size={16}/> Instalar Aldapan</button> :
    <Link className="install-app" href="/instalar">Instalar la app</Link>;
}
