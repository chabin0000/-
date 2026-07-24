import { analysisResponse } from "../../../../../lib/documents";
import { analyzeImage } from "../../../../../lib/gemini";
import { apiError, json, options } from "../../../../../lib/http";
import { runtimeEnv } from "../../../../../lib/runtime";

export function OPTIONS(request: Request) {
  return options(request);
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const env = runtimeEnv();
    const row = await env.DB.prepare(
      "SELECT original_file_name, object_key, mime_type, created_at FROM documents WHERE id = ?",
    ).bind(Number(id)).first<{
      original_file_name: string;
      object_key: string;
      mime_type: string;
      created_at: string;
    }>();
    if (!row) return apiError(request, "원본 이미지를 찾을 수 없습니다.", 404, "DOCUMENT_NOT_FOUND");
    const object = await env.ORIGINALS.get(row.object_key);
    if (!object) return apiError(request, "원본 이미지 보관 기간이 지났습니다.", 404, "ORIGINAL_NOT_FOUND");
    const extraction = await analyzeImage(await object.arrayBuffer(), row.mime_type);
    await env.DB.prepare("UPDATE documents SET extraction_json = ? WHERE id = ?")
      .bind(JSON.stringify(extraction), Number(id)).run();
    return json(request, analysisResponse(Number(id), row.original_file_name, extraction, row.created_at));
  } catch (error) {
    console.error("document reanalysis failed", error instanceof Error ? error.message : error);
    return apiError(request, "사진을 다시 분석하지 못했습니다.", 502, "ANALYSIS_FAILED");
  }
}
