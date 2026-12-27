"use client";

import { useEffect, useState } from "react";
import type { OfficialCompetition } from "@/lib/madrid-competition";

export function useOfficialCompetition(season: string) {
  const [result, setResult] = useState<{ season: string; data: OfficialCompetition | null }>();
  useEffect(() => {
    let active = true;
    fetch(`/api/official-competition?season=${encodeURIComponent(season)}`, { cache: "no-store" })
      .then(async (response) => response.ok ? response.json() : null)
      .catch(() => null)
      .then(data => { if (active) setResult({ season, data }); });
    return () => { active = false; };
  }, [season]);
  return result?.season === season ? { data: result.data, loading: false } : { data: null, loading: true };
}

export const formatOfficialSync = (value: string | null) => value ? new Date(value).toLocaleString("es-ES", { dateStyle: "medium", timeStyle: "short" }) : "Pendiente de primera sincronización";
