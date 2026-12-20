"use client";

import { useState } from "react";
import type { Match } from "@/lib/matches";
import { resultImage } from "@/lib/result-image";

const labels = { goal: "Gol", substitution: "Cambio", yellow: "Amarilla", red: "Expulsión" };

export function MatchExtras({ match, formation, playerName, portrait }: {
  match: Match;
  formation: string[][];
  playerName: (id: string) => string;
  portrait?: string;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const events = match.events.filter(event => event.type !== "mvp")
    .sort((a, b) => (a.minute || Infinity) - (b.minute || Infinity));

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

  return <div className="match-extras">
    {events.length > 0 && <details>
      <summary>Cronología · {events.length}</summary>
      <ol>{events.map((event, index) => event.type !== "mvp" && <li key={index} data-kind={event.type}>
        <span>{event.minute ? event.minute + "′" : "Sin min."}</span>
        <div><b>{labels[event.type]}</b> · {playerName(event.player)}
          {event.relatedPlayer && <small>{event.type === "substitution" ? "Sale " : "Asiste "}{playerName(event.relatedPlayer)}</small>}
          {event.detail && event.type !== "goal" && <small>{event.detail}</small>}
        </div>
      </li>)}</ol>
    </details>}
    {match.homeScore !== null && match.awayScore !== null &&
      <button type="button" disabled={busy} onClick={share}>{busy ? "Creando imagen…" : "Compartir resultado"}</button>}
    {error && <span role="alert">No se pudo crear la imagen. Vuelve a intentarlo.</span>}
  </div>;
}
