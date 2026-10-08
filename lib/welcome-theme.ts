/** The welcome scene follows Peru's clock, regardless of the device timezone. */
export function getWelcomeTheme(date = new Date()): "day" | "night" {
  const hour = Number(new Intl.DateTimeFormat("en-GB", {
    timeZone: "America/Lima", hour: "2-digit", hourCycle: "h23",
  }).format(date));
  return hour >= 6 && hour < 18 ? "day" : "night";
}
