# 바더유니버스 (임시)

근미래 사이버펑크 콤보 액션 횡스크롤 — 안드로이드 APK (WebView + HTML5 캔버스).

## APK 받기
GitHub → **Actions** 탭 → 가장 최근 "Build APK" 실행 → 아래 **Artifacts**의 `baderverse-apk` 다운로드 → 압축 풀고 `app-debug.apk` 설치.

## 고칠 곳
| 파일 | 내용 |
| --- | --- |
| `app/src/main/assets/www/dialogue.js` | **대사** — 장면마다 칸이 있음 |
| `app/src/main/assets/www/data.js` | 기술 수치, 적 체력, 스테이지 배치·이벤트 |
| `app/src/main/assets/www/bosses.js` | 보스 4종 패턴 |
| `app/src/main/assets/www/gfx.js` | 임시 도트(코드로 그림)·배경 |

PC 브라우저에서 `index.html`을 열면 키보드로도 테스트 가능:
←→ 이동 · Z 공격 · X/Space 점프 · C 회피 · V 패링 · 1~8 특수 기술 · Enter 대사 넘기기 · Esc 일시정지
