// Display DD/MM in the editor, store MM-DD without a birth year.
export function birthdayKey(value:string) {
  if (!value) return "";
  if (!/^\d{2}\/\d{2}$/.test(value)) return null;
  const key = value.split("/").reverse().join("-");
  const date = new Date("2000-"+key+"T00:00:00Z");
  return Number.isFinite(date.getTime()) && date.toISOString().slice(5,10)===key ? key : null;
}
