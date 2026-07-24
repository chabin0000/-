import { analysisResponse, purgeExpiredOriginals, saveDocument } from "../../../../lib/documents";
import { analyzeImage } from "../../../../lib/gemini";
import { apiError, json, options } from "../../../../lib/http";

const ALLOWED_TYPES = new Set(["image/jpeg", "image/png"]);
const MAX_BYTES = 10 * 1024 * 1024;

export function OPTIONS(request: Request) {
  return options(request);
}

export async function POST(request: Request) {
  try {
    const body = await request.json() as {
      fileName?: unknown;
      mimeType?: unknown;
      data?: unknown;
    };
    const fileName = typeof body.fileName === "string" && body.fileName.trim()
      ? body.fileName.trim().slice(0, 200)
      : "upload";
    if (typeof body.mimeType !== "string" || !ALLOWED_TYPES.has(body.mimeType)) {
      return apiError(request, "JPG 또는 PNG 이미지만 사용할 수 있습니다.", 415, "FILE_TYPE_INVALID");
    }
    if (typeof body.data !== "string" || !/^[A-Za-z0-9+/]*={0,2}$/.test(body.data)) {
      return apiError(request, "이미지 데이터가 올바르지 않습니다.", 422, "FILE_INVALID");
    }
    const decoded = Buffer.from(body.data, "base64");
    if (!decoded.length) return apiError(request, "이미지 파일을 선택해 주세요.", 422, "FILE_REQUIRED");
    if (decoded.length > MAX_BYTES) return apiError(request, "이미지는 10MB 이하여야 합니다.", 413, "FILE_TOO_LARGE");
    const bytes = Uint8Array.from(decoded).buffer;
    const extraction = await analyzeImage(bytes, body.mimeType);
    const id = await saveDocument(fileName, body.mimeType, bytes, extraction);
    await purgeExpiredOriginals();
    return json(request, analysisResponse(id, fileName, extraction), 201);
  } catch (error) {
    console.error("document analysis failed", error instanceof Error ? error.message : error);
    return apiError(request, "사진을 분석하지 못했습니다. 잠시 후 다시 시도해 주세요.", 502, "ANALYSIS_FAILED");
  }
}
