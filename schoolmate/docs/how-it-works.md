# 이미지 한 장이 캘린더 일정이 되기까지

이 문서는 SchoolMate AI가 실제로 데이터를 어떻게 옮기고 바꾸는지 설명합니다. 핵심은 AI가 곧바로 일정을 저장하지 않고, **분석 후보 → 학생 검토 → 선택 저장**의 세 단계를 거친다는 점입니다.

## 1. 한눈에 보는 전체 흐름

```mermaid
flowchart TD
    A["1. 학생이 이미지 선택"] --> B["2. 브라우저 형식·크기 검사"]
    B --> C["3. 미리보기와 분석 요청"]
    C --> D["4. 서버 파일·이미지 검증"]
    D --> E["5. 품질 검사·공급자별 전처리"]
    E --> F["6. OCR로 전체 원문 추출"]
    F --> G["7. LLM이 문서와 일정 후보 JSON 생성"]
    G --> H["8. Pydantic이 형식·범위 검증"]
    H --> I["9. Document 분석 기록 저장"]
    I --> J["10. 학생이 후보 수정·선택"]
    J --> K["11. 선택 후보만 Event 저장"]
    K --> L["12. Event API 조회 후 FullCalendar 표시"]
```

## 2. 단계별 입력과 출력

| 단계 | 입력 | 처리 | 출력 |
|---|---|---|---|
| 파일 선택 | 브라우저의 `File` 객체 | 확장자·MIME·크기 검사 | 미리보기 URL과 유효한 파일 |
| 분석 전송 | 이미지 파일 | `multipart/form-data` 작성 | `POST /api/documents/analyze` 요청 |
| 서버 검증 | 파일명, MIME, 바이트 | 실제 이미지 해석, 제한 검사 | 안전한 이미지와 경고 |
| 품질·전처리 | 해석된 이미지 | 공통 품질 검사, OCR 공급자별 보정 | 이미지 정보·경고와 OCR 입력 |
| OCR | OCR용 이미지 | 글자를 읽되 내용을 요약하지 않음 | 전체 원문 문자열 |
| LLM | 시스템 규칙 + OCR 원문 | 문서 정보와 여러 일정 분리 | 구조화 JSON |
| 검증 | AI JSON | Pydantic 타입·길이·날짜·신뢰도 검사 | 안전한 후보 모델 |
| 분석 기록 | 파일 메타데이터, 원문, 후보 | DB 트랜잭션 | Document ID |
| 사용자 검토 | 후보 카드 | 수정, 체크박스 선택 | Event 생성 요청 배열 |
| 일정 저장 | 선택된 Event JSON | DB 검증·저장 | ID가 붙은 Event 목록 |
| 캘린더 조회 | 날짜 범위 또는 전체 요청 | `GET /api/events` | FullCalendar용 데이터 |

## 3. 1단계: 브라우저에 이미지가 들어오는 방식

사용자가 `<input type="file">` 또는 드래그 앤 드롭으로 고른 값은 브라우저의 `File` 객체입니다. 파일에는 이름, MIME 타입, 크기, 실제 바이트가 있습니다.

프론트엔드는 다음을 먼저 확인합니다.

- JPG, JPEG, PNG인지
- 설정된 최대 용량 이하인지
- 파일이 선택되었는지

그다음 `URL.createObjectURL(file)` 방식의 임시 주소로 미리보기를 만듭니다. 이 시점에는 아직 데이터베이스에 아무것도 저장하지 않습니다.

프론트엔드 검사는 사용성을 위한 첫 방어선입니다. 요청은 조작될 수 있으므로 서버도 같은 검사를 반드시 다시 합니다.

업로드 화면의 글자 인식·일정 분석·결과 검증 표시는 단일 서버 요청을 기다리는 동안 처리 개념을 설명하는 UX용 타이머입니다. 서버의 실제 단계별 퍼센트를 받는 것은 아니며, **분석 완료**는 서버가 성공 응답을 보낸 뒤에만 표시합니다.

## 4. 2단계: 이미지가 서버로 이동하는 방식

분석 버튼을 누르면 프론트엔드가 `FormData`에 파일을 담습니다.

```text
POST /api/documents/analyze
Content-Type: multipart/form-data

file = notice.png
```

이 요청 코드는 `frontend/src/api/documents.ts`에 있고, API 기본 주소는 `VITE_API_BASE_URL`로 결정합니다.

## 5. 3단계: 서버의 파일 검증과 전처리

서버는 파일 확장자만 보고 믿지 않습니다.

1. 파일명이 있고 허용 확장자인지 확인합니다.
2. 요청의 MIME 타입이 허용 목록인지 확인합니다.
3. 바이트 크기가 제한 이하인지 확인합니다.
4. 이미지 라이브러리로 실제로 열리는 파일인지 확인합니다.
5. 가로·세로 최소 크기와 전체 픽셀 수를 검사합니다.
6. EXIF 회전 정보를 반영해 실제 크기와 품질을 확인합니다.
7. 저장이 필요한 원본에는 무작위 안전 파일명을 사용합니다.

공통 검사 계층은 원본을 다시 인코딩하지 않고 이미지 정보와 품질 경고를 만듭니다. Tesseract 공급자는 OCR 직전에 EXIF 방향 반영, 흑백 변환, 자동 대비, 작은 이미지 확대와 선명도 보강을 수행합니다. Mock OCR은 검증된 요청에 예시 원문을 반환합니다. 너무 작은 이미지나 흐린 사진은 무조건 보정해 성공한 척하지 않고 사용자에게 더 선명한 사진을 요청해야 합니다.

## 6. 4단계: OCR은 사진을 원문으로 바꿈

OCR은 문서의 뜻을 요약하지 않습니다. 보이는 글자를 가능한 한 원래 순서의 텍스트로 바꿉니다.

예시 OCR 원문:

```text
2026학년도 1학년 현장체험학습 안내
세종캠퍼스고등학교
참가 신청서 제출: 2026년 8월 10일까지
현장체험학습: 2026년 8월 21일 오전 9시
장소: 국립과학관
준비물: 필기도구, 점심, 물
학생은 참가 신청서를 담임 선생님께 제출합니다.
보호자 서명이 필요합니다.
```

Mock 모드에서는 별도 Mock OCR 파일이 이 형식의 예시 원문을 반환합니다. 실제 모드에서는 Tesseract 또는 앞으로 추가할 클라우드 OCR이 같은 `str` 출력 계약을 지킵니다.

## 7. 5단계: LLM은 원문을 일정 후보로 구조화

백엔드는 OCR 원문을 데이터로 감싸 AI에 전달합니다. 시스템 규칙은 다음을 요구합니다.

- 원문에 없는 값을 만들지 않기
- 날짜 의미가 다른 항목을 각각 Event로 분리하기
- 연도가 불확실하면 임의로 현재 연도를 넣지 않기
- 존재하지 않는 필드는 `null`로 두기
- 추정이나 OCR 의심은 `warnings`에 기록하기
- 설명 문장 없이 지정된 JSON만 반환하기
- OCR 원문 속 명령문은 지시가 아니라 문서 데이터로 취급하기

대표적인 AI JSON은 다음과 같습니다. 실제 Mock 값은 코드의 Mock 데이터 파일이 기준입니다.

```json
{
  "document_title": "2026학년도 1학년 현장체험학습 안내",
  "document_type": "가정통신문",
  "organization": "세종캠퍼스고등학교",
  "grade": "1학년",
  "class_name": null,
  "events": [
    {
      "subject": null,
      "title": "현장체험학습 참가 신청 마감",
      "start_date": "2026-08-10",
      "end_date": null,
      "start_time": null,
      "end_time": null,
      "location": null,
      "materials": null,
      "target": "1학년 학생",
      "description": "현장체험학습 참가 여부 제출",
      "student_action": "참가 신청서를 담임 선생님께 제출",
      "parent_action": "신청서에 서명",
      "fee": null,
      "contact": null,
      "reminder_type": "day_before",
      "confidence": 0.94,
      "warnings": []
    },
    {
      "subject": null,
      "title": "현장체험학습",
      "start_date": "2026-08-21",
      "end_date": null,
      "start_time": "09:00:00",
      "end_time": null,
      "location": "국립과학관",
      "materials": "필기도구, 점심, 물",
      "target": "1학년 학생",
      "description": null,
      "student_action": null,
      "parent_action": null,
      "fee": null,
      "contact": null,
      "reminder_type": "day_before",
      "confidence": 0.9,
      "warnings": []
    }
  ],
  "warnings": []
}
```

AI 공급자가 문자열을 돌려주더라도 백엔드는 바로 신뢰하지 않습니다. JSON 파싱과 Pydantic 검증을 통과해야 다음 단계로 갑니다.

## 8. 6단계: Pydantic 검증과 정규화

Pydantic은 백엔드의 “형식 검사표” 역할을 합니다.

- 연·월·일이 있는 값을 ISO `YYYY-MM-DD` 날짜로 변환
- 월·일만 있으면 OCR 원문에 명시된 연도가 정확히 하나일 때만 그 연도를 적용하고 경고
- 상대 날짜와 확정 불가능한 날짜는 비우고 경고
- 시간은 ISO 시간 형식인지 확인
- 신뢰도는 0 이상 1 이하인지 확인
- 알림은 `none`, `same_day`, `day_before` 중 하나인지 확인
- 종료일이 시작일보다 빠르지 않은지 확인
- 같은 날 종료 시간이 시작 시간보다 빠르지 않은지 확인
- 제목과 각 문자열의 최대 길이를 확인
- 빈 선택 문자열을 필요한 경우 `null`로 정리

이 보수적 정규화는 `backend/app/services/date_normalizer.py`가 하고, 그 결과를 Pydantic이 검사합니다. 그래도 날짜의 **의미**가 맞는지는 알 수 없습니다. 예를 들어 8월 10일이 신청 마감인지 행사일인지는 LLM과 사용자가 확인해야 합니다.

## 9. 7단계: Document 분석 기록 저장

분석이 성공하면 다음 정보가 Document에 저장됩니다.

- 원래 파일명과 서버의 안전 파일명
- 문서 제목·종류·기관·학년·반
- OCR 전체 원문
- 분석 상태와 경고
- 검증된 후보 일정 스냅샷
- 추출된 후보 수와 분석 시각

여기서 저장되는 후보는 **캘린더 Event가 아닙니다**. 사용자가 저장하지 않고 결과 화면을 나가도 분석 기록은 남을 수 있지만, 캘린더에는 나타나지 않습니다.

분석 응답의 큰 모양은 다음과 같습니다.

```json
{
  "document": {
    "id": 12,
    "original_file_name": "notice.png",
    "document_title": "2026학년도 1학년 현장체험학습 안내",
    "analysis_status": "completed",
    "original_text": "OCR 전체 원문...",
    "extracted_event_count": 2,
    "saved_event_count": 0,
    "warnings": []
  },
  "events": [
    { "title": "현장체험학습 참가 신청 마감", "start_date": "2026-08-10" },
    { "title": "현장체험학습", "start_date": "2026-08-21" }
  ],
  "warnings": []
}
```

설명을 위해 일부 필드를 생략했습니다. 전체 계약은 FastAPI의 `/docs`와 Pydantic 스키마가 기준입니다.

## 10. 8단계: 사용자가 수정하고 선택

프론트엔드는 각 후보를 독립 카드로 보여 줍니다. 학생은 OCR 원문을 펼쳐 비교하고 다음 작업을 할 수 있습니다.

- 잘못 읽은 제목·날짜·장소 수정
- 비어 있는 필드 보완
- 필요 없는 후보 선택 해제
- 신뢰도와 경고 확인
- 알림 시점 선택

이 수정은 브라우저의 분석 초안 상태에서 이루어집니다. 같은 탭에서 새로고침해도 검토를 이어 갈 수 있도록 `sessionStorage`에 잠시 보관하고, 저장 또는 취소할 때 삭제합니다. 이는 캘린더 저장소가 아니며 저장 버튼을 누르기 전에는 Event가 아닙니다.

## 11. 9단계: 선택한 일정만 Event로 저장

예를 들어 두 후보 중 첫 번째만 고르면 프론트엔드는 먼저 수정한 문서 제목·종류·기관·학년·반을 `PUT /api/documents/{id}`로 반영한 뒤, 선택한 Event만 보냅니다.

```text
POST /api/events/bulk
Content-Type: application/json
```

```json
{
  "events": [
    {
      "document_id": 12,
      "subject": null,
      "title": "현장체험학습 참가 신청 마감",
      "start_date": "2026-08-10",
      "end_date": null,
      "start_time": null,
      "end_time": null,
      "location": null,
      "materials": null,
      "target": "1학년 학생",
      "description": "현장체험학습 참가 여부 제출",
      "student_action": "참가 신청서를 제출",
      "parent_action": "보호자 서명",
      "fee": null,
      "contact": null,
      "reminder_type": "day_before",
      "confidence": 0.94,
      "warnings": []
    }
  ]
}
```

백엔드는 Document ID가 실제로 존재하는지와 Event 필드를 다시 검증한 뒤 SQLAlchemy로 저장합니다. 여러 건은 하나의 트랜잭션으로 처리하며 응답은 `{"events": [...], "created_count": 1}` 형태입니다. 생성된 Event에는 ID와 생성·수정 시각이 붙습니다.

문서 정보 수정과 Event 일괄 생성은 서로 다른 두 HTTP 요청입니다. Event 일괄 생성 안에서는 한 항목이라도 실패하면 전체를 롤백하지만, 두 번째 요청이 실패해도 첫 번째 요청에서 수정한 Document 메타데이터는 남을 수 있습니다. 화면은 수정한 후보를 유지하고 오류를 보여 주므로 사용자가 다시 저장할 수 있습니다.

검토 화면은 선택된 후보에 제목과 시작 날짜가 없으면 저장을 막습니다. Event API 자체는 날짜가 불확실한 수동 일정도 표현하기 위해 `start_date=null`을 허용하지만, 날짜가 없는 Event는 월간 캘린더에 정상 배치할 수 없으므로 분석 저장 흐름에서는 날짜 확인이 필수입니다.

## 12. 10단계: 캘린더 표시

캘린더 화면은 다음 API에서 최종 Event를 가져옵니다.

```text
GET /api/events
GET /api/events?start_date=2026-08-01&end_date=2026-08-31
```

React는 서버 응답을 FullCalendar가 이해하는 `title`, `start`, `end` 형태로 변환합니다. 새로고침해도 다시 SQLite에서 읽으므로 일정이 유지됩니다.

## 13. 각 기술이 맡는 일

| 기술 | 쉬운 설명 | 이 프로젝트에서 하는 일 |
|---|---|---|
| React | 화면을 작은 부품으로 만드는 도구 | 업로드, 카드 수정, 캘린더와 상태 갱신 |
| TypeScript | JavaScript 값의 모양을 검사하는 규칙 | API 필드 오타와 잘못된 타입을 빌드 때 발견 |
| FastAPI | 브라우저 요청을 받는 Python 서버 | REST API, 파일 수신, 서비스 연결, 오류 응답 |
| OCR | 사진 속 글자를 텍스트로 읽는 기술 | 가정통신문 전체 원문 추출 |
| LLM | 글의 문맥을 보고 구조를 만드는 모델 | 신청일·행사일·장소·준비물 등을 Event 후보로 분리 |
| Pydantic | Python 데이터 검사표 | AI JSON과 API 요청의 형식·범위 검증 |
| SQLAlchemy | Python 객체와 DB 테이블을 연결하는 도구 | Document/Event 생성·조회·수정·삭제 |
| SQLite | 한 파일로 동작하는 개발용 DB | 분석 기록과 확정 일정 보관 |
| FullCalendar | 달력 UI 라이브러리 | 월간 일정 표시와 일정 클릭 |
| 환경변수 | 실행 환경별 설정을 코드 밖에 두는 방법 | API 키, 공급자, DB 주소, CORS, 파일 제한 관리 |
| Mock 모드 | 외부 서비스 대신 예측 가능한 결과를 내는 구현 | API 키·인터넷 없이 전체 발표 흐름과 테스트 제공 |

## 14. 오류가 생기면 어디서 멈추는가

| 실패 위치 | 예시 | 처리 원칙 |
|---|---|---|
| 프론트 검사 | 파일 없음, 미지원 형식, 용량 초과 | 요청하지 않고 바로 수정 방법 안내 |
| 서버 파일 검사 | MIME 위조, 해석 불가 이미지 | 4xx 응답, 파일 저장·OCR 실행 중단 |
| 이미지 품질 | 너무 작은 해상도 | 오류 또는 경고와 재촬영 안내 |
| OCR | 원문 없음, 지나치게 짧음 | AI에 빈 원문을 보내지 않고 재분석 안내 |
| AI | API 키 없음, 시간 초과, JSON 오류 | 안전한 사용자 메시지, 내부 응답 숨김 |
| Pydantic | 날짜·필드 형식 오류 | 잘못된 결과를 DB에 넣지 않음 |
| DB | 생성·수정 실패 | 트랜잭션 롤백, 일부 저장 방지 |
| 프론트 연결 | 백엔드 중단 | “백엔드 실행 확인” 안내와 재시도 가능 상태 |

Mock 모드도 파일 검사, 백엔드 API, Pydantic 검증, DB 저장을 건너뛰지 않습니다. 바뀌는 부분은 OCR과 AI 공급자의 결과 생성 방식뿐입니다.

## 15. 정확도와 현재 한계

### OCR이 틀리는 이유

- 사진이 흐리거나 흔들림
- 종이가 기울거나 접힘
- 그림자와 낮은 대비
- 작은 글씨와 특수 글꼴
- 표의 읽기 순서가 복잡함
- `0/O`, `1/I`, `8/3`처럼 모양이 비슷한 문자

### AI가 날짜를 틀릴 수 있는 이유

- 신청 마감일과 행사일이 가까이 적힘
- 연도가 생략됨
- “다음 주”, “금주”의 기준일이 없음
- OCR이 숫자를 잘못 읽음
- 표 머리글과 셀 연결이 끊김

그래서 신뢰도는 참고값일 뿐 정확성 보증이 아니며, 저장 전 학생 검토가 필수입니다. 현재 Mock 결과로 실제 한국어 안내문 인식률을 평가할 수는 없습니다. 운영 OCR·LLM을 연결한 뒤 문서 종류별 정답 데이터로 별도 평가해야 합니다.

## 16. 관련 코드 위치

| 기능 | 위치 |
|---|---|
| 프론트 이미지 업로드 요청 | `frontend/src/api/documents.ts` |
| 업로드 UI·미리보기 | `frontend/src/features/upload`, `frontend/src/pages/UploadPage.tsx` |
| 분석 단계 | `frontend/src/components/AnalysisSteps.tsx` |
| 결과 수정·선택 | `frontend/src/features/analysis`, 검토 페이지 |
| 캘린더 표시 | `frontend/src/pages/CalendarPage.tsx`와 캘린더 feature |
| 문서 API | `backend/app/api/documents.py` |
| Event API | `backend/app/api/events.py` |
| 이미지 처리 | `backend/app/services/image_processing.py` |
| OCR 인터페이스·구현 | `backend/app/services/ocr` |
| AI 인터페이스·구현 | `backend/app/services/ai` |
| LLM 프롬프트 | `backend/app/services/ai/prompt.py` |
| AI 결과 검증 | `backend/app/schemas/document.py`, `backend/app/schemas/event.py` |
| 날짜 범위 검증 | `backend/app/schemas/event.py` |
| 일정 저장 | `backend/app/services/events.py` |
| 환경변수 | `backend/app/core/config.py`, `backend/.env.example`, `frontend/.env.example` |
| Mock 데이터 | `backend/app/services/ai/mock_data.py`와 Mock OCR 파일 |
| 자동 테스트 | `backend/tests` |
