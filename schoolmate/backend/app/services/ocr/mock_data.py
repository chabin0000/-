from datetime import date, timedelta


def mock_dates() -> tuple[date, date]:
    return date.today() + timedelta(days=14), date.today() + timedelta(days=24)


def build_mock_ocr_text() -> str:
    application_date, trip_date = mock_dates()
    return f"""{trip_date.year}학년도 1학년 현장체험학습 안내
한빛고등학교

참가 신청서 제출 마감: {application_date.year}년 {application_date.month}월 {application_date.day}일
현장체험학습: {trip_date.year}년 {trip_date.month}월 {trip_date.day}일 오전 9시 ~ 오후 4시
장소: 국립과학관
준비물: 필기도구, 물, 점심 도시락
학생이 할 일: 참가 신청서를 담임 선생님께 제출
보호자가 할 일: 참가 동의서에 서명
문의: 02-1234-5678
"""
