export const positions = [["DC"],["EI","MP","ED"],["MCD","MC"],["LI","DFC","DFC","LD"],["POR"]];

export function matchMidfield(rows:string[][], resolve:(reference:string)=>string|null|undefined) {
  const pair = rows[2];
  if (pair?.length !== 2 || resolve(pair[0]) !== "molinpower" || resolve(pair[1]) !== "corisco") return rows;
  return rows.map((row,index)=>index===2 ? [pair[1], pair[0]] : row);
}

export const historicalFormations: Record<string,string[][]> = {
  "liga-2026-27-atletico-jabalis": [["juan-baroffi"], ["ortiz", "juanjo", "caspilla"], ["corisco", "molinpower"], ["dani", "mauro-m", "juanma", "dan"], ["javi"]],
  "liga-2026-27-estrella-coja": [["ortiz"], ["ivan", "juanjo", "krepox"], ["molinpower", "corisco"], ["dani", "mauro-m", "rey", "dan"], ["juan-baroffi"]],
  "liga-2026-27-boston-turradores": [["juan-baroffi"], ["moreno", "padri", "krepox"], ["juanma", "molinpower"], ["ivan", "mauro-m", "rey", "dan"], ["javi"]],
  "liga-2026-27-aula": [["juanjo"], ["moreno", "juan-baroffi", "ortiz"], ["corisco", "molinpower"], ["dani", "mauro-m", "juanma", "krepox"], ["javi"]],
  "liga-2026-27-acdm-cam": [["juan-baroffi"], ["ortiz", "moreno", "krepox"], ["corisco", "molinpower"], ["dani", "juanma", "rey", "dan"], ["eskuh"]],
  "liga-2026-27-ef-tejar": [["ortiz"], ["moreno", "corisco", "caspilla"], ["juanma", "molinpower"], ["martin", "dan", "mauro-m", "dani"], ["padri"]],
  "liga-2026-27-alacran": [["juan-baroffi"], ["ortiz", "moreno", "martin"], ["molinpower", "corisco"], ["dani", "plaza", "rey", "krepox"], ["javi"]],
};
