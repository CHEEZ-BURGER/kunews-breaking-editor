# 고대신문 속보 편집기

서버 코드 없이 브라우저에서 동작하는 정적 웹 앱입니다. 빌드 과정이 없고 모든 경로가 상대경로입니다.

| 형식 | 크기 | 사진 기본 농도 | 레이어 (아래 → 위) |
| --- | --- | --- | --- |
| 인스타그램 | 1500×2000 | 50% | `web-base.png`(세로로 늘림) → 사진 → `insta-overlay.png` → 제목 |
| 웹 썸네일 | 3000×2000 | 20% | `web-base.png` → 사진 → `web-overlay.png` → 제목 |

- 저장 이름: `(속보) 제목.png` (줄바꿈은 공백으로 바뀌고, 파일명에 쓸 수 없는 문자는 빠집니다)
- 제목과 사진 파일은 두 형식이 함께 씁니다. 농도·확대·위치는 형식별로 따로 기억합니다.
- 사진을 고르지 않으면 형식별 기본 배경을 씁니다.
- 제목의 곧은 따옴표(" ')는 둥근 따옴표(“ ” ‘ ’)로 자동 변환됩니다.
- 줄 첫머리의 따옴표는 여백 밖으로 내어(매달린 구두점) 글자를 시작선에 맞춥니다.
- 글자 크기는 시안의 80~120%, 자간은 -8~0%에서 조절합니다(기본 -4%, 형식별로 따로 기억). 줄높이는 크기에 비례합니다.
- 자동 줄바꿈은 없습니다. Enter로 나눈 줄만 쓰며, 영역을 넘으면 글자 크기를 줄입니다.
- 사진은 브라우저 안에서만 처리되며 어디에도 전송되지 않습니다.

## 파일 구조

```
index.html
style.css
app.js                  좌표·글자 스타일은 맨 위 FORMATS에서 수정
assets/
  insta-photo.png       기본 배경 (불투명, 농도는 앱에서 적용)
  web-photo.png
  insta-overlay.png
  web-base.png
  web-overlay.png
  logo.png              헤더 로고
  fonts/GoshinGothic-Regular.ttf  화면 글꼴
  fonts/GoshinGothic-Bold.ttf     이미지 제목 글꼴
  fonts/NOTICE.txt
.nojekyll               GitHub Pages용
```

## 로컬 실행

`index.html`을 더블클릭해 열면 브라우저 보안 정책 때문에 동작하지 않습니다. 이 폴더에서 로컬 서버를 실행하세요.

```bash
python3 -m http.server 8765 --bind 127.0.0.1
```

그다음 <http://localhost:8765> 를 엽니다.

## 템플릿 이미지 교체

현재 이미지는 대화에 첨부한 사본에서 만들었습니다. 웹용 2장은 2000×1333으로 줄어든 상태라 3000×2000으로 확대해 그립니다. 피그마에서 원본 크기 PNG를 다시 내보내 **같은 파일명**으로 덮어쓰면 코드 수정 없이 선명해집니다.

- `web-base.png`, `web-overlay.png`: 3000×2000
- `insta-overlay.png`: 1500×2000 (투명 배경 유지)

## 글꼴

GoshinGothic Bold(2.350)를 `assets/fonts/`에 넣었습니다. SIL Open Font License 1.1 글꼴입니다. 다른 버전으로 바꾸려면 `GoshinGothic-Bold.ttf`를 같은 이름으로 덮어쓰세요.

파일이 없으면 컴퓨터에 설치된 GoshinGothic Bold를 찾고, 그것도 없으면 Pretendard → Apple SD Gothic Neo → 맑은 고딕 순으로 대체합니다. 대체 시 화면에 안내가 뜨며 줄바꿈과 글자 모양이 시안과 달라질 수 있습니다.

## 배포 (GitHub Pages)

`main` 브랜치의 루트(`/`)를 그대로 배포합니다. 파일을 고쳐 `main`에 올리면 몇 분 안에 사이트에 반영됩니다.

저장소와 사이트가 공개 상태이므로 템플릿 이미지, 로고, 글꼴 파일은 누구나 내려받을 수 있습니다.
