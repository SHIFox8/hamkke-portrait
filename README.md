# 함께한장 (HAMKKE STUDIO) — 한국어 웹 MVP

따로 찍은 보호자 사진 1장과 반려동물 사진 1장을 한 장의 감성 초상화(스튜디오 투샷)로 합성해 주는 서비스의 **베타 반응 테스트용 정적 웹 MVP**입니다.

- 배포 주소: <https://shifox8.github.io/hamkke-portrait/>
- 이 저장소(`public/` 내용)는 GitHub Pages로 그대로 배포되는 **순수 정적 파일**만 담고 있습니다. API 키·백엔드 코드는 포함되지 않습니다.

## 구성

| 파일 | 역할 |
| --- | --- |
| `index.html` | 랜딩 페이지(히어로 · 비포/애프터 · 6가지 스타일 · 무료 체험 · 오픈 알림 · 가격 · FAQ · 푸터) |
| `styles.css` | 웜 크림/리넨 에디토리얼 스타일 (모바일 390px 우선 반응형) |
| `app.js` | `CONFIG`(브랜드명·대기 리스트 엔드포인트), canvas 체험 시안 렌더러, 로컬 대기 리스트 저장/내보내기 |
| `assets/` | AI로 생성한 예시 샘플 이미지(WebP) · OG 이미지 · 파비콘 |

## 꼭 알아 둘 점 (정직한 안내)

- 지금의 **무료 시안**은 두 사진을 고른 스타일의 프레임·색감·레이아웃으로 배열한 *체험용 배치 시안*입니다. AI가 인물과 반려동물을 한 공간에 자연스럽게 합성하는 정식 기능은 베타 오픈 준비 중이며, 화면에도 그렇게 안내합니다.
- 예시 이미지는 서비스 분위기를 보여 주기 위한 **AI 생성 샘플**이며, 실제 고객 사진·후기가 아닙니다.
- 무료 체험에서 올린 사진은 브라우저(`FileReader` → `<canvas>`) 안에서만 처리되고 서버로 전송되지 않습니다.
- 베타 기간에는 결제를 받지 않습니다.

## 설정 바꾸기 (`app.js` 상단 `CONFIG`)

```js
const CONFIG = {
  brandName: '함께한장',              // 브랜드명 — 헤더·푸터·캔버스 워터마크에 일괄 반영
  brandNameEn: 'HAMKKE STUDIO',
  waitlistEndpoint: null,            // 예: 'https://script.google.com/macros/s/XXXX/exec'
  waitlistStorageKey: 'hamkke_waitlist_v1',
  discountLabel: '9,900원 → 4,900원',
  maxStyles: 3,
  showAdminLink: false,              // true 또는 주소에 ?admin=1 을 붙이면 운영자 버튼 노출
};
```

- `waitlistEndpoint`에 주소를 넣으면 대기 리스트 제출 시 `POST`(`Content-Type: text/plain;charset=utf-8`, 본문은 JSON 문자열)로 신청 1건이 전송됩니다. 비워 두면 `localStorage`에만 저장됩니다. `text/plain`을 쓰는 이유는 Apps Script 웹앱이 `application/json` 요청의 CORS preflight(OPTIONS)를 거부할 수 있기 때문입니다.
- 전송 JSON 예시:
  ```json
  {
    "id": "w_...",
    "createdAt": "2026-12-22T10:00:00.000Z",
    "price": "9900",
    "priceLabel": "9,900원 · 첫 투샷 1장",
    "purpose": "daily",
    "purposeLabel": "일상 투샷",
    "contact": "hello@example.com",
    "consent": true,
    "previewStyles": ["beach", "living"],
    "petName": "코코",
    "anniversaryMemo": "2024.05.12 · 처음 만난 날",
    "source": "hamkke-web-mvp",
    "synced": false
  }
  ```

## 운영자용 대기 명단 내보내기

푸터의 **“운영자용 · 대기 명단 내보내기”** 버튼은 일반 방문자에게는 숨겨져 있고, 주소 끝에 **`?admin=1`** 을 붙였을 때만 보입니다(`CONFIG.showAdminLink = true` 로 항상 켤 수도 있음). 버튼을 누르면 이 브라우저의 `localStorage`(`hamkke_waitlist_v1`)에 저장된 신청 내역을 JSON/CSV로 내려받을 수 있습니다.

## Google Sheets 연결 (Google Apps Script 웹앱)

로컬 비공개 `backend/apps_script_waitlist.gs` 가 시트 「함께한장_대기명단_베타」에 붙이는 `doPost` 웹앱 코드입니다. 시트의 **확장 프로그램 → Apps Script** 에 붙여넣고 **배포 → 새 배포 → 웹 앱** (실행: 나 / 액세스: 모든 사용자) 후 나온 `/exec` 주소를 `CONFIG.waitlistEndpoint` 에 넣으면 됩니다.
- `GET /exec` → `{ ok: true, service: "hamkke-waitlist" }` (헬스체크)
- `POST /exec` → 연락처·동의 검증, 중복 연락처 체크 후 `대기명단` 탭에 한 행 추가
- 열 구성: `접수시각 | 선호가격대 | 원하는용도 | 선택스타일 | 반려동물이름 | 기념일메모 | 연락처 | 동의여부 | 유입경로 | 메모`

## 추후 실서버 연결

로컬 프로젝트의 `backend/` 폴더(FastAPI 스켈레톤 + `.env.example`)는 **공개 저장소에 포함하지 않았습니다.** AI 이미지 편집 API(OpenAI / Gemini) 연결 위치와 대기 리스트 서버 저장 방법은 그 폴더의 `README.md`를 참고하세요.
