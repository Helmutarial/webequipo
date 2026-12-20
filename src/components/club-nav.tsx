"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { House, CalendarDays, ListOrdered, Trophy, Users, Download } from "lucide-react";

const routes = [
  ["/", "Inicio", House], ["/jornadas", "Jornadas", CalendarDays], ["/clasificacion", "Tabla", ListOrdered],
  ["/rankings", "Rankings", Trophy], ["/equipo", "Plantilla", Users],
] as const;

export function ClubNav() {
  const path = usePathname();
  return <nav className="club-dock" aria-label="Navegación rápida">
    {routes.map(([href, label, Icon]) => {
      const current = path === href || path.startsWith(href + "/") || href === "/jornadas" && path.startsWith("/partidos/");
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
  if (installed) return null;
  return install ? <button className="install-app" onClick={() => { void install.prompt(); setInstall(undefined); }}><Download size={16}/> Instalar Aldapan</button> :
    <details className="install-app"><summary>Añadir al inicio</summary><p>En iPhone, abre Compartir en Safari y elige «Añadir a pantalla de inicio». En Android, abre el menú del navegador y busca «Instalar aplicación» o «Añadir a pantalla de inicio».</p></details>;
}
