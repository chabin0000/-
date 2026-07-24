import type { AnalysisDraft, DocumentAnalysis } from '../types/document';

const DRAFT_KEY = 'schoolmate.analysis-draft';

export function saveAnalysisDraft(result: DocumentAnalysis) {
  const draft: AnalysisDraft = { ...result, selected: result.events.map(() => true) };
  sessionStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
  return draft;
}

export function loadAnalysisDraft(): AnalysisDraft | null {
  try {
    const raw = sessionStorage.getItem(DRAFT_KEY);
    return raw ? JSON.parse(raw) as AnalysisDraft : null;
  } catch {
    sessionStorage.removeItem(DRAFT_KEY);
    return null;
  }
}

export function persistAnalysisDraft(draft: AnalysisDraft) {
  sessionStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
}

export function clearAnalysisDraft() {
  sessionStorage.removeItem(DRAFT_KEY);
}
