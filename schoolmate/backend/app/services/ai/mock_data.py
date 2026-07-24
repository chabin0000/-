from app.services.ocr.mock_data import mock_dates


def mock_document_data() -> dict:
    application_date, trip_date = mock_dates()
    return {
        "document_title": f"{trip_date.year}학년도 1학년 현장체험학습 안내",
        "document_type": "가정통신문",
        "organization": "한빛고등학교",
        "grade": "1학년",
        "class_name": None,
        "events": [
            {
                "subject": None,
                "title": "현장체험학습 참가 신청 마감",
                "start_date": application_date.isoformat(),
                "end_date": None,
                "start_time": None,
                "end_time": None,
                "location": None,
                "materials": "참가 신청서",
                "description": "현장체험학습 참가 여부 제출",
                "student_action": "참가 신청서를 담임 선생님께 제출",
                "reminder_type": "day_before",
                "confidence": 0.93,
                "warnings": [],
            },
            {
                "subject": None,
                "title": "현장체험학습",
                "start_date": trip_date.isoformat(),
                "end_date": None,
                "start_time": "09:00",
                "end_time": "16:00",
                "location": "국립과학관",
                "materials": "필기도구, 물, 점심 도시락",
                "description": "국립과학관 현장체험학습",
                "student_action": "준비물을 챙겨 정해진 시간에 등교",
                "reminder_type": "day_before",
                "confidence": 0.96,
                "warnings": [],
            },
        ],
        "warnings": ["Mock AI가 만든 발표용 분석 결과입니다."],
    }
