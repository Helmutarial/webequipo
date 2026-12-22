import type { Metadata } from "next";
import "./globals.css";
import "./club.css";
import "./matchday.css";
import "./mobile-club.css";
import { ClubNav } from "@/components/club-nav";
import SiteNav from "@/components/site-nav";
import { Welcome } from "@/components/welcome";
import { AuthProvider } from "@/components/auth-context";
import { TeamProvider } from "@/components/team-context";
import { NewsProvider } from "@/components/news-context";
import { MatchesProvider } from "@/components/matches-context";
import { UsersProvider } from "@/components/users-context";

export const metadata: Metadata = {
  title: "Aldapan Gora | Equipo de fútbol",
  description: "La casa digital del Aldapan Gora.",
  icons: {
    icon: "/aldapan-256.png",
    apple: "/aldapan-180.png",
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es">
      <body><AuthProvider><Welcome /><TeamProvider><NewsProvider><MatchesProvider><UsersProvider><SiteNav />{children}<ClubNav /></UsersProvider></MatchesProvider></NewsProvider></TeamProvider></AuthProvider></body>
    </html>
  );
}
