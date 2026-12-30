export const librarySections = [
  { title:"Formaciones", description:"Consulta el manual táctico del equipo. Descárgalo y léelo desde tu móvil." },
  { title:"Roles de jugador", description:"Conoce las funciones de cada posición y cómo aplicarlas a nuestro modelo de juego." },
] as const;

export const tacticalDocuments = [
  { slug:"manual-practico", subject:"4-2-3-1", section:"Formaciones", pages:19 },
  { slug:"dfc", subject:"DFC", section:"Roles de jugador", pages:35 },
  { slug:"laterales", subject:"Laterales", section:"Roles de jugador", pages:32 },
  { slug:"mcd", subject:"MCD", section:"Roles de jugador", pages:22 },
  { slug:"bandas", subject:"Bandas", section:"Roles de jugador", pages:30 },
].map(doc => ({
  ...doc,
  title:doc.subject+" / "+(doc.section==="Formaciones" ? "Manual práctico" : "Manual táctico"),
  filename:doc.subject+" - Manual práctico.pdf",
}));
