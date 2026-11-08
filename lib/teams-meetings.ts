export const TEAMS_HOME_URL = "https://teams.live.com/";

export type TeamMeeting = {roomId: string; available: boolean; meetingUrl?: string; version: number; updatedAt: string};

export function teamsMeetingUrl(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 4096) return null;
  const text = value.trim();
  if (!text || /[\u0000-\u0020\u007f\\]/.test(text)) return null;
  try {
    const url = new URL(text);
    if (url.protocol !== "https:" || url.username || url.password || url.port || url.hash) return null;
    const host = url.hostname;
    const isBusiness = host === "teams.microsoft.com" || host === "teams.cloud.microsoft";
    const isPersonal = host === "teams.live.com";
    const isMeeting = /^\/meet\/[A-Za-z0-9_-]+\/?$/.test(url.pathname)
      || (isBusiness && /^\/l\/meetup-join\/[A-Za-z0-9%._~:@+-]+\/\d+\/?$/.test(url.pathname));
    if ((!isBusiness && !isPersonal) || !isMeeting) return null;
    // Do not accept links that turn a trusted Microsoft URL into a redirect.
    const allowed = new Set(["p", "context", "anon", "deeplinkId", "directDl", "msLaunch", "laentry", "launchAgent", "type"]);
    for (const key of url.searchParams.keys()) if (!allowed.has(key)) return null;
    return url.toString();
  } catch {return null;}
}
