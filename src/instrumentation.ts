export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs" && process.env.BIRTHDAY_REMINDERS === "1") {
    const { dispatchBirthdays } = await import("./lib/birthdays");
    const run = () => dispatchBirthdays().catch(error => console.error("Avisos de cumpleaños",error));
    setInterval(run, 15 * 60 * 1000).unref();
    void run();
  }
}
