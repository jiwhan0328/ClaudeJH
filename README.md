# 식자재 시세 한눈에

식당에서 자주 쓰는 식자재의 **오늘 시장 기준가**를 지역별로 비교해 보여주는 웹사이트입니다.
정부가 공개하는 KAMIS(농산물유통정보) 시세를 매일 자동으로 받아옵니다.

- 채소·과일·곡물, 육류·수산의 도매/소매 가격
- 지역·시장 중 가장 낮은 가격(시장 기준가)과 전국 평균
- 1주·1달 전 대비 오르내림, 이번 주 많이 오르고 내린 품목
- 품목마다 식봄·쿠팡·네이버쇼핑·이마트몰 등 구매처 검색 바로가기
- 가공품·소스는 공개 시세가 없어 구매처 바로가기만 제공

> 조사 가격 기준이라 거래처·온라인몰의 실제 구매가와 다를 수 있습니다.

## 지금 상태

KAMIS 키를 넣기 전에는 **예시 데이터**(`data/sample-prices.json`)가 보이고, 화면 위에 노란 안내줄이 뜹니다.
키를 넣으면 평일 오후 4시쯤 실제 시세(`data/prices.json`)로 자동으로 바뀝니다.

## 실제 시세 켜기 (처음 한 번)

1. **KAMIS 키 받기**: [kamis.or.kr](https://www.kamis.or.kr) 회원가입 → 고객센터 → 오픈 API → 이용 신청.
   승인되면 **인증키**를 받습니다. 가입한 **아이디**도 함께 필요해요.
2. **GitHub에 키 넣기**: 이 저장소 → Settings → Secrets and variables → Actions → New repository secret
   - 이름 `KAMIS_CERT_KEY`, 값: 인증키
   - 이름 `KAMIS_CERT_ID`, 값: KAMIS 아이디
3. **한 번 실행하기**: Actions 탭 → "시세 갱신" → Run workflow. 몇 분 뒤 `data/prices.json`이 생깁니다.

키는 GitHub Secrets에만 저장되고 사이트 코드나 파일에는 들어가지 않습니다.

## 웹사이트 주소 만들기 (GitHub Pages)

Settings → Pages → Source를 "Deploy from a branch", Branch를 `main` / `(root)`로 저장하면
`https://<아이디>.github.io/ClaudeJH/` 주소가 생깁니다. 무료 계정은 저장소가 **Public**이어야 합니다.

## 고치고 싶을 때

| 바꾸고 싶은 것 | 파일 |
|---|---|
| '자주 쓰는 품목' 목록, 가공품 목록 | `config/favorites.json` |
| 구매처 바로가기 | `config/shops.json` |
| 화면 모양 | `assets/style.css`, `index.html` |
| 화면 동작 | `assets/app.js` |
| 시세 받아오는 방식 | `scripts/fetch-prices.mjs`, `scripts/lib.mjs` |

테스트: `node --test scripts/test/*.test.mjs`

## 알아둘 점

- 주말·공휴일에는 조사가 없어 가장 최근 조사일 가격을 보여줍니다.
- 받아오기에 실패하거나 품목이 0개면 기존 데이터를 지우지 않고, Actions가 실패로 표시되어 GitHub에서 메일이 옵니다.
- 저장소에 60일 동안 변화가 없으면 GitHub가 예약 실행을 멈춥니다. 그럴 땐 Actions 탭에서 다시 켜주세요.
- KAMIS 응답 필드(`dpr1` 당일, `dpr3` 1주 전, `dpr5` 1달 전 등)는 공개 문서를 바탕으로 작성했습니다. 첫 실제 실행 후 값이 맞는지 확인이 필요합니다.

출처: 한국농수산식품유통공사 KAMIS 농산물유통정보
