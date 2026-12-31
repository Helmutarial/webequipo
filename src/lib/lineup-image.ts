import { formationRowTop } from "./formation-spacing";

export async function lineupImage(sheet: HTMLElement, formation: string, personal: boolean) {
  const rows = Array.from(sheet.querySelectorAll(".builder-line"), row =>
    Array.from(row.querySelectorAll("button"), button => ({
      name: button.querySelector("strong")?.textContent || "",
      role: button.querySelector("small")?.textContent || "",
      substitute: button.querySelectorAll("small")[1]?.textContent || "",
      photo: button.querySelector("img")?.src,
    }))
  );
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1440;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas no disponible");
  const gold = "#d1b783";
  const label = (value: string, x: number, y: number, size: number, width: number, color = "#f7f7f5") => {
    ctx.fillStyle = color;
    ctx.font = "600 " + size + "px Arial, sans-serif";
    ctx.fillText(value, x, y, width);
  };
  ctx.fillStyle = "#15171c";
  ctx.fillRect(0, 0, 1080, 1440);
  label("Mi alineación", 40, 78, 50, 700);
  label("Aldapan Gora · " + rows.flat().filter(p => p.name).length + "/11 titulares", 40, 123, 30, 700, "#cbccd1");
  ctx.textAlign = "right";
  label(formation, 1040, 88, 42, 270, gold);
  ctx.textAlign = "center";
  ctx.translate(30, 160);
  const width = 1020, height = 1240;
  const stripes = personal ? ["#c7cacc", "#d1d3d5"] : ["#163627", "#193e2e"];
  for (let i = 0; i < 10; i++) {
    ctx.fillStyle = stripes[i % 2];
    ctx.fillRect(i * 102, 0, 102, height);
  }
  ctx.strokeStyle = personal ? "#717679" : "#96b59f";
  ctx.lineWidth = 3;
  ctx.strokeRect(0, 0, width, height);
  ctx.strokeRect(270, 0, 480, 150);
  ctx.strokeRect(270, height - 150, 480, 150);
  ctx.beginPath();
  ctx.moveTo(0, height / 2);
  ctx.lineTo(width, height / 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(width / 2, height / 2, 95, 0, 2 * Math.PI);
  ctx.stroke();
  await Promise.all(rows.flatMap((row, i) => row.map(async (spot, j) => {
    let image: HTMLImageElement | undefined;
    if (spot.photo) {
      image = new Image();
      image.crossOrigin = "anonymous";
      image.src = spot.photo;
      await image.decode();
    }
    const x = width * (j + 0.5) / row.length;
    const y = 84 + (formationRowTop(i, rows.length) - 4) / 78 * (height - 235);
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, 55, 0, 2 * Math.PI);
    ctx.fillStyle = "#101114";
    ctx.fill();
    ctx.strokeStyle = gold;
    ctx.stroke();
    ctx.clip();
    if (image) {
      const side = Math.min(image.naturalWidth, image.naturalHeight);
      ctx.drawImage(image, (image.naturalWidth - side) / 2, (image.naturalHeight - side) * .2, side, side, x - 55, y - 55, 110, 110);
    } else label(spot.name.slice(0, 2) || "+", x, y + 10, 33, 75);
    ctx.restore();
    const max = width / (spot.role === "POR" ? 4 : row.length) - 12;
    if (spot.name) {
      ctx.fillStyle = "#101114";
      ctx.beginPath();
      ctx.roundRect(x - max * .46, y + 51, max * .92, 40, 14);
      ctx.fill();
      label(spot.name, x, y + 80, 29, max * .86);
    }
    label(spot.role, x, y + 119, 24, max, personal ? "#282a2d" : "#f7f7f5");
    if (spot.substitute) label(spot.substitute, x, y + 146, 20, max, personal ? "#353229" : gold);
  })));
  return new Promise<Blob>((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(Error("PNG no disponible")), "image/png"));
}
