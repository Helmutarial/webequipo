import {Suspense} from "react";
import {NavigationMemory} from "@/components/return-link";
import type { Metadata, Viewport } from "next";
import "./globals.css";
import "./club.css";
import "./matchday.css";
import './mobile-club.css';
import './fixture.css';
import './competition.css';
import { ClubNav } from "@/components/club-nav";
import SiteNav from "@/components/site-nav";
import { Welcome } from "@/components/welcome";
import { AuthProvider } from "@/components/auth-context";
import { TeamProvider } from "@/components/team-context";
import { NewsProvider } from "@/components/news-context";
import { MatchesProvider } from "@/components/matches-context";
import { UsersProvider } from "@/components/users-context";

export const viewport: Viewport = { themeColor: "#0b0c0f", viewportFit: "cover" };

export const metadata: Metadata = {
  appleWebApp: { capable: true, title: "Aldapan", statusBarStyle: "black" },
  title: "Aldapan Gora | Equipo de fútbol",
  description: "La casa digital del Aldapan Gora.",
  icons: {
    icon: "/aldapan-256.png?v=2",
    apple: "/aldapan-180.png?v=2",
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es">
      <body><Suspense fallback={null}><NavigationMemory/></Suspense><AuthProvider><Welcome /><TeamProvider><NewsProvider><MatchesProvider><UsersProvider><SiteNav />{children}<ClubNav /></UsersProvider></MatchesProvider></NewsProvider></TeamProvider></AuthProvider></body>
    </html>
  );
}
