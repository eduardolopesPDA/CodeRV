// Consulta de vulnerabilidades conhecidas no OSV.dev para a ferramenta check_package
// (docs/specs/coderv-com-claude.md, §8). Envia só ecossistema, nome e versão; nunca código.

export type Ecosystem = "npm" | "PyPI";

export interface PackageVulnerability {
  id: string;
  aliases: string[];
  summary: string | null;
  severity: string | null;
  fixedIn: string[];
}

export interface PackageReport {
  total: number;
  vulnerabilities: PackageVulnerability[];
}

const OSV_URL = "https://api.osv.dev/v1/query";
const TIMEOUT_MS = 5_000;
const CACHE_TTL_MS = 60 * 60 * 1000;
const CACHE_MAX_ENTRIES = 500;
const MAX_VULNERABILITIES = 5;

// Só os campos que usamos da resposta do OSV.
interface OsvVuln {
  id: string;
  aliases?: string[];
  summary?: string;
  database_specific?: { severity?: string };
  affected?: { ranges?: { events?: { fixed?: string }[] }[] }[];
}

const cache = new Map<string, { expiresAt: number; report: PackageReport }>();

function toVulnerability(vuln: OsvVuln): PackageVulnerability {
  const fixedIn = (vuln.affected ?? [])
    .flatMap((affected) => affected.ranges ?? [])
    .flatMap((range) => range.events ?? [])
    .flatMap((event) => (event.fixed ? [event.fixed] : []));
  return {
    id: vuln.id,
    aliases: vuln.aliases ?? [],
    summary: vuln.summary ?? null,
    severity: vuln.database_specific?.severity ?? null,
    fixedIn: [...new Set(fixedIn)],
  };
}

export async function checkPackage(ecosystem: Ecosystem, name: string, version: string): Promise<PackageReport> {
  const key = `${ecosystem}:${name}@${version}`;
  const cached = cache.get(key);
  if (cached && cached.expiresAt > Date.now()) return cached.report;

  const response = await fetch(OSV_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ package: { ecosystem, name }, version }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`OSV.dev respondeu ${response.status}`);

  const vulns = ((await response.json()) as { vulns?: OsvVuln[] }).vulns ?? [];
  const report = { total: vulns.length, vulnerabilities: vulns.slice(0, MAX_VULNERABILITIES).map(toVulnerability) };

  // Map guarda a ordem de inserção: ao lotar, sai a entrada mais antiga.
  cache.delete(key);
  if (cache.size >= CACHE_MAX_ENTRIES) cache.delete(cache.keys().next().value!);
  cache.set(key, { expiresAt: Date.now() + CACHE_TTL_MS, report });
  return report;
}
