# SchoolMate AI 시스템 아키텍처

## 1. 설계 목표

SchoolMate AI의 중심은 캘린더 자체가 아니라 **안내문 이미지에서 검토 가능한 일정 후보를 만드는 과정**입니다. 따라서 시스템을 다음 네 영역으로 나눕니다.

1. React 프론트엔드: 파일 선택, 진행 상태, 결과 수정·선택, 캘린더 표시
2. FastAPI 백엔드: REST API, 오류 변환, 처리 순서 조정
3. OCR·AI 서비스: 이미지의 글자 읽기와 원문의 구조화를 서로 분리
4. SQLAlchemy 데이터 계층: 분석 문서와 사용자가 확정한 일정 저장

이 분리는 한국어 OCR 공급자나 LLM을 바꾸더라도 화면, Event API, 데이터베이스를 다시 만들지 않기 위한 것입니다.

## 2. 전체 시스템 구조

```mermaid
flowchart LR
    U["학생"] --> F["React + TypeScript"]
    F -->|"multipart 이미지"| DA["POST /api/documents/analyze"]
    F -->|"JSON"| EA["/api/events"]

    subgraph B["FastAPI 백엔드"]
        DA --> IV["파일·이미지 검증"]
        IV --> IP["품질 검사·공급자별 전처리"]
        IP --> OCR["OCRService"]
        OCR --> TXT["OCR 원문"]
        TXT --> LLM["DocumentExtractor"]
        LLM --> PV["Pydantic 검증·정규화"]
        PV --> DS["Document 서비스"]
        EA --> ES["Event 서비스"]
    end

    OCR -.-> OM["Mock OCR"]
    OCR -.-> OT["Tesseract OCR"]
    LLM -.-> AM["Mock AI"]
    LLM -.-> AO["OpenAI"]
    LLM -.-> AG["Gemini"]

    DS --> DB[("SQLite")]
    ES --> DB
    DB -->|"확정 Event 목록"| C["FullCalendar"]
```

실선은 일반 데이터 흐름이고 점선은 환경변수로 선택하는 공급자 구현입니다. 구현 상태와 운영 한계는 [README](../README.md)의 현재 한계를 함께 확인합니다.

## 3. 분석과 저장을 분리한 이유

분석 API가 만든 값은 정답이 아니라 **후보**입니다. OCR은 글자를 틀릴 수 있고 LLM도 날짜 의미를 잘못 구분할 수 있으므로 분석 즉시 캘린더 Event로 저장하지 않습니다.

```mermaid
stateDiagram-v2
    [*] --> Analyzing: 이미지 분석 요청
    Analyzing --> Draft: Document + 후보 JSON 저장
    Draft --> Draft: 학생이 수정·선택
    Draft --> Confirmed: 선택 후보를 Event로 저장
    Confirmed --> Calendar: Event API로 조회
    Draft --> [*]: 저장 없이 종료 가능
```

- `Document`: 업로드·OCR·분석 기록과 후보 JSON을 보관합니다.
- `Event`: 학생이 확인하고 캘린더에 저장한 최종 일정입니다.
- 후보가 Document에 기록되어도 Event가 자동 생성되지는 않습니다.
- 선택 저장은 프론트엔드가 선택된 후보만 `POST /api/events/bulk`로 보냅니다.
- 검토 중 새로고침에 대비한 편집 초안만 브라우저 `sessionStorage`에 잠시 두며, 저장·취소 시 지웁니다. 캘린더의 원본 데이터는 LocalStorage가 아니라 Event API와 DB입니다.

이 구조 덕분에 “AI가 분석했다”와 “학생이 캘린더에 확정했다”를 구분할 수 있습니다.

현재 분석 API는 하나의 HTTP 요청으로 OCR과 AI를 끝냅니다. 업로드 화면의 2~4단계는 이 긴 요청 동안 사용자가 처리 흐름을 이해하도록 프론트엔드 타이머로 표현하며, 5단계는 서버 성공 응답 뒤에만 표시합니다. 실제 서버 단계별 진행률 스트리밍은 후속 작업입니다.

## 4. 요청 하나의 처리 순서

```mermaid
sequenceDiagram
    actor Student as 학생
    participant Web as React
    participant API as FastAPI
    participant Image as 이미지 처리
    participant OCR as OCR 공급자
    participant AI as AI 공급자
    participant DB as SQLite

    Student->>Web: JPG/JPEG/PNG 선택
    Web->>Web: 형식·크기 검사 및 미리보기
    Student->>Web: 분석 시작
    Web->>API: POST /api/documents/analyze (multipart)
    API->>Image: 바이트·MIME·해상도 검사와 전처리
    Image->>OCR: 처리된 이미지
    OCR-->>API: 전체 OCR 원문
    API->>AI: 시스템 규칙 + 신뢰할 수 없는 OCR 원문
    AI-->>API: 문서 정보 + Event 후보 JSON
    API->>API: Pydantic 검증·날짜/시간 정규화
    API->>DB: Document와 후보 JSON 기록
    API-->>Web: Document + 수정 가능한 후보 목록
    Student->>Web: 값 수정 및 저장 후보 선택
    Web->>API: PUT /api/documents/{id} (수정한 문서 정보)
    API->>DB: Document 메타데이터 수정
    Web->>API: POST /api/events/bulk
    API->>DB: 선택한 Event만 저장
    Web->>API: GET /api/events
    API-->>Web: 확정 Event 목록
    Web-->>Student: FullCalendar에 표시
```

## 5. 기능별 책임

### 프론트엔드

| 영역 | 책임 |
|---|---|
| `src/api` | URL 조합, HTTP 요청, 사용자용 오류 변환 |
| `src/types` | Document, 후보 Event, 저장 Event의 TypeScript 계약 |
| `src/features/upload` | 드래그 앤 드롭, 파일 검사, 미리보기 |
| `src/features/analysis` | 문서 정보, OCR 원문, 후보 카드 수정·선택 |
| `src/features/events` | 일정 입력, 상세, 수정·삭제 |
| `src/pages` | 홈·업로드·검토·캘린더·문서 기록 화면 조합 |
| `src/components` | 분석 단계, 경고, 로딩, 오류 같은 공통 UI |

화면 컴포넌트는 직접 서버 URL을 만들지 않고 `src/api` 함수를 사용합니다. 이렇게 하면 API 주소나 오류 처리 방식을 한 곳에서 바꿀 수 있습니다.

### 백엔드

| 영역 | 책임 |
|---|---|
| `app/api` | HTTP 입력·출력, 상태 코드, 서비스 호출 |
| `app/core` | 환경변수, CORS, 업로드 제한 같은 설정 |
| `app/models` | SQLAlchemy 테이블과 관계 |
| `app/schemas` | Pydantic 요청·응답 및 AI 결과 검증 |
| `app/services/documents.py` | 문서 분석 기록 조회·저장·삭제 |
| `app/services/events.py` | Event CRUD와 일괄 저장 |
| `app/services/image_processing.py` | 실제 형식·해상도·픽셀 수 검증과 품질 경고 |
| `app/services/date_normalizer.py` | AI의 날짜·시간을 보수적으로 정규화 |
| `app/services/ocr` | OCR 공통 인터페이스와 공급자 구현 |
| `app/services/ai` | 일정 추출 인터페이스, 프롬프트, Mock·외부 공급자 |
| `app/services/factory.py` | 환경변수 값에 맞는 OCR·AI 구현 선택 |

라우터 안에 OCR과 LLM 구현을 직접 넣지 않습니다. 라우터는 요청을 받고 처리 서비스를 연결하는 얇은 계층입니다.

## 6. 데이터베이스 구조

```mermaid
erDiagram
    DOCUMENT ||--o{ EVENT : "분석 원문에서 확정"

    DOCUMENT {
        int id PK
        string original_file_name
        string stored_file_name
        string document_title
        string document_type
        string organization
        string grade
        string class_name
        text original_text
        string analysis_status
        json warnings
        json analysis_events
        int extracted_event_count
        datetime created_at
        datetime updated_at
    }

    EVENT {
        int id PK
        int document_id FK
        string subject
        string title
        date start_date
        date end_date
        time start_time
        time end_time
        string location
        text materials
        string target
        text description
        text student_action
        text parent_action
        string fee
        string contact
        string reminder_type
        float confidence
        json warnings
        datetime created_at
        datetime updated_at
    }
```

### Document

Document는 분석 이력입니다. `analysis_events`에는 AI가 반환하고 백엔드가 검증한 후보 스냅샷이 JSON으로 들어갑니다. `extracted_event_count`는 후보 개수이고, `saved_event_count`는 연결된 실제 Event 수를 조회할 때 계산합니다.

### Event

Event는 캘린더의 최종 데이터입니다. 직접 추가한 일정은 `document_id=null`일 수 있고, 분석에서 저장한 일정은 원본 Document ID를 가집니다. `reminder_type`은 현재 `none`, `same_day`, `day_before` 중 하나이며 이번 MVP는 설정만 저장하고 알림을 실제 발송하지 않습니다.

Document 분석 기록을 삭제하면 로컬에 보관한 원본 이미지도 삭제합니다. 이미 확정한 Event는 삭제하지 않고 외래 키의 `ON DELETE SET NULL` 정책에 따라 `document_id`만 비웁니다. SQLite 연결 시 외래 키 기능을 명시적으로 켭니다.

### 1:N 관계

한 Document에서 신청 마감, 행사 당일, 준비물 제출처럼 여러 Event가 나올 수 있습니다. 반대로 Event 하나는 최대 하나의 Document에서 왔음을 가리킵니다. 분석 후보 전부가 Event가 되는 것은 아니므로 관계는 “후보 추출”이 아니라 “사용자가 저장한 결과”를 나타냅니다.

## 7. API 경계

기본 접두사는 `/api`입니다.

| 메서드 | 경로 | 역할 |
|---|---|---|
| `POST` | `/api/documents/analyze` | 이미지 검증 → OCR → AI → Document 기록, 후보 반환 |
| `GET` | `/api/documents` | 최근 분석 문서 목록 |
| `GET` | `/api/documents/{id}` | 문서 원문·후보·연결 Event 상세 |
| `POST` | `/api/documents/{id}/reanalyze` | 보관된 원본으로 다시 분석할 수 있을 때 재분석 |
| `DELETE` | `/api/documents/{id}` | 문서 분석 기록 삭제 |
| `GET` | `/api/events` | 날짜·문서·과목 조건으로 확정 Event 조회 |
| `GET` | `/api/events/{id}` | Event 상세 조회 |
| `POST` | `/api/events` | Event 한 건 직접 생성 |
| `POST` | `/api/events/bulk` | 검토 화면에서 선택한 Event 일괄 생성 |
| `PUT` | `/api/events/{id}` | Event 수정 |
| `DELETE` | `/api/events/{id}` | Event 삭제 |

실제 요청·응답 계약은 실행 중인 `http://localhost:8000/docs`가 최종 기준입니다. 프론트엔드 타입은 백엔드 Pydantic 스키마와 함께 변경해야 합니다.

초기 버전의 `/api/uploads`와 `/api/assignments` 경로는 기존 기능 보호를 위해 호환용으로 남아 있습니다. 새 화면과 새 개발은 Document/Event API를 사용합니다.

## 8. OCR과 LLM을 분리한 이유

| 구분 | OCR | LLM 일정 추출 |
|---|---|---|
| 입력 | 이미지 바이트 | OCR 원문 문자열 |
| 출력 | 원문 텍스트 | Document 정보와 Event 후보 JSON |
| 주요 오류 | 흐림, 회전, 작은 글씨, 표 읽기 순서 | 날짜 의미 혼동, 문맥 추론, JSON 형식 오류 |
| 교체 기준 | 한국어 인식률, 비용, 속도 | 구조화 정확도, 비용, 개인정보 정책 |

둘을 분리하면 OCR만 CLOVA로 바꾸거나 LLM만 OpenAI에서 Gemini로 바꿀 수 있습니다. 또한 “글자를 잘못 읽었는지”와 “읽은 글을 잘못 해석했는지”를 따로 진단할 수 있습니다.

## 9. 설정과 공급자 선택

`backend/app/core/config.py`가 `.env`를 읽고 `backend/app/services/factory.py`가 구현을 선택합니다.

```text
OCR_PROVIDER=mock       -> Mock OCR
OCR_PROVIDER=tesseract  -> 로컬 Tesseract 구현(설치된 경우)

ENABLE_MOCK_AI=true     -> Mock 문서 분석(명시적으로 켠 경우만)
AI_PROVIDER=openai      -> OpenAI 구현
AI_PROVIDER=gemini      -> Gemini 구현
```

공급자별 입력과 출력은 공통 Pydantic 형식으로 맞춥니다. API 키나 외부 서비스 오류를 숨긴 채 성공한 척하지 않으며, 사용자가 이해할 수 있는 오류로 변환합니다. 지원하지 않는 공급자 이름도 시작 또는 요청 시 명확히 실패해야 합니다.

## 10. 이미지 처리 경계

이미지 처리 계층은 다음을 담당합니다.

- 확장자만 믿지 않고 MIME과 실제 이미지 디코딩을 확인
- 파일 크기와 픽셀 수 제한
- 최소 해상도 검사
- EXIF 방향을 반영한 크기·품질 확인
- 낮은 해상도나 품질 문제를 경고로 전달
- 안전한 서버 파일명 생성과 업로드 디렉터리 분리

공통 이미지 검증은 원본을 새 이미지로 재인코딩하지 않습니다. Tesseract 공급자가 OCR 직전에 EXIF 방향 반영, 흑백 변환, 자동 대비, 작은 이미지 확대와 선명도 보강을 수행합니다. Mock OCR은 이미지 검증 뒤 예시 원문을 반환합니다.

전처리는 OCR 정확도를 보조하지만 글자를 복구하는 마법이 아닙니다. 흐림, 그림자, 접힌 종이, 복잡한 표는 여전히 사용자 확인이 필요합니다.

## 11. 오류 처리 원칙

1. 브라우저가 빠르게 형식·크기를 검사해 불필요한 전송을 줄입니다.
2. 서버가 같은 검사를 다시 수행해 조작된 요청을 막습니다.
3. OCR 빈 결과, 짧은 원문, AI 형식 오류를 단계별로 구분합니다.
4. Pydantic 검증 실패는 내부 스택 대신 안전한 메시지로 바꿉니다.
5. DB 작업은 실패 시 롤백해 일부만 저장되는 상태를 피합니다.
6. API 키, 로컬 경로, 외부 공급자의 전체 응답을 사용자 화면에 노출하지 않습니다.

## 12. 확장 가능한 이유

- 공급자 인터페이스: Google Vision·CLOVA OCR을 추가해도 Document API 계약을 유지할 수 있습니다.
- Document/Event 분리: 재분석 이력, 승인 상태, 원본 비교 기능을 Event CRUD와 독립적으로 확장할 수 있습니다.
- 기능별 프론트 구조: 게시판, 검색, 공부 도구를 별도 feature와 route로 추가할 수 있습니다.
- SQLAlchemy 설정 분리: `DATABASE_URL`과 드라이버를 바꾸고 마이그레이션을 추가해 PostgreSQL로 옮길 수 있습니다.
- 알림 설정 분리: 현재 저장된 `reminder_type`을 향후 웹 푸시·이메일 작업 큐가 읽을 수 있습니다.

## 13. 운영 전 추가해야 할 것

- 실제 한국어 OCR 공급자 연결과 문서 유형별 정확도 평가
- 원본 이미지 보관·삭제·암호화 정책
- 사용자 로그인과 Document/Event 소유권 검사
- Alembic DB 마이그레이션
- 요청 속도 제한, 악성 파일 검사, 감사 로그
- 외부 API 재시도·타임아웃·비용 제한·관측성
- 백그라운드 분석 작업과 실제 진행률 전달
- 웹 푸시 또는 이메일 알림 발송기
- 개인정보 동의, 보존 기간, 학교 정책 검토
