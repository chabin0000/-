import type { ExtractedDocument } from "./gemini";
import { runtimeEnv } from "./runtime";

const RETENTION_SECONDS = 90 * 24 * 60 * 60;

export async function saveDocument(
  fileName: string,
  mimeType: string,
  bytes: ArrayBuffer,
  extraction: ExtractedDocument,
) {
  const env = runtimeEnv();
  const objectKey = `originals/${crypto.randomUUID()}`;
  const now = new Date();
  const expiresAt = new Date(now.getTime() + RETENTION_SECONDS * 1000);
  await env.ORIGINALS.put(objectKey, bytes, {
    httpMetadata: { contentType: mimeType },
    customMetadata: { expiresAt: expiresAt.toISOString(), originalName: fileName.slice(0, 200) },
  });
  const result = await env.DB.prepare(
    `INSERT INTO documents
      (original_file_name, object_key, mime_type, extraction_json, created_at, expires_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
  ).bind(
    fileName.slice(0, 200),
    objectKey,
    mimeType,
    JSON.stringify(extraction),
    now.toISOString(),
    expiresAt.toISOString(),
  ).run();
  return Number(result.meta.last_row_id);
}

export function analysisResponse(
  id: number,
  fileName: string,
  extraction: ExtractedDocument,
  createdAt = new Date().toISOString(),
) {
  return {
    document: {
      id,
      original_file_name: fileName,
      source_image_name: fileName,
      document_title: extraction.document_title,
      document_type: extraction.document_type,
      organization: extraction.organization,
      grade: extraction.grade,
      class_name: extraction.class_name,
      original_text: extraction.original_text ?? "",
      analysis_status: extraction.events.length ? "completed" : "needs_review",
      warnings: extraction.warnings,
      analysis_events: extraction.events,
      extracted_event_count: extraction.events.length,
      saved_event_count: 0,
      created_at: createdAt,
      updated_at: createdAt,
    },
    events: extraction.events.map((event) => ({ ...event, document_id: id })),
    warnings: extraction.warnings,
    analysis_provider: "gemini",
    analysis_mode: "live",
  };
}

export async function purgeExpiredOriginals() {
  const env = runtimeEnv();
  const expired = await env.DB.prepare(
    "SELECT id, object_key FROM documents WHERE expires_at <= ? LIMIT 50",
  ).bind(new Date().toISOString()).all<{ id: number; object_key: string }>();
  for (const row of expired.results) {
    await env.ORIGINALS.delete(row.object_key);
    await env.DB.prepare("DELETE FROM documents WHERE id = ?").bind(row.id).run();
  }
}
