// Origens que podem chamar a API com o cookie de sessão (CORS com credentials).
// WEB_ORIGIN aceita uma lista separada por vírgula. Antes, fora de produção qualquer
// localhost:porta passava; bastava o NODE_ENV não estar definido no servidor para isso valer
// em produção. Agora a lista é explícita, e em produção a API não sobe sem ela.
const DEV_ORIGIN = "http://localhost:5173";

export function parseAllowedOrigins(value: string | undefined, nodeEnv: string | undefined): Set<string> {
  const entries = (value ?? "")
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);
  if (entries.length === 0) {
    if (nodeEnv === "production") {
      throw new Error("WEB_ORIGIN is required in production (front-end origins, comma-separated)");
    }
    return new Set([DEV_ORIGIN]);
  }
  return new Set(entries.map(toOrigin));
}

// O navegador manda a origem sem barra final nem caminho: "http://x.com/" na lista nunca casaria.
function toOrigin(entry: string): string {
  let url: URL;
  try {
    url = new URL(entry);
  } catch {
    throw new Error(`WEB_ORIGIN has an invalid entry: "${entry}"`);
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error(`WEB_ORIGIN has an invalid entry: "${entry}"`);
  }
  return url.origin;
}
