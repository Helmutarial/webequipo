"use client";

import { Clock, ChevronDown, Share } from "lucide-react";
import { useState } from "react";
import type { Match } from "@/lib/matches";
import { resultImage } from "@/lib/result-image";

const labels = { goal: "Gol", substitution: "Cambio", yellow: "Amarilla", red: "Expulsión" };

export function ShareResult({ match, formation, playerName, portrait }: {
  match: Match;
  formation: string[][];
  playerName: (id: string) => string;
  portrait?: string;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  async function share() {
    setBusy(true);
    setError(false);
    try {
      const file = await resultImage(match, formation, playerName, portrait);
      if (navigator.canShare?.({ files: [file] })) {
        try {
          await navigator.share({ files: [file], title: "Aldapan Gora · " + match.competition });
          return;
        } catch (reason) {
          if (reason instanceof DOMException && reason.name === "AbortError") return;
        }
      }
      const link = document.createElement("a");
      link.href = URL.createObjectURL(file);
      link.download = file.name;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 30000);
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }

  return <div className="share-result">
    {match.homeScore !== null && match.awayScore !== null &&
      <button type="button" disabled={busy} onClick={share}><Share size={17}/>{busy ? "Creando imagen…" : "Compartir"}</button>}
    {error && <span role="alert">No se pudo crear la imagen. Vuelve a intentarlo.</span>}
  </div>;
}

export function Timeline({match,playerName}:{match:Match; playerName:(id:string)=>string}) {
  const events = match.events.filter(event => event.type !== "mvp")
    .sort((a, b) => (a.minute || Infinity) - (b.minute || Infinity));

  return <div className="match-extras">
    {events.length > 0 && <details>
      <summary><Clock/>Cronología <small>{events.length} {events.length===1?"evento":"eventos"}</small><ChevronDown/></summary>
      <ol>{events.map((event, index) => event.type !== "mvp" && <li key={index} data-kind={event.type==="goal" && event.player===match.opponent ? "against" : event.type}>
        <span>{event.minute ? event.minute + "′" : "Sin min."}</span>
        <div><b>{event.type==="goal" && event.player===match.opponent ? "Gol rival" : labels[event.type]}</b> · {playerName(event.player)}
          {event.relatedPlayer && <small>{event.type === "substitution" ? "Sale " : "Asiste "}{playerName(event.relatedPlayer)}</small>}
          {event.detail && event.type !== "goal" && <small>{event.detail}</small>}
        </div>
      </li>)}</ol>
    </details>}
  </div>;
}
