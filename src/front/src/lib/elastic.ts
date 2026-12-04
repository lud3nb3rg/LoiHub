// Client Elasticsearch partagé (script d'indexation + endpoint de recherche).
// Une seule source de vérité pour l'URL du serveur et les index.

import { Client } from "@elastic/elasticsearch";

const URL = process.env.ELASTICSEARCH_URL ?? "http://localhost:9200";

// Réutilise l'instance en dev (hot-reload Next) pour éviter d'ouvrir 1 client par requête.
const globalForElastic = globalThis as unknown as { elastic?: Client };
export const elastic =
  globalForElastic.elastic ?? new Client({ node: URL });
if (process.env.NODE_ENV !== "production") globalForElastic.elastic = elastic;

// UID des index. Un index par type d'entité -> les recherches les interrogent en parallèle.
export const INDEX = {
  dossiers: "dossiers",
  amendements: "amendements",
  deputes: "deputes",
} as const;

// ---- Formes des documents indexés (ce que renvoie la recherche au front) ----

export interface DossierDoc {
  id: string; // uid AN (sert d'URL /loi/[id])
  titre: string;
  amendements: number;
  adoptes: number;
}

export interface AmendementDoc {
  id: string; // uid amendement
  numero: string;
  article: string | null;
  extrait: string; // début du dispositif, nettoyé
  statut: string;
  auteur: string | null;
  dossierUid: string | null; // pour lier vers la page loi
  dossierTitre: string | null;
}

export interface DeputeDoc {
  id: string; // uid AN
  nom: string;
  groupe: string | null;
}

const MAPPINGS: Record<string, Record<string, unknown>> = {
  [INDEX.dossiers]: {
    properties: {
      id: { type: "keyword" },
      titre: { type: "text" },
      amendements: { type: "integer" },
      adoptes: { type: "integer" },
    },
  },
  [INDEX.amendements]: {
    properties: {
      id: { type: "keyword" },
      numero: { type: "text" },
      article: { type: "text" },
      extrait: { type: "text" },
      statut: { type: "keyword" },
      auteur: { type: "text" },
      dossierUid: { type: "keyword" },
      dossierTitre: { type: "text" },
    },
  },
  [INDEX.deputes]: {
    properties: {
      id: { type: "keyword" },
      nom: { type: "text" },
      groupe: { type: "text" },
    },
  },
};

// Recrée l'index pour éviter les mappings obsolètes d'une exécution précédente.
export async function ensureIndex(uid: string) {
  const exists = await elastic.indices.exists({ index: uid });
  if (exists) {
    await elastic.indices.delete({ index: uid });
  }

  await elastic.indices.create({
    index: uid,
    mappings: MAPPINGS[uid],
  });
}