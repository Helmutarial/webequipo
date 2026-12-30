// Fixture timestamps are Madrid wall times without a UTC offset.
export function madridClock(now=new Date()){
  return new Date(now.toLocaleString("sv-SE",{timeZone:"Europe/Madrid"}).replace(" ","T")+"Z");
}
const day=86400000;
export function fixtureWindow(date:string){
  const kickoff=Date.parse(date.slice(0,19)+"Z");
  const midnight=Math.floor(kickoff/day)*day;
  const weekday=new Date(kickoff).getUTCDay();
  const saturday=midnight-((weekday+1)%7)*day;
  const tuesday=midnight-((weekday+5)%7)*day;
  const opens=kickoff+2*3600000;
  let closes=midnight+(8-weekday)%7*day+22.5*3600000;
  if(closes<=opens)closes+=7*day;
  return {opens,closes,publish:closes+12*3600000,attendanceStart:tuesday,
    attendanceEnd:Math.min(kickoff,saturday+(weekday===0||weekday===6?0:7*day))};
}
