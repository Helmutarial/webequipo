import { useMemo } from "react";
import { renderRichText } from "@/lib/rich-text";

type Field = "strengths" | "analysis" | "keysToUse" | "cautions" | "tacticalFit";

export function footLabel(foot: string) {
  const value = foot.trim();
  if (/^izquierd[oa]$/i.test(value)) return "Zurdo";
  if (/^derech[oa]$/i.test(value)) return "Diestro";
  return value || "—";
}

// El informe solo se monta tras cargar la ficha privada en el navegador.
function plainText(value: string) {
  if (!/<\/?[a-z][^>]*>/i.test(value)) return value;
  const html = renderRichText(value).replace(/<\/?(?:br|div|p|li|ul|ol)>/gi, "\n");
  return new DOMParser().parseFromString(html, "text/html").body.textContent || "";
}

function analysisBlocks(lines: string[]) {
  if (!lines.length || lines.length === 3) return lines;
  const intro = lines.length > 1 ? lines[0] : "";
  const rest = lines.slice(intro ? 1 : 0).join(" ");
  const sentences = rest.split(/(?<=[.!?])\s+(?=[¿¡A-ZÁÉÍÓÚÜÑ])/u);
  const first = intro || sentences.shift() || "";
  if (sentences.length < 2) return [first, ...sentences];
  const body = sentences.join(" ");
  let split = sentences[0].length;
  let length = split;
  for (const sentence of sentences.slice(1, -1)) {
    length += 1 + sentence.length;
    if (Math.abs(length - body.length / 2) < Math.abs(split - body.length / 2)) split = length;
  }
  return [first, body.slice(0, split), body.slice(split + 1)];
}

export function reportBlocks(field: Field, text: string): {bold:string;body:string}[] {
  if (field === "strengths") {
    const groups = text.trim().split(/(?:\r?\n+|(?<=[.!?])\s+)(?=1[.)]\s+)/);
    return groups.map(group => reportBlocks("keysToUse",group)).flat();
  }
  const numbered = field === "keysToUse" || field === "cautions";
  if (numbered) text = text.replace(/(?<=[.!?])\s+\d{1,2}[.)]\s+(?=[A-ZÁÉÍÓÚÜÑ¿¡])/gu, "\n");
  if (field === "tacticalFit") text = text.replace(/\s+(?=Aspectos prioritarios a mejorar)/gi, "\n");
  const lines = text.split(/[\r\n]+/).map(line => line.replace(/\s+/g," ").trim()).filter(Boolean);
  return (field === "analysis" ? analysisBlocks(lines) : lines).map((line, index) => {
    const clean = numbered ? line.replace(/^(?:\d+[.)]|[•*-])\s*/, "") : line;
    const content = clean.replace(/\u00ad/g, "").replace(/, /g, ",\u00a0");
    const lead = numbered ? content.match(/^.*?\.(?=\s|$)/)?.[0] ?? content
      : field === "tacticalFit" ? content.match(/^(?:Rol óptimo|Aspectos prioritarios a mejorar)\b/i)?.[0] ?? "" : "";
    return { bold: (numbered ? (index + 1) + ".\u00a0" : "") + lead, body: content.slice(lead.length) };
  });
}

export function PlayerReportText({field,value}:{field: Field;value: string}) {
  const blocks = useMemo(() => reportBlocks(field, plainText(value)), [field,value]);
  return <div className="report-prose">{blocks.map(({bold,body},i) =>
    <p key={i} className={field==="strengths" && i>0 && bold.startsWith("1.") ? "sequence-start" : undefined}>{bold && <strong>{bold}</strong>}{body}</p>
  )}</div>;
}
