# 바더유니버스 (임시)

근미래 사이버펑크 콤보 액션 횡스크롤 — 안드로이드 APK (WebView + HTML5 캔버스, 정수배 픽셀 화면).

## APK 받기
저장소 오른쪽 **Releases** → 최신 버전 → Assets의 `Baderverse-v0.4.N.apk`. main에 푸시할 때마다 새 릴리즈가 자동으로 올라감.

## 조작
- 왼쪽 화면 아무 데나 누르면 조이스틱(플로팅) — 이동, ▼+점프 = 발판에서 내려가기
- 공격(3연타: 주먹 → 어퍼컷 → 내려찍기, 공중 ▼+공격 = 내려찍기) · 점프 · 회피(무적) · 패링(타이밍 맞추면 경직·투사체 반사)
- 스킬 버튼: 짧게 톡 = 마지막에 쓴 스킬 / 꾹 = 스킬 고리(시간이 느려짐) → 원하는 방향으로 당겼다 놓기

PC 브라우저 테스트: ←→ 이동 · Z 공격 · X/Space 점프 · C 회피 · V 패링 · R 마지막 스킬 · 1~8 스킬 · Enter 대사 · Esc 일시정지

## 고칠 곳
| 파일 | 내용 |
| --- | --- |
| `app/src/main/assets/www/dialogue.js` | **대사** — 장면마다 칸이 있음 |
| `app/src/main/assets/www/data.js` | 기술·적 수치, 스테이지 배치(레벨 디자인), 튜토리얼 문구 |
| `app/src/main/assets/www/art.js` | 캐릭터·로봇 도트(문자 격자) |
| `app/src/main/assets/www/bossart.js` | 거대 보스 도트(판금 페인터) |
| `app/src/main/assets/www/world.js` | 배경·조명·기믹 그림 |
| `app/src/main/assets/www/bosses.js` | 보스 패턴 |

글꼴: [Galmuri](https://github.com/quiple/galmuri) (SIL OFL 1.1, `fonts/OFL-Galmuri.md`)
