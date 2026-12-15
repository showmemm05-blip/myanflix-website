export function ticketLabel(number: number, last: number): string {
  return String(number).padStart(Math.max(3, String(last).length), "0");
}

export function drawDate(value: string, language: "en" | "mm"): string {
  return new Intl.DateTimeFormat(language === "mm" ? "my" : "en", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Yangon",
  }).format(new Date(value));
}
