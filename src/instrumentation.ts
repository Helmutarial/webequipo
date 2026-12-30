export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs" && process.env.BIRTHDAY_REMINDERS === "1") {
    const { dispatchBirthdays } = await import("./lib/birthdays");
    const run = () => dispatchBirthdays().catch(error => console.error("Avisos de cumpleaños",error));
    setInterval(run, 15 * 60 * 1000).unref();
    void run();
    const { runClubSchedule } = await import("./lib/club-schedule");
    let running=false;
    const schedule=async()=>{
      if(running)return;
      running=true;
      try{await runClubSchedule();}catch(error){console.error("Calendario del club",error);}finally{running=false;}
    };
    setInterval(schedule,60000).unref();
    void schedule();
  }
}
