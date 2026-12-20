import type { Match } from "./matches";
import { getTeamCrest } from "./team-crests";

async function load(src?: string | null) {
  if (!src) return;
  const image = new Image();
  image.crossOrigin = "anonymous";
  image.src = src;
  try { await image.decode(); return image; } catch { return undefined; }
}

export async function resultImage(match: Match, formation: string[][], name: (id: string) => string, portrait?: string) {
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1350;
  const ctx = canvas.getContext("2d")!;
  const teams = ["Aldapan Gora", match.opponent];
  if (match.isHome === false) teams.reverse();
  const [left, right, photo] = await Promise.all([load(getTeamCrest(teams[0])), load(getTeamCrest(teams[1])), load(portrait), document.fonts.ready]);
  const gold = "#d1b783";
  const white = "#f7f7f5";
  function text(value: string, x: number, y: number, size: number, width: number, color = white) {
    ctx.fillStyle = color;
    ctx.textAlign = "center";
    ctx.font = '700 ' + size + 'px "Space Grotesk", Arial, sans-serif';
    ctx.fillText(value, x, y, width);
  }
  const bg = ctx.createLinearGradient(0, 0, 1080, 1350);
  bg.addColorStop(0, "#272826");
  bg.addColorStop(0.45, "#101216");
  bg.addColorStop(1, "#08090b");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1080, 1350);
  ctx.fillStyle = gold;
  ctx.fillRect(0, 0, 1080, 14);
  ctx.fillRect(64, 506, 952, 2);
  const date = new Date(match.date).toLocaleDateString("es-ES", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Madrid" });
  text(match.competition.toUpperCase() + "   /   " + date.toUpperCase(), 540, 95, 29, 940, gold);
  [left, right].forEach((crest, i) => {
    const x = i ? 870 : 210;
    if (crest) {
      const ratio = 188 / Math.max(crest.width, crest.height);
      ctx.drawImage(crest, x - crest.width * ratio / 2, 260 - crest.height * ratio / 2, crest.width * ratio, crest.height * ratio);
    } else text(match.opponentShort, x, 280, 70, 260, gold);
    text(teams[i], x, 424, 36, 380);
  });
  text(match.homeScore + " – " + match.awayScore, 540, 310, 144, 390, gold);
  text("ALDAPAN GORA   /   GOLES", 540, 578, 26, 930, gold);
  const goals = match.events.filter(e => e.type === "goal" && e.player !== match.opponent).map(e => name(e.player));
  const scorers = [...new Set(goals)].map(player => {
    const count = goals.filter(p => p === player).length;
    return player + (count > 1 ? " ×" + count : "");
  });
  text(scorers.join("  ·  ") || ((match.isHome === false ? match.awayScore : match.homeScore) ? "Por confirmar" : "Sin goles"), 540, 651, 44, 950);
  const mvp = match.events.find(e => e.type === "mvp");
  if (mvp) {
    ctx.fillStyle = "#1e2025";
    ctx.fillRect(64, 716, 952, 198);
    if (photo) ctx.drawImage(photo, 724, 716, 198 * photo.width / photo.height, 198);
    text("JUGADOR DEL PARTIDO", photo ? 390 : 540, 788, 25, 560, gold);
    text(name(mvp.player), photo ? 390 : 540, 862, 62, 580);
  }
  const rows = formation.filter(row => row.length).map(row => row.map(name).join("   ·   "));
  if (rows.length) {
    const top = mvp ? 990 : 820;
    text("TITULARES", 540, top, 26, 920, gold);
    const step = (1280 - top) / rows.length;
    rows.forEach((row, i) => text(row, 540, top + step * (i + 1), Math.min(37, step * .76), 950));
  }
  return new Promise<File>((resolve, reject) => canvas.toBlob(blob => {
    if (blob) resolve(new File([blob], "aldapan-" + match.id + ".png", { type: "image/png" }));
    else reject(new Error("PNG"));
  }, "image/png"));
}
