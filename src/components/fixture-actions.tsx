"use client";

import { CalendarPlus, Share } from "lucide-react";
import { useState } from "react";
import { MapLink } from "./club-posters";
import type { Match } from "@/lib/matches";

export function FixtureActions({ match }: { match: Match }) {
  const [feedback, setFeedback] = useState("");
  const home = match.isHome !== false;
  const title = home ? "Aldapan Gora – " + match.opponent : match.opponent + " – Aldapan Gora";
  const venue = match.venue || "Campo por confirmar";
  const date = new Date(match.date);
  const time = match.date.slice(11, 16);
  const invitation = [title, match.competition, date.toLocaleDateString("es-ES", {
    weekday: "long", day: "numeric", month: "long", year: "numeric",
  }) + (time ? " · " + time : ""), venue].join("\n");

  // Las horas del calendario de liga se registran en hora local de Madrid.
  const stamp = (d: Date) => d.toISOString().slice(0, 19).replace(/[-:]/g, "");
  const start = new Date(match.date.slice(0, 16) + ":00Z");
  const calendar = time && Number.isFinite(start.getTime()) ? new URLSearchParams({
    action: "TEMPLATE", text: title, location: match.venue, details: match.competition,
    ctz: "Europe/Madrid",
    dates: stamp(start) + "/" + stamp(new Date(start.getTime() + (match.duration || 90) * 60000)),
  }) : null;

  async function share() {
    const url = window.location.href.split("?")[0];
    if (navigator.share) {
      try {
        await navigator.share({ title, text: invitation, url });
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
      }
    }
    const message = invitation + "\n" + url;
    try {
      await navigator.clipboard.writeText(message);
      setFeedback("Partido y enlace copiados");
    } catch {
      setFeedback(message);
    }
  }

  return <section className="fixture-info" aria-label="Información del partido">
    <h2>Información del partido</h2>
    <span>{home ? "Local" : "Visitante"} · {venue.split("·").at(-1)?.trim()}</span>
    <div>
      <MapLink compact venue={match.venue}/>
      {calendar && <a href={"https://calendar.google.com/calendar/render?" + calendar} target="_blank" rel="noopener noreferrer"><CalendarPlus/>Calendario</a>}
      <button type="button" onClick={share}><Share/>Compartir</button>
    </div>
    {feedback && <p role="status">{feedback}</p>}
  </section>;
}
