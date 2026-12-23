export const groups = [
  ["Club", [["news","Noticias del club"],["round","Actualizaciones de jornada"],["birthday","Cumpleaños de mis compañeros"]]],
  ["Competición", [["analysis","Análisis del partido"],["mvp","Publicación del MVP"],["closed","Convocatoria definida"],["open","Apertura de convocatorias"],["model","Novedades en el modelo de juego"]]],
  ["Avisos personales", [["reports","Comentarios de la junta","En tus informes y valoraciones de partido"],["tactics","Mi táctica","Comentarios de la junta"]]]
] as const;
export type Topic = typeof groups[number][1][number][0];
export type Preferences = Record<Topic,boolean>;
export const topics = groups.flatMap(([,items])=>items.map(([key])=>key));
export function defaults(news:boolean,calls:boolean,birthday=false):Preferences {
  return {news,round:calls,birthday,analysis:calls,mvp:calls,closed:calls,open:calls,model:calls,reports:calls,tactics:calls};
}
