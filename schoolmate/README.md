# SchoolMate AI

SchoolMate AI는 학생이 가정통신문, 수행평가 안내표, 시험 일정표 같은 이미지를 올리면 OCR과 AI가 일정 후보를 정리하고, 학생이 확인한 내용만 캘린더에 저장하는 웹서비스입니다.

> 이미지 업로드 → 글자 인식 → 여러 일정 추출 → 학생 검토·수정 → 선택 저장 → 캘린더 표시

이 프로젝트의 핵심 안전 원칙은 **AI 결과를 자동으로 캘린더에 저장하지 않는 것**입니다. 분석 기록인 `Document`와 사용자가 확정한 `Event`를 분리합니다.

## 현재 구현된 기능

- JPG/JPEG/PNG 드래그 앤 드롭, 파일 변경·삭제, 이미지 미리보기
- 프론트엔드와 백엔드의 파일 형식·MIME·용량 검사
- 실제 이미지 시그니처, 최소 해상도, 최대 픽셀 수 검사
- EXIF 방향 확인, 대비·흐림 품질 경고와 Tesseract용 기본 전처리
- Mock OCR과 Mock AI를 통한 API 키 없는 전체 시연 흐름
- 선택 가능한 로컬 Tesseract OCR 구현
- OpenAI·Gemini 문서 분석 공급자 구현과 공통 인터페이스
- 문서 정보와 여러 Event 후보의 구조화된 JSON
- 날짜·시간 정규화, Pydantic 검증, 신뢰도·경고 표시
- 문서 정보와 후보 일정 수정, OCR 원문 접기·복사
- 선택한 일정만 저장 또는 전체 일정 저장
- `Document 1:N Event` 데이터 모델과 SQLite 저장
- 문서 분석 기록 목록·상세·재분석·삭제
- Event 생성·조회·수정·삭제와 일괄 생성 API
- FullCalendar 월간 캘린더와 다가오는 일정
- 알림 없음·당일·하루 전 설정 저장
- 모바일·PC 반응형 UI와 로딩·빈 결과·사용자용 오류 메시지

## 핵심 데이터 원칙

```mermaid
flowchart LR
    I["업로드 이미지"] --> D["Document 분석 기록"]
    D --> C1["후보 Event 1"]
    D --> C2["후보 Event 2"]
    C1 -->|"학생이 선택·수정"| E1["저장된 Event"]
    C2 -.->|"선택하지 않음"| X["캘린더에 저장 안 됨"]
    E1 --> CAL["FullCalendar"]
```

분석 성공 시 원본 파일, OCR 원문, 문서 정보, 검증된 후보 스냅샷이 Document에 기록됩니다. 그러나 캘린더 Event는 검토 화면에서 사용자가 저장 버튼을 눌러야 생성됩니다.

## 기술 스택

| 영역 | 기술 | 역할 |
|---|---|---|
| 프론트엔드 | React 18, TypeScript, Vite, React Router | 화면, 상태, 라우팅 |
| 캘린더 | FullCalendar | 월간 일정 표시 |
| 백엔드 | Python, FastAPI | REST API와 처리 흐름 |
| 검증 | Pydantic | API·AI 결과 형식 검사 |
| 데이터 | SQLAlchemy, SQLite | Document와 Event 영속 저장 |
| 이미지 | Pillow | 이미지 해석·품질 검사·기본 전처리 |
| OCR | Mock, 선택형 Tesseract | 이미지의 전체 원문 추출 |
| LLM | Mock, OpenAI, Gemini | 원문에서 문서·일정 JSON 추출 |
| 테스트 | pytest | 백엔드 API와 서비스 검증 |

## 프로젝트 구조

```text
.
├─ frontend/
│  ├─ src/
│  │  ├─ api/                 # Document/Event HTTP 요청
│  │  ├─ components/          # 분석 단계, 경고, 오류 등 공통 UI
│  │  ├─ features/
│  │  │  ├─ upload/           # 드래그 앤 드롭과 파일 검사
│  │  │  ├─ analysis/         # 문서 정보, 후보 카드, OCR 원문
│  │  │  ├─ documents/        # 분석 기록 UI
│  │  │  └─ events/           # Event 입력·상세 UI
│  │  ├─ pages/               # 홈, 업로드, 검토, 캘린더, 문서 기록
│  │  ├─ types/               # TypeScript API 타입
│  │  ├─ utils/               # 초안 보존과 표시 유틸리티
│  │  ├─ App.tsx
│  │  └─ main.tsx
│  ├─ .env.example
│  └─ package.json
├─ backend/
│  ├─ app/
│  │  ├─ api/                 # /api/documents, /api/events 라우터
│  │  ├─ core/                # 환경변수와 앱 설정
│  │  ├─ db/                  # SQLAlchemy 엔진과 세션
│  │  ├─ models/              # Document, Event 테이블
│  │  ├─ schemas/             # Pydantic 요청·응답·AI 결과
│  │  ├─ services/
│  │  │  ├─ ai/               # 프롬프트와 Mock/OpenAI/Gemini
│  │  │  ├─ ocr/              # Mock/Tesseract OCR
│  │  │  ├─ documents.py      # 분석 기록과 전체 처리 흐름
│  │  │  ├─ events.py         # Event CRUD·일괄 저장
│  │  │  ├─ image_processing.py
│  │  │  ├─ date_normalizer.py
│  │  │  └─ factory.py        # 환경변수에 따른 공급자 선택
│  │  └─ main.py
│  ├─ tests/
│  ├─ .env.example
│  ├─ requirements-ocr.txt   # Tesseract 선택 의존성
│  └─ requirements.txt
└─ docs/
   ├─ architecture.md
   ├─ how-it-works.md
   ├─ ai-analysis.md
   ├─ team-guide.md
   ├─ demo-script.md
   └─ manual-test-checklist.md
```

초기 프로젝트의 Assignment 중심 구조는 일반 학교 문서와 여러 일정을 충분히 표현하기 어려워 `Document`와 `Event`로 확장했습니다. 화면/API/서비스/모델을 기능별로 나누되, 고등학생 팀이 따라가기 어렵게 만드는 과도한 패턴은 사용하지 않았습니다.

## 설치 전 준비

- Python 3.11 이상
- Node.js 20 이상과 pnpm 또는 npm
- Windows PowerShell 기준 명령을 사용할 터미널 두 개

Mock 모드에는 외부 API 키가 필요 없습니다. Tesseract 모드만 별도 Tesseract 프로그램과 한국어 언어 데이터가 필요합니다.

## 빠른 실행

프론트엔드와 백엔드를 **서로 다른 터미널에서 모두 실행**해야 웹이 작동합니다.

### 1. 백엔드

프로젝트 루트에서 실행합니다.

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
Copy-Item .env.example .env
python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

정상 확인:

- API: [http://127.0.0.1:8000](http://127.0.0.1:8000)
- Swagger API 문서: [http://127.0.0.1:8000/docs](http://127.0.0.1:8000/docs)
- 상태 확인: [http://127.0.0.1:8000/api/health](http://127.0.0.1:8000/api/health)

최초 실행 시 SQLite DB와 업로드 디렉터리가 백엔드 설정에 따라 생성됩니다.

PowerShell 실행 정책 때문에 가상환경 활성화가 막히면 활성화 명령 없이 다음처럼 가상환경의 Python을 직접 사용할 수 있습니다.

```powershell
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

### 2. 프론트엔드

새 PowerShell 창을 열고 프로젝트 루트에서 실행합니다.

```powershell
cd frontend
Copy-Item .env.example .env
corepack enable
pnpm install
pnpm dev
```

브라우저에서 [http://localhost:5173](http://localhost:5173)을 엽니다.

저장소에는 `pnpm-lock.yaml`이 있어 pnpm을 권장합니다. pnpm을 사용하지 않는 팀은 `npm install`, `npm run dev`로도 실행할 수 있지만 한 PR 안에서 패키지 관리자를 섞거나 여러 잠금 파일을 함께 갱신하지 마세요.

### 주소가 열리지 않을 때

1. 백엔드 터미널과 프론트엔드 터미널이 모두 종료되지 않았는지 확인합니다.
2. 프론트엔드 터미널이 표시한 실제 `Local` 주소를 엽니다. 포트가 사용 중이면 `5174`처럼 달라질 수 있습니다.
3. `http://localhost:5173`의 `http`와 포트 번호를 확인합니다.
4. API 문서는 웹 화면과 다른 `http://127.0.0.1:8000/docs`입니다.
5. 프론트엔드 `.env`의 API 주소와 백엔드 포트가 같은지 확인합니다.
6. `.env`를 바꿨다면 해당 서버를 종료하고 다시 실행합니다.

## 환경변수

`backend/.env.example`을 `backend/.env`로 복사해 사용합니다. `.env`는 Git에 올리지 않습니다.

| 변수 | 기본값 | 설명 |
|---|---|---|
| `APP_ENV` | `development` | 실행 환경 이름 |
| `DATABASE_URL` | `sqlite:///./schoolmate.db` | SQLAlchemy DB 주소 |
| `OCR_PROVIDER` | `mock` | `mock` 또는 `tesseract` |
| `AI_PROVIDER` | `mock` | `mock`, `openai`, `gemini` |
| `OPENAI_API_KEY` | 빈 값 | OpenAI 모드의 비밀키 |
| `GEMINI_API_KEY` | 빈 값 | Gemini 모드의 비밀키 |
| `OPENAI_MODEL` | 코드 예시값 | 사용할 OpenAI 모델 ID |
| `GEMINI_MODEL` | 코드 예시값 | 사용할 Gemini 모델 ID |
| `CORS_ORIGINS` | `http://localhost:5173` | 허용 프론트엔드 주소, 쉼표 구분 |
| `MAX_UPLOAD_SIZE_MB` | `10` | 최대 업로드 MB |
| `MIN_IMAGE_WIDTH` | `200` | 최소 이미지 너비 |
| `MIN_IMAGE_HEIGHT` | `200` | 최소 이미지 높이 |
| `MAX_IMAGE_PIXELS` | `40000000` | 압축 폭탄 방어용 최대 픽셀 수 |
| `UPLOAD_DIR` | `./uploads` | 재분석용 원본 이미지 디렉터리 |
| `OCR_MIN_TEXT_LENGTH` | `10` | 너무 짧은 OCR을 실패로 볼 기준 |
| `PROVIDER_TIMEOUT_SECONDS` | `45` | 외부 OCR/LLM 요청 제한 시간 |
| `TESSERACT_COMMAND` | 빈 값 | Tesseract 실행 파일 경로 |
| `TESSERACT_LANGUAGE` | `kor+eng` | OCR 언어 데이터 |

프론트엔드는 다음 변수 하나를 사용합니다.

```env
VITE_API_BASE_URL=http://localhost:8000/api
```

`VITE_`로 시작하는 값은 브라우저 번들에 포함될 수 있으므로 비밀키를 넣으면 안 됩니다.

## Mock 모드

기본 설정은 실제 Gemini 이미지 분석이며, API 키가 없으면 성공한 척하지 않고 오류를 반환합니다. Mock은 반드시 아래처럼 명시적으로 켜야 합니다.

```env
OCR_PROVIDER=mock
AI_PROVIDER=mock
ENABLE_MOCK_AI=true
```

Mock 모드에서도 브라우저에 데이터를 하드코딩하지 않습니다.

1. 실제 이미지가 `POST /api/documents/analyze`로 전송됩니다.
2. 서버가 확장자, MIME, 실제 이미지 내용, 용량과 해상도를 검사합니다.
3. Mock OCR이 오늘 기준 미래 날짜가 들어 있는 전체 원문을 반환합니다.
4. Mock AI가 신청 마감과 체험학습 당일의 두 Event 후보를 반환합니다.
5. Pydantic 검증 후 Document가 SQLite에 저장됩니다.
6. 사용자가 수정·선택한 Event만 실제 Event API로 저장됩니다.

Mock 날짜는 실행 날짜 기준으로 계산되므로 발표일에도 다가오는 일정으로 보입니다. Mock 데이터 위치는 다음과 같습니다.

- OCR 원문: `backend/app/services/ocr/mock_data.py`
- 문서·Event 후보: `backend/app/services/ai/mock_data.py`

## 실제 Tesseract OCR 사용

Tesseract는 로컬에서 실행할 수 있지만 Python 패키지만 설치해서는 부족합니다.

1. 운영체제에 Tesseract OCR 프로그램을 설치합니다.
2. 한국어 `kor.traineddata`와 영어 언어 데이터를 설치합니다.
3. Tesseract용 선택 요구사항을 설치합니다.
4. `.env`를 설정하고 백엔드를 재시작합니다.

```env
OCR_PROVIDER=tesseract
TESSERACT_COMMAND=C:\Program Files\Tesseract-OCR\tesseract.exe
TESSERACT_LANGUAGE=kor+eng
AI_PROVIDER=mock
```

```powershell
cd backend
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements-ocr.txt
```

Tesseract 구현은 EXIF 방향 반영, 흑백 변환, 자동 대비, 작은 이미지 확대, 선명도 보강 후 `--psm 6`으로 원문을 읽습니다. 복잡한 표나 다단 안내문에는 다른 PSM이나 클라우드 OCR이 더 적합할 수 있습니다.

Google Cloud Vision과 Naver CLOVA OCR은 확장 후보이며 **현재 이 저장소에 운영 공급자 구현과 자격 증명 설정이 포함되어 있지 않습니다**.

## 실제 OpenAI 또는 Gemini 사용

OCR은 이미 준비되어 있어야 합니다. 예를 들어 로컬 Tesseract + OpenAI 조합:

```env
OCR_PROVIDER=tesseract
AI_PROVIDER=openai
OPENAI_API_KEY=발급받은_키
OPENAI_MODEL=사용할_모델_ID
```

Gemini 조합:

```env
OCR_PROVIDER=tesseract
AI_PROVIDER=gemini
GEMINI_API_KEY=your-gemini-api-key
GEMINI_MODEL=사용할_모델_ID
```

변경 후 백엔드를 재시작합니다. 외부 공급자 코드는 다음 위치에 있습니다.

- 공통 인터페이스: `backend/app/services/ai/base.py`
- 시스템 프롬프트: `backend/app/services/ai/prompt.py`
- OpenAI·Gemini HTTP 연결: `backend/app/services/ai/providers.py`
- 공급자 선택: `backend/app/services/factory.py`
- 응답 정규화: `backend/app/services/date_normalizer.py`
- Pydantic 검증: `backend/app/schemas/document.py`, `backend/app/schemas/event.py`

실제 이미지 분석은 OCR 텍스트만 보내지 않고 업로드한 이미지 바이트를 OpenAI data URL 또는 Gemini inline_data에 포함해 전달합니다. `AI_PROVIDER`를 실제 공급자로 설정하고 키를 비워 두면 성공한 것처럼 Mock 결과를 돌려주지 않고 “AI API 키가 설정되지 않았습니다” 오류를 반환합니다. Mock을 사용하려면 `ENABLE_MOCK_AI=true`을 명시해야 하며, 화면에도 경고 배지가 표시됩니다.

외부 API의 모델 ID와 엔드포인트는 시간이 지나면 바뀔 수 있습니다. 실제 연결 전에 해당 공급자의 최신 공식 문서, 요금, 개인정보 처리 조건을 확인하세요. 이 작업 환경에서는 유료 키로 실제 학교 문서 정확도를 검증하지 않았습니다.

## REST API

기본 주소는 `http://localhost:8000/api`입니다.

| 메서드 | 경로 | 설명 |
|---|---|---|
| `POST` | `/documents/analyze` | 이미지 분석, Document 기록과 후보 반환 |
| `GET` | `/documents` | 분석 기록 목록 |
| `GET` | `/documents/{id}` | OCR 원문, 후보, 저장 Event 상세 |
| `PUT` | `/documents/{id}` | 사용자가 수정한 문서 정보 저장 |
| `POST` | `/documents/{id}/reanalyze` | 보관된 원본 이미지 다시 분석 |
| `DELETE` | `/documents/{id}` | 분석 기록과 원본 이미지 삭제 |
| `GET` | `/events` | 확정 Event 목록, 날짜·문서·과목 필터 |
| `GET` | `/events/{id}` | Event 상세 |
| `POST` | `/events` | Event 한 건 생성 |
| `POST` | `/events/bulk` | 선택한 Event 여러 건을 한 트랜잭션으로 생성 |
| `PUT` | `/events/{id}` | Event 수정 |
| `DELETE` | `/events/{id}` | Event 삭제 |

정확한 요청·응답 필드와 직접 실행은 [Swagger UI](http://127.0.0.1:8000/docs)를 사용합니다.

Document를 삭제해도 학생이 이미 확정한 Event는 삭제하지 않습니다. 해당 Event의 `document_id`만 `null`이 되어 캘린더 일정은 유지됩니다. 초기 버전의 `/api/uploads/*`, `/api/assignments/*`는 기존 기능을 깨뜨리지 않기 위한 호환 경로이며, 새 프론트엔드는 `/api/documents/*`, `/api/events/*`만 사용합니다.

## 테스트와 빌드

### 백엔드 자동 테스트

가상환경을 활성화한 뒤 실행합니다.

```powershell
cd backend
python -m pytest -q
```

테스트는 정상·비정상 이미지, 크기 제한, Mock OCR/AI, 잘못된 AI JSON, 여러 후보, 날짜 없음, Document 1:N Event와 Event CRUD를 확인합니다.

현재 구현 시점의 검증 결과는 `29 passed`입니다. 이후 코드를 바꿨다면 이 숫자를 믿기보다 위 명령을 다시 실행하세요.

### 프론트엔드 타입 검사와 배포 빌드

```powershell
cd frontend
pnpm build
```

현재 구현 시점에 TypeScript 검사와 Vite 빌드가 성공했습니다. FullCalendar가 포함된 단일 JavaScript 청크가 약 507kB라 Vite의 크기 경고는 남지만 빌드 실패는 아닙니다. 운영 최적화 단계에서 화면 단위 코드 분할을 적용할 수 있습니다. 프론트엔드 자동 테스트는 아직 없으므로 아래 수동 체크리스트를 함께 수행해야 합니다.

### 수동 전체 흐름

[수동 테스트 체크리스트](docs/manual-test-checklist.md)에 따라 업로드, 단계 표시, 수정, 일부 저장, 캘린더, 새로고침, CRUD, 모바일 화면과 서버 오류를 확인합니다.

## 주요 코드 위치

| 기능 | 파일 |
|---|---|
| 이미지 선택·미리보기 | `frontend/src/features/upload/UploadDropzone.tsx`, `frontend/src/pages/UploadPage.tsx` |
| 분석 API 요청 | `frontend/src/api/documents.ts` |
| 분석 진행 단계 | `frontend/src/components/AnalysisSteps.tsx` |
| 결과 수정·선택 저장 | `frontend/src/pages/ReviewPage.tsx`, `frontend/src/features/analysis` |
| 캘린더 | `frontend/src/pages/CalendarPage.tsx` |
| 이미지 검증·품질 경고 | `backend/app/services/image_processing.py` |
| OCR | `backend/app/services/ocr` |
| LLM 프롬프트 | `backend/app/services/ai/prompt.py` |
| 날짜 정규화 | `backend/app/services/date_normalizer.py` |
| Document 분석 흐름 | `backend/app/services/documents.py` |
| Event 저장 | `backend/app/services/events.py` |
| DB 모델 | `backend/app/models/document.py`, `backend/app/models/event.py` |
| 환경변수 | `backend/app/core/config.py`, 두 `.env.example` |
| 테스트 | `backend/tests` |

## 현재 한계

- 실제 OpenAI·Gemini 이미지 요청은 API 키가 없어 이 환경에서 외부 종단 간 검증하지 못했습니다. 요청 형식과 이미지 바이트 포함 여부는 자동 테스트로 검증했습니다.
- Tesseract 코드는 있지만 운영체제 프로그램과 한국어 언어 데이터 설치가 별도로 필요하며, 이번 환경에서는 실제 실행 파일로 종단 간 연결을 검증하지 못했습니다.
- Google Vision·Naver CLOVA OCR 공급자는 아직 구현되지 않았습니다.
- OpenAI·Gemini 연결 코드는 있지만 실제 유료 키·최신 모델·실제 학교 문서로 정확도를 검증하지 않았습니다.
- 현재 한 번에 이미지 한 장을 분석합니다. 여러 페이지 문서 묶음은 후속 기능입니다.
- 기본 전처리는 방향·흑백·대비·확대·선명도 보조 수준입니다. 자동 기울기 보정, 표 셀 복원, OCR 좌표 연결은 없습니다.
- 분석 단계 UI는 단일 HTTP 요청 동안 사용자가 흐름을 이해하도록 보여 주는 단계이며, 백엔드의 실시간 진행 이벤트를 스트리밍하는 구조는 아닙니다.
- 재분석을 위해 원본 이미지가 로컬 업로드 폴더에 저장됩니다. 운영 전 암호화, 접근 제어, 자동 삭제 기한이 필요합니다.
- 사용자 계정과 문서·Event 소유권이 없습니다.
- 알림 종류는 DB에 저장하지만 웹 푸시·이메일을 실제 발송하지 않습니다.
- SQLite 테이블은 개발 편의를 위해 생성되며 Alembic 마이그레이션은 아직 없습니다.
- `APP_ENV`는 현재 환경 이름을 담는 설정이며 운영 보안 정책을 자동 적용하는 스위치는 아닙니다.
- 로그인, 요청 속도 제한, 악성코드 검사, 운영 감사 로그, 백그라운드 작업 큐가 없습니다.
- 신뢰도는 모델의 참고값이며 실제 정확도 비율을 보증하지 않습니다.

## 다음 개발 단계

1. 개인정보를 제거한 한국어 학교 문서 정답 데이터셋 만들기
2. CLOVA 또는 Google Vision OCR 공급자 추가와 Tesseract 비교 평가
3. 문서 작성일·근거 문장과 연결된 날짜 검증 강화
4. 다중 이미지·PDF·표 셀 및 OCR 좌표 처리
5. 사용자 로그인, 문서 소유권, 원본 자동 삭제 정책
6. Alembic과 PostgreSQL 전환
7. 백그라운드 분석 작업과 서버 실제 진행률 전달
8. 웹 푸시·이메일 알림 발송
9. 프론트엔드 자동 테스트와 접근성 테스트
10. 게시판·댓글·검색·공부 도구를 독립 feature/API로 추가

## 문서

- [시스템 구조](docs/architecture.md)
- [이미지가 일정이 되는 전체 원리](docs/how-it-works.md)
- [OCR·AI 분석, 날짜와 보안 규칙](docs/ai-analysis.md)
- [5명 팀 협업 가이드](docs/team-guide.md)
- [해커톤 발표 시연 대본](docs/demo-script.md)
- [수동 테스트 체크리스트](docs/manual-test-checklist.md)
