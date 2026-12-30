export type Role = "ADMIN" | "NEWS_EDITOR" | "BOARD" | "FAN" | "USER";

export const playerStates = ["Disponible","Lesionado","Dudoso"] as const;
export type Player = {
  availability?: (typeof playerStates)[number];
  christmas2026?: {minutes:number; appearances:number; goals:number; assists:number; mvpCount:number};
  id: string;
  name: string;
  alias: string;
  number: number;
  position: string;
  photo: string;
  goals: number;
  assists: number;
  appearances: number;
  minutes: number;
  starterAppearances: number;
  substituteAppearances: number;
  mvpCount: number;
  bio: string;
  active: boolean;
};

export const BOARD_ADMIN_ACCOUNTS = [
  { name: "Jaime", email: "jaimemr079@gmail.com", playerId: "caspilla" },
  { name: "Pedro", email: "pedrojiblanco@gmail.com", playerId: "pedro" },
  { name: "Sergio", email: "sergioo.nuevo00@gmail.com", playerId: "corisco" },
  { name: "Mario", email: "mariosaenznieva@hotmail.com", playerId: "mario" },
  { name: "Moreno", email: "gmorenoalcala22@gmail.com", playerId: "moreno" },
] as const;

export function registrationRole(playerId:string,email:string): Role {
  const member=boardAdminForEmail(email);
  if(member?.playerId===playerId && ["moreno","pedro"].includes(playerId))return "ADMIN";
  return ["caspilla","corisco","mario"].includes(playerId)?"BOARD":"USER";
}
export const boardAdminForEmail = (email: string) => BOARD_ADMIN_ACCOUNTS.find((account) => account.email === email.trim().toLowerCase());

export const initialPlayers: Player[] = [
  ["urko", "Urko", "El Muro", 3], ["caspilla", "Caspilla", "Capi", 7], ["eskuh", "Eskuh", "Eskuh", 13], ["zuha", "Zuha", "Zuha", 8], ["corisco", "Corisco", "Cori", 10], ["mauro-m", "Mauro M", "Mauro", 2], ["beltran-jr", "Beltran JR", "Beltran", 9], ["joaquinho", "Joaquinho", "Joa", 6], ["ortiz", "Ortiz", "Ortiz", 15], ["krepox", "Krepox", "Kre", 17], ["rey", "Rey", "Rey", 5], ["tono", "Toño", "Toño", 99], ["d-plaza", "D. Plaza", "Plaza", 21], ["fj-garcia", "F.J. García", "F.J.", 14], ["juanorro", "Juanorro", "Juanorro", 23], ["anglada", "Anglada", "Anglada", 80], ["molinpower", "MolinPower", "Molin", 19], ["moreno", "Moreno", "Moreno", 22], ["luaces", "Luaces", "Luaces", 4], ["ivan", "Ivan", "Ivan", 28], ["saul", "Saúl", "Saúl", 20], ["pedro", "Pedro", "Pedro", 11],
  ["mario", "Mario", "Mario", 25], ["juan-baroffi", "Juan Baroffi", "Baroffi", 18],
].map(([id, name, alias, number]) => ({
  id: id as string, name: name as string, alias: alias as string, number: number as number,
  position: "Jugador", photo: "", goals: 0, assists: 0, appearances: 0,
  minutes: 0, starterAppearances: 0, substituteAppearances: 0, mvpCount: 0,
  bio: "Jugador del Aldapan Gora.", active: true,
}));

initialPlayers.find((player) => player.id === "caspilla")!.name = "Jare";
initialPlayers.find((player) => player.id === "caspilla")!.alias = "Jare";
initialPlayers.find((player) => player.id === "corisco")!.name = "Sergio";
initialPlayers.find((player) => player.id === "corisco")!.alias = "Sergio";
initialPlayers.find((player) => player.id === "krepox")!.name = "Krepox";
initialPlayers.find((player) => player.id === "krepox")!.alias = "Krepox";
initialPlayers.push({ id: "dani", name: "Dani", alias: "Dani", number: 15, position: "Jugador", photo: "", goals: 0, assists: 0, appearances: 0, minutes: 0, starterAppearances: 0, substituteAppearances: 0, mvpCount: 0, bio: "Jugador del Aldapan Gora.", active: true });
initialPlayers.push(
  ...["Juanjo", "Padri", "Gerardo", "Carlos", "Martin", "Plaza"].map((name) => ({ id: name.toLowerCase(), name, alias: name, number: 0, position: "Jugador", photo: "", goals: 0, assists: 0, appearances: 0, minutes: 0, starterAppearances: 0, substituteAppearances: 0, mvpCount: 0, bio: "Jugador del Aldapan Gora.", active: true })),
);

const removedPlayerIds = new Set(["zuha", "beltran-jr", "joaquinho", "tono", "d-plaza", "juanorro", "luaces", "saul", "gerardo", "carlos"]);
for (let index = initialPlayers.length - 1; index >= 0; index--) if (removedPlayerIds.has(initialPlayers[index].id)) initialPlayers.splice(index, 1);

const positionUpdates: Record<string, { name?: string; alias?: string; position: string }> = {
  urko: { position: "DFC" },
  caspilla: { position: "MD" },
  rey: { position: "DFC" },
  "mauro-m": { position: "DFC / MC / MCD" },
  eskuh: { position: "POR" },
  "juan-baroffi": { position: "DC / MP" },
  pedro: { position: "DC" },
  ortiz: { position: "MI" },
  moreno: { position: "MI / MC" },
  krepox: { position: "LD" },
  "fj-garcia": { name: "Figa", alias: "Figa", position: "DC" },
  anglada: { position: "MD" },
  corisco: { position: "MC / MCD" },
  mario: { position: "DFC / MC / MCD" },
  dani: { position: "LI" },
  ivan: { position: "LI" },
  juanjo: { position: "DC / MP / MC" },
  padri: { position: "DC / MP" },
  gerardo: { position: "LD / MD" },
  carlos: { position: "DFC / LI / LD" },
  molinpower: { name: "Molina", alias: "Molina", position: "MC / MCD" },
};
for (const player of initialPlayers) {
  const update = positionUpdates[player.id];
  if (update) Object.assign(player, update);
}
const figa = initialPlayers.find((player) => player.id === "fj-garcia");
if (figa) {
  figa.number = 0;
  figa.photo = "/player-portraits/figa-v2.png";
}
