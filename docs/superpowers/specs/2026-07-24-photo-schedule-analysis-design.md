# ClassMap 사진 일정 분석 설계

**작성일:** 2026-07-24<br>
**상태:** 구현 승인됨

## 1. 목표

ClassMap의 `일정 추가` 메뉴에 `사진으로 일정 분석`을 추가한다. 학생이 JPG/PNG 한 장을 올리면 Gemini가 여러 개의 일정 후보를 추출하고, 학생이 각 후보를 수정한 뒤 다음 중 하나로 처리한다.

- `내 일정 추가`: 현재 브라우저 LocalStorage의 개인 일정으로만 저장한다.
- `반 일정 제안`: 기존 `scheduleProposals` 검토 대기열에 넣는다. 관리자가 승인하기 전에는 반 캘린더에 표시되지 않는다.

SchoolMate의 기존 사진 분석 기능을 기반으로 한다. SchoolMate의 이미지 검증 기준, Gemini `inline_data` 요청, 프롬프트, 다중 일정 후보·날짜 경고 처리 흐름을 재사용하고, FastAPI 요청 계층만 ClassMap Firebase Cloud Functions로 교체한다.

## 2. 사용자 흐름

```text
일정 추가 메뉴
  -> 사진으로 일정 분석
  -> JPG/PNG 선택 (10 MB 이하)
  -> Firebase Storage 비공개 업로드
  -> Callable Function 분석 요청
  -> Gemini 구조화 결과 반환
  -> 편집 가능한 일정 카드 여러 개 표시
      -> 내 일정 추가 (LocalStorage)
      -> 반 일정 제안 (서버가 pending 제안 생성)
  -> 분석 기록에서 결과와 원본 확인 (90일 이내)
```

- 날짜가 없거나 확실하지 않은 카드는 경고를 표시하고, 유효한 `YYYY-MM-DD` 날짜를 입력하기 전에는 두 동작 모두 막는다.
- 한 사진의 여러 카드는 서로 독립적으로 개인 일정 또는 반 제안으로 처리한다.
- 반 제안은 현재 선택한 반을 대상으로 하며, 사용자가 카드에서 임의의 반을 바꾸지 않는다.

## 3. 데이터 모델

### `imageAnalyses/{analysisId}`

```ts
type ImageAnalysis = {
  ownerUid: string;
  classId: ClassId;
  storagePath: string;
  originalFileName: string;
  contentType: "image/jpeg" | "image/png";
  byteSize: number;
  status: "uploaded" | "processing" | "completed" | "failed";
  extractedSchedules: ExtractedSchedule[];
  adminClassIds: ClassId[];
  createdAt: Timestamp;
  expiresAt: Timestamp;
  completedAt: Timestamp | null;
  errorCode: "invalid-image" | "analysis-failed" | null;
};

type ExtractedSchedule = ScheduleDraft & {
  dateConfidence: "verified" | "missing_or_uncertain";
  warnings: string[];
};
```

- `adminClassIds`는 처음에는 빈 배열이다.
- 사진에서 나온 카드로 실제 반 일정 제안이 성공한 경우에만 서버가 해당 `classId`를 추가한다.
- Gemini의 원문 응답은 저장하지 않는다. 구조화된 일정 결과와 원본 이미지가 분석 기록의 전부다.

### `scheduleProposals/{proposalId}` 확장

사진 기반 제안에는 선택 필드를 추가한다.

```ts
sourceAnalysisId?: string | null;
```

기존 수동 제안은 `null`을 사용해 호환성을 유지한다. 사진 기반 제안은 Cloud Function이 생성하며, 수동 제안은 현재의 익명 인증 + Firestore 배치 쓰기 경로를 유지한다.

### `imageAnalysisUsage/{uid_date}`

```ts
type ImageAnalysisUsage = {
  count: number;
  expiresAt: Timestamp;
};
```

Cloud Function 트랜잭션에서 익명 UID별 하루 10회 분석 한도를 적용한다. App Check와 함께 Gemini 비용 및 자동화 스팸을 줄이는 최소 방어선이다.

## 4. Firebase 경계

### 클라이언트

- Firebase Storage: 먼저 `analysis-uploads/{uid}/{analysisId}/original.{jpg|png}`에 임시 업로드한다.
- Firebase Functions: `analyzeScheduleImage`, `submitImageAnalysisProposal` 호출만 한다.
- 개인 일정 저장은 기존 LocalStorage 경로를 재사용한다.
- Gemini API 키, 서비스 계정 키, 다운로드 URL을 만들거나 저장하지 않는다.

### Cloud Functions (2세대, asia-northeast3)

1. `analyzeScheduleImage`
   - Firebase Auth와 App Check가 모두 있어야 한다.
   - 임시 업로드 경로의 소유 UID, MIME, 10 MB 제한을 확인하고, 성공한 원본만 `analysis-records/{analysisId}/original.{jpg|png}`로 이동한다.
   - Secret Manager의 `GEMINI_API_KEY`를 사용해 이미지에서 최대 10개의 구조화 일정 후보를 추출한다.
   - Zod로 모델 결과를 검증하고 `imageAnalyses`에 안전한 결과만 저장한다.
   - 일일 사용량을 트랜잭션으로 제한한다.

2. `submitImageAnalysisProposal`
   - 분석 기록의 소유자만 호출할 수 있다.
   - 수정된 카드의 제목, 과목, 유형, 날짜, 설명을 서버 Zod schema로 다시 검증한다.
   - 유효한 날짜가 아닌 경우 거부한다.
   - `scheduleProposals`에 `pending` 문서를 만들고, 같은 트랜잭션에서 분석 기록의 `adminClassIds`에 대상 반을 추가한다.

3. `purgeExpiredImageAnalyses`
   - Cloud Scheduler가 매일 KST 03:10에 실행한다.
   - `expiresAt <= now`인 기록을 페이지 단위로 읽고, 원본 Storage 객체와 분석 문서를 삭제한다.
   - 분석 요청까지 이어지지 않은 임시 업로드는 생성 24시간 뒤 함께 삭제한다.
   - 일정 제안 및 승인된 반 일정은 삭제하지 않는다. 이후 관리자 화면에서는 원본이 보관 기간 만료로 삭제되었다고 표시한다.

## 5. 접근 제어와 보안 규칙

### Firestore

- `imageAnalyses`는 소유자만 조회하고, `adminClassIds`에 들어 있는 반을 담당하는 관리자 및 최고 관리자도 조회한다.
- 클라이언트는 분석 문서를 직접 생성, 수정, 삭제하지 못한다. Functions Admin SDK만 쓴다.
- `imageAnalysisUsage`도 클라이언트 접근을 전부 막는다.
- 사진 기반 제안은 클라이언트 직접 쓰기를 막고 Functions가 생성한다. 기존 수동 제안은 기존 규칙을 유지한다.

### Storage

- 임시 업로드: 인증된 사용자는 자기 UID 경로에 JPG/PNG, 10 MB 이하인 새 파일만 업로드할 수 있다. 임시 파일은 본인만 읽거나 취소 삭제할 수 있다.
- 보관 경로: 클라이언트의 생성·수정·삭제를 금지하고 Functions만 임시 파일을 보관 경로로 이동한다.
- 읽기: 원본 소유자, `imageAnalyses/{analysisId}`에 등록된 반 관리자, 최고 관리자만 허용한다.
- 수정/삭제: 클라이언트는 금지한다. 만료 삭제는 Functions Admin SDK가 담당한다.
- Storage Rules는 Firestore 문서를 한 번만 조회해 공유 권한을 판단한다.

### 호출 보안

- Functions는 `enforceAppCheck: true`와 Firebase Auth를 함께 사용한다.
- Functions 배포 전 Firebase Console에서 reCAPTCHA Enterprise App Check를 등록하고 `VITE_RECAPTCHA_ENTERPRISE_SITE_KEY`를 운영 환경에 설정한다.
- Gemini 키는 `firebase functions:secrets:set GEMINI_API_KEY`로만 주입한다. Git, GitHub Actions, Vite 환경 변수에 넣지 않는다.

Firebase는 Cloud Storage Rules에서 Firestore 문서를 참조해 파일 권한을 결정할 수 있고, Callable Function에서 App Check 강제 옵션을 제공한다. [Cloud Storage 조건](https://firebase.google.com/docs/storage/security/rules-conditions), [Cloud Functions App Check](https://firebase.google.com/docs/app-check/cloud-functions)

## 6. UI 구성

### 새 모달: `ImageScheduleAnalysisModal`

- 제목: `사진으로 일정 분석`
- 파일 선택/삭제, 로컬 미리보기, 업로드·분석 상태, 오류 상태
- 완료 후 일정 카드 목록
- 카드 필드: 제목, 과목, 유형, 마감일, 상세 내용, 경고
- 카드 버튼: `내 일정 추가`, `반 일정 제안`
- 완료된 카드는 상태 pill로 표시하고 같은 동작을 반복하지 못하게 한다.

### 분석 기록

- 사진 분석 모달 안의 `분석 기록` 보기에서 본인 기록을 최신순 20개까지 표시한다.
- 관리자 검토 상세에 사진 기반 제안인 경우 `원본 보기`를 표시한다.
- 보관 기간이 지난 경우 이미지 대신 `원본 보관 기간이 만료되었습니다.`를 표시한다.

## 7. 검증 기준

- JPG/PNG 외 파일, 10 MB 초과 파일, 잘못된 소유 경로는 업로드/분석되지 않는다.
- Gemini 키가 클라이언트 번들·환경 파일·Firestore에 없다.
- 분석 결과의 날짜가 미확정이면 저장과 제안 모두 막힌다.
- 한 이미지의 카드 A는 개인 일정, 카드 B는 반 제안으로 독립 처리된다.
- 반 제안은 승인 전 공개 캘린더에 보이지 않는다.
- 제안이 성공한 사진만 해당 반 관리자에게 원본이 보인다.
- 다른 반 관리자와 일반 학생은 원본·분석 기록을 읽지 못한다.
- 만료 작업 후 Storage 원본과 `imageAnalyses` 문서가 삭제되고, 개인·공개 일정은 남는다.

## 8. 범위 밖

- Google Classroom 자동 수집
- OCR 원문 전문 검색
- 개인 일정의 서버 동기화
- 분석 이미지의 영구 보관 또는 복구
- 관리자 권한 관리 UI
