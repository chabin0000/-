# ClassMap 사진 일정 분석 구현 계획

> **구현 전제:** `docs/superpowers/specs/2026-07-24-photo-schedule-analysis-design.md`의 보안·보관 정책을 따른다. Gemini 키와 Firebase Console 설정은 코드 커밋 대상이 아니다.

## 1. Functions와 배포 기반 추가

**파일**
- 수정: `firebase.json`
- 수정: `.gitignore`
- 수정: `package.json`
- 생성: `functions/package.json`
- 생성: `functions/tsconfig.json`
- 생성: `functions/src/index.ts`
- 생성: `storage.rules`
- 생성: `firestore.indexes.json`

**작업**
1. Firebase Functions 2세대 TypeScript 프로젝트를 `functions/`에 만든다.
2. 리전을 `asia-northeast3`으로 고정하고, `firebase.json`에 functions·storage rules 배포 설정 및 Storage Emulator를 추가한다.
3. 루트 스크립트에 Functions 빌드/테스트와 전체 검증 명령을 추가한다.
4. 생성물(`functions/lib`)과 로컬 emulator/secret 파일을 `.gitignore`에 추가한다.

**검증**
```powershell
pnpm --dir functions build
firebase emulators:start --only auth,firestore,storage,functions
```

## 2. 사진 분석 도메인 타입과 검증 schema 작성

**파일**
- 수정: `src/types.ts`
- 생성: `src/schemas/imageAnalysis.ts`
- 생성: `functions/src/schemas.ts`
- 테스트: `src/schemas/imageAnalysis.test.ts`
- 테스트: `functions/src/schemas.test.ts`

**작업**
1. `ExtractedSchedule`, `ImageAnalysis`, 분석 상태/오류/동작 타입을 추가한다.
2. 기존 `ScheduleDraft` 제약을 재사용하면서 사진 결과용 경고와 날짜 확실성 필드를 추가한다.
3. 클라이언트와 Functions에 같은 필드 길이·enum·실제 날짜 검증을 둔다. Functions는 외부 입력을 신뢰하지 않는다.
4. Gemini 응답은 구조화 JSON만 받고, 최대 10개·안전한 문자열 길이·허용 schedule type을 통과한 결과만 저장한다.

**검증**
```powershell
pnpm test:run -- src/schemas/imageAnalysis.test.ts
pnpm --dir functions test
```

## 3. 비공개 Storage 업로드 및 Firebase Functions 클라이언트 경계 구현

**파일**
- 수정: `src/firebase/app.ts`
- 수정: `src/firebase/config.ts`
- 생성: `src/services/imageAnalysisStorage.ts`
- 생성: `src/services/imageAnalysisService.ts`
- 테스트: `src/services/imageAnalysisStorage.test.ts`
- 테스트: `src/services/imageAnalysisService.test.ts`

**작업**
1. Firebase Storage와 Functions getter를 기존 싱글턴 초기화 패턴에 추가하고 emulator 연결도 넣는다.
2. 업로드 전에 MIME(JPEG/PNG), 크기(10 MB), 이미지 디코드 가능 여부를 검사한다.
3. UUID 분석 ID 기준으로 `analysis-uploads/{uid}/{analysisId}/original.{jpg|png}`에 임시 업로드한다.
4. `httpsCallable`로 분석/사진 제안 Functions를 호출하며, 사용자에게는 안전한 오류 코드만 전달한다.
5. 분석 결과가 개인 일정으로 확정될 때는 `ClassDashboard`의 기존 `addPersonalSchedule` 경로에 `ScheduleDraft`를 넘긴다.

**검증**
```powershell
pnpm test:run -- src/services/imageAnalysisStorage.test.ts src/services/imageAnalysisService.test.ts
```

## 4. Cloud Function: 분석 호출과 비용 제한 구현

**파일**
- 생성: `functions/src/analyzeScheduleImage.ts`
- 수정: `functions/src/index.ts`
- 테스트: `functions/src/analyzeScheduleImage.test.ts`

**작업**
1. `onCall` v2 함수에 `enforceAppCheck: true`, Auth 필수, `GEMINI_API_KEY` secret, 고정 리전을 설정한다.
2. 요청 UID와 임시 Storage 경로 일치, 파일 메타데이터, MIME/크기를 확인한다.
3. `imageAnalysisUsage/{uid_date}`를 트랜잭션으로 갱신해 UID당 하루 10회까지만 허용한다.
4. Gemini에 "일정 후보 배열만 반환"하는 JSON schema와 이미지 bytes를 전달한다. 키는 Functions 런타임에서만 읽는다.
5. 검증된 결과와 만료 시각(`createdAt + 90일`)만 `imageAnalyses`에 저장한다. 성공한 원본은 `analysis-records/{analysisId}`로 복사한 뒤 임시 파일을 삭제하고, 실패 시에도 임시 파일을 삭제한 뒤 안전한 오류 코드를 반환한다.

**검증**
```powershell
pnpm --dir functions test -- analyzeScheduleImage.test.ts
firebase emulators:exec --only auth,firestore,storage,functions "pnpm --dir functions test"
```

## 5. Cloud Function: 사진 기반 반 일정 제안 원자 처리 구현

**파일**
- 생성: `functions/src/submitImageAnalysisProposal.ts`
- 수정: `functions/src/index.ts`
- 테스트: `functions/src/submitImageAnalysisProposal.test.ts`

**작업**
1. `analysisId`, 현재 `classId`, 별명, 수정된 카드 값을 받는 callable 함수를 만든다.
2. 소유자와 완료된 분석 문서를 확인하고, 서버 Zod schema로 수정 값을 다시 검증한다.
3. 유효하지 않은 날짜 또는 날짜 불확실 경고가 남은 카드는 `failed-precondition`으로 거부한다.
4. 트랜잭션으로 pending `scheduleProposals` 문서를 만들고 `sourceAnalysisId` 및 분석 문서의 `adminClassIds`를 같은 반으로 갱신한다.
5. 중복 클릭은 action ID 또는 분석 카드 ID로 멱등 처리한다.

**검증**
```powershell
pnpm --dir functions test -- submitImageAnalysisProposal.test.ts
```

## 6. 만료 삭제 스케줄러 구현

**파일**
- 생성: `functions/src/purgeExpiredImageAnalyses.ts`
- 수정: `functions/src/index.ts`
- 테스트: `functions/src/purgeExpiredImageAnalyses.test.ts`

**작업**
1. KST 03:10 매일 실행되는 Scheduler 함수로 `expiresAt <= now` 문서를 제한된 페이지 크기로 읽는다.
2. 각 문서의 보관 원본 객체를 삭제하고, 삭제 성공/이미 없음 모두에서 분석 문서를 정리한다.
3. `analysis-uploads/`에 24시간 이상 남은 미분석 임시 파일도 페이지 단위로 삭제한다.
4. 제안·승인된 이벤트·개인 LocalStorage 일정은 건드리지 않는다.
5. 실행 수, 실패 수, 실패 analysis ID만 구조화 로그에 남긴다. 이미지 내용이나 Gemini 키는 로그에 남기지 않는다.

**검증**
```powershell
pnpm --dir functions test -- purgeExpiredImageAnalyses.test.ts
```

## 7. Firestore 및 Storage 보안 규칙 확장

**파일**
- 수정: `firestore.rules`
- 수정: `storage.rules`
- 수정: `tests/rules/firestore.rules.test.ts`
- 생성: `tests/rules/storage.rules.test.ts`
- 수정: `vitest.rules.config.ts`

**작업**
1. `imageAnalyses`와 `imageAnalysisUsage`의 클라이언트 쓰기를 전면 금지한다.
2. 이미지 분석 문서 읽기는 소유자, 해당 반 관리자, 최고 관리자만 허용한다. 목록 쿼리는 반드시 owner/class 권한 조건과 20개 이하 limit를 만족하게 설계한다.
3. 수동 `scheduleProposals`는 현재 규칙을 유지하되, `sourceAnalysisId`가 `null`인 경우만 클라이언트 생성 가능하게 만든다.
4. Storage Rules에서 임시 경로의 UID·MIME·10 MB·새 파일 업로드만 허용하고, 보관 경로의 클라이언트 쓰기는 전면 금지한다. 보관 원본 읽기는 Firestore 분석 문서의 소유/관리 권한으로 제한한다.
5. 교차 반 관리자, 다른 학생 UID, 미인증 사용자, 직접 삭제/덮어쓰기를 거부하는 emulator 테스트를 추가한다.

**검증**
```powershell
firebase emulators:exec --only auth,firestore,storage "pnpm test:rules"
```

## 8. 사진 분석 모달과 카드 편집 UI 구현

**파일**
- 생성: `src/components/ImageScheduleAnalysisModal.tsx`
- 생성: `src/components/ImageScheduleAnalysisCard.tsx`
- 수정: `src/components/AddScheduleMenu.tsx`
- 수정: `src/components/ClassDashboard.tsx`
- 수정: `src/index.css`
- 테스트: `src/components/ImageScheduleAnalysisModal.test.tsx`
- 테스트: `src/components/ImageScheduleAnalysisCard.test.tsx`
- 테스트: `src/components/ClassDashboard.test.tsx`

**작업**
1. 기존 플로팅 메뉴에 세 번째 명령 `사진으로 일정 분석`을 추가한다.
2. Genesis 스타일을 유지한 modal에서 파일 선택, 미리보기, 업로드/분석 진행, 오류/재시도, 결과 카드 상태를 구현한다.
3. 카드마다 제목·과목·유형·날짜·상세 내용을 수정할 수 있게 하고, 날짜 경고가 있는 경우 두 action 버튼을 비활성화한다.
4. `내 일정 추가`는 한 카드만 현재 개인 일정 상태와 LocalStorage에 넣고 완료 상태로 바꾼다.
5. `반 일정 제안`은 callable 결과가 성공해야 완료 상태로 바꾸며, 공개 캘린더에는 아무 것도 직접 쓰지 않는다.
6. 데스크톱/모바일에서 긴 제목, 여러 카드, 로딩이 레이아웃을 깨지 않도록 modal 높이와 스크롤을 제한한다.

**검증**
```powershell
pnpm test:run -- src/components/ImageScheduleAnalysisModal.test.tsx src/components/ImageScheduleAnalysisCard.test.tsx src/components/ClassDashboard.test.tsx
```

## 9. 분석 기록과 관리자 원본 보기 구현

**파일**
- 생성: `src/components/ImageAnalysisHistory.tsx`
- 수정: `src/components/admin/ProposalReviewPanel.tsx`
- 수정: `src/hooks/useModerationQueue.ts`
- 수정: `src/services/proposalFirebaseRuntime.ts`
- 테스트: `src/components/ImageAnalysisHistory.test.tsx`
- 테스트: `src/components/admin/AdminPage.test.tsx`

**작업**
1. 소유자 기준 최신 20개 분석 기록을 불러오고 원본 파일, 추출 결과, 만료일, 처리 상태를 표시한다.
2. 관리자 제안 상세에서 `sourceAnalysisId`가 있는 제안만 원본 보기 버튼을 표시한다.
3. 원본은 Firebase Storage SDK로만 불러온다. 공개 다운로드 URL, `<img>`의 영구 URL, 이미지 캐시 키를 Firestore에 저장하지 않는다.
4. 원본이 만료된 경우 관리자 UI는 오류 대신 보관 기간 만료 안내를 보여 준다.

**검증**
```powershell
pnpm test:run -- src/components/ImageAnalysisHistory.test.tsx src/components/admin/AdminPage.test.tsx
```

## 10. App Check, Secret, Firebase Console 배포 준비

**파일**
- 수정: `.env.example` 또는 배포 환경 문서의 App Check 항목
- 수정: `README.md`의 실행/배포 섹션만 필요한 범위로

**작업**
1. Firebase Console에서 Cloud Storage, Cloud Functions, Cloud Scheduler가 사용하는 결제 계정/서비스를 확인한다.
2. reCAPTCHA Enterprise App Check provider를 등록하고, 운영 Web App의 site key를 `VITE_RECAPTCHA_ENTERPRISE_SITE_KEY`에 넣는다.
3. App Check 관측 후 Functions enforcement를 켠다. 개발은 debug token + emulator로만 동작하게 한다.
4. `firebase functions:secrets:set GEMINI_API_KEY`로 secret을 등록하고 값이 shell history/파일/커밋에 남지 않게 한다.
5. Storage CORS가 필요한지 Firebase SDK 업로드 경로에서 실제 확인한다. 필요 시 최소 허용 origin만 설정한다.

**검증**
```powershell
firebase deploy --only firestore:rules,storage,functions
```

## 11. 통합·브라우저 검증과 배포

**파일**
- 수정: `e2e/classmap.spec.ts`
- 필요 시 생성: `e2e/fixtures/schedule-notice.png`

**작업**
1. emulator E2E에서 사진 선택부터 다중 카드 편집, 개인 저장, 반 제안, 관리자 승인 전 비공개를 검증한다.
2. 규칙 emulator에서 소유자·해당 반 관리자·다른 반 관리자·일반 학생의 원본 접근을 검증한다.
3. 소스 코드와 생성된 `dist`에 `GEMINI_API_KEY`, key value, `AIza` 패턴이 없는지 검사한다.
4. 로컬에서 데스크톱과 iPhone 13 해상도 Playwright screenshot을 확인한다.
5. `pnpm verify`, Functions 테스트, Rules 테스트, E2E가 모두 성공한 commit만 Firebase Hosting/Functions에 배포한다.

**검증**
```powershell
pnpm verify
firebase emulators:exec --only auth,firestore,storage,functions "pnpm test:rules"
pnpm test:e2e
rg -n "GEMINI_API_KEY|AIza" src dist functions --glob "!functions/node_modules/**"
firebase deploy --only firestore:rules,storage,functions,hosting
```

## 구현 순서와 커밋 경계

1. `feat: add Firebase Functions and image analysis schemas`
2. `feat: secure image analysis upload and callable workflow`
3. `feat: add image schedule analysis modal`
4. `feat: secure image-analysis records and admin source review`
5. `test: cover photo analysis rules and end-to-end workflow`

각 커밋 직후 관련 단위 테스트를 실행한다. 마지막 커밋 전에는 Firestore/Storage Rules emulator, Functions 테스트, Vite build, Playwright E2E를 모두 다시 실행한다.
