// Endpoint de recherche : GET /api/search?q=...
// Interroge les 3 index Elasticsearch en parallèle et renvoie des résultats
// groupés par catégorie : dossiers / amendements / députés.

import { NextResponse } from "next/server";
import { elastic, INDEX, type DossierDoc, type AmendementDoc, type DeputeDoc } from "@/lib/elastic";

export const dynamic = "force-dynamic";

export interface SearchResponse {
  query: string;
  dossiers: DossierDoc[];
  amendements: AmendementDoc[];
  deputes: DeputeDoc[];
}

export async function GET(request: Request) {
  const q = (new URL(request.url).searchParams.get("q") ?? "").trim();

  const empty: SearchResponse = { query: q, dossiers: [], amendements: [], deputes: [] };
  if (!q) return NextResponse.json(empty);

  try {
    const [dossiers, amendements, deputes] = await Promise.all([
      elastic.search<DossierDoc>({
        index: INDEX.dossiers,
        size: 5,
        query: { multi_match: { query: q, fields: ["titre"] } },
      }),
      elastic.search<AmendementDoc>({
        index: INDEX.amendements,
        size: 6,
        query: {
          multi_match: {
            query: q,
            fields: ["numero", "auteur", "article", "extrait", "dossierTitre"],
          },
        },
      }),
      elastic.search<DeputeDoc>({
        index: INDEX.deputes,
        size: 5,
        query: { multi_match: { query: q, fields: ["nom", "groupe"] } },
      }),
    ]);

    return NextResponse.json({
      query: q,
      dossiers: dossiers.hits.hits.map((hit) => hit._source as DossierDoc),
      amendements: amendements.hits.hits.map((hit) => hit._source as AmendementDoc),
      deputes: deputes.hits.hits.map((hit) => hit._source as DeputeDoc),
    } satisfies SearchResponse);
  } catch (e) {
    // Recherche indisponible (index pas encore construit, Elasticsearch down…) -> réponse vide,
    // le front dégrade proprement au lieu de planter.
    console.error("[/api/search] échec :", e);
    return NextResponse.json(empty, { status: 200 });
  }
}
