// Lightweight sanctions/PEP screening via OpenSanctions free API.
// Docs: https://api.opensanctions.org/
// We use the matching endpoint with name + entity type.
// No API key required for the free tier (rate-limited).

export type SanctionMatch = {
  id: string;
  caption: string;
  schema: string;
  score: number;
  match: boolean;
  datasets: string[];
  topics: string[];
};

export type SanctionsResult = {
  query: string;
  checked: boolean;
  matches: SanctionMatch[];
  error?: string;
  hasHits: boolean;
};

const ENDPOINT = "https://api.opensanctions.org/match/default";

export async function screenName(
  name: string,
  type: "Person" | "Company" = "Person",
  country?: string
): Promise<SanctionsResult> {
  const query = name.trim();
  if (!query) {
    return { query, checked: false, matches: [], hasHits: false, error: "Empty name" };
  }
  try {
    const body = {
      queries: {
        q1: {
          schema: type,
          properties: {
            name: [query],
            ...(country ? { country: [country] } : {})
          }
        }
      }
    };
    const resp = await fetch(ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(15000)
    });
    if (!resp.ok) {
      return { query, checked: false, matches: [], hasHits: false, error: `HTTP ${resp.status}` };
    }
    const json: any = await resp.json();
    const results = json?.responses?.q1?.results || [];
    const matches: SanctionMatch[] = results.slice(0, 10).map((r: any) => ({
      id: r.id || "",
      caption: r.caption || "",
      schema: r.schema || "",
      score: r.score || 0,
      match: !!r.match,
      datasets: r.datasets || [],
      topics: r.properties?.topics || []
    }));
    const hasHits = matches.some((m) => m.match || m.score >= 0.7);
    return { query, checked: true, matches, hasHits };
  } catch (e: any) {
    return { query, checked: false, matches: [], hasHits: false, error: e?.message || "screen failed" };
  }
}

export function summarizeResult(r: SanctionsResult): string {
  if (!r.checked) return `Not checked: ${r.error || "unknown"}`;
  if (!r.hasHits) return `No matches (${r.matches.length} weak hits scanned)`;
  const top = r.matches.slice(0, 3).map((m) => {
    const topics = m.topics.length ? ` [${m.topics.join(", ")}]` : "";
    return `${m.caption} (score ${(m.score * 100).toFixed(0)}%)${topics}`;
  });
  return `POTENTIAL MATCH (${r.matches.length}): ${top.join("; ")}`;
}
