import { httpsCallable } from "firebase/functions";
import { deleteObject, ref, uploadBytes } from "firebase/storage";
import { getFirebaseAuth, getFirebaseFunctions, getFirebaseStorage } from "../firebase/app";
import { ensureAnonymousStudent } from "../firebase/auth";
import type { ClassId, ImageAnalysisResult, ScheduleDraft } from "../types";

const MAX_BYTES = 10 * 1024 * 1024;
const IMAGE_TYPES = new Set(["image/jpeg", "image/png"]);

export class ImageAnalysisError extends Error {
  constructor(message: string) { super(message); this.name = "ImageAnalysisError"; }
}

function extensionFor(file: File): "jpg" | "png" {
  return file.type === "image/png" ? "png" : "jpg";
}

export function validateAnalysisImage(file: File): void {
  if (!IMAGE_TYPES.has(file.type)) throw new ImageAnalysisError("JPG, PNG 이미지만 분석할 수 있습니다.");
  if (file.size === 0 || file.size > MAX_BYTES) throw new ImageAnalysisError("이미지 크기는 10MB 이하여야 합니다.");
}

export async function analyzeScheduleImage(file: File, classId: ClassId): Promise<ImageAnalysisResult> {
  validateAnalysisImage(file);
  const user = await ensureAnonymousStudent();
  const storage = getFirebaseStorage();
  const functions = getFirebaseFunctions();
  if (!storage || !functions || !getFirebaseAuth()?.currentUser) throw new ImageAnalysisError("사진 분석 서비스를 사용할 수 없습니다.");
  const analysisId = globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`;
  const storagePath = `analysis-uploads/${user.uid}/${analysisId}/original.${extensionFor(file)}`;
  const uploadRef = ref(storage, storagePath);
  try {
    await uploadBytes(uploadRef, file, { contentType: file.type, customMetadata: { ownerUid: user.uid, analysisId } });
    const call = httpsCallable<{ analysisId: string; storagePath: string; classId: ClassId }, ImageAnalysisResult>(functions, "analyzeScheduleImage");
    const response = await call({ analysisId, storagePath, classId });
    return response.data;
  } catch (error) {
    await deleteObject(uploadRef).catch(() => undefined);
    if (error instanceof ImageAnalysisError) throw error;
    throw new ImageAnalysisError("사진을 분석하지 못했습니다. 잠시 후 다시 시도해 주세요.");
  }
}

export async function submitImageAnalysisProposal(input: { analysisId: string; classId: ClassId; nickname: string; schedule: ScheduleDraft & { id: string } }): Promise<void> {
  const functions = getFirebaseFunctions();
  if (!functions) throw new ImageAnalysisError("반 일정 제안 서비스를 사용할 수 없습니다.");
  try {
    const call = httpsCallable<typeof input, { proposalId: string }>(functions, "submitImageAnalysisProposal");
    await call(input);
  } catch {
    throw new ImageAnalysisError("반 일정 제안을 요청하지 못했습니다. 입력값과 로그인 상태를 확인해 주세요.");
  }
}
