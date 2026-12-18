# AI 코치 중계 서버 배포 (Cloudflare Workers, 무료)

API 키를 브라우저에 넣으면 누구나 볼 수 있으므로, 키는 이 중계 서버에만 저장합니다.
**API 키는 다른 사람(AI 도우미 포함)에게 보내지 말고, 아래 3단계에서 직접 입력하세요.**

## 1. Groq API 키 발급
1. https://console.groq.com 에 교사 본인(성인) 계정으로 가입합니다.
2. API Keys → Create API Key → 키를 복사해 둡니다. (`gsk_`로 시작, 다시 볼 수 없음)

## 2. Worker 만들기
1. https://dash.cloudflare.com 가입 → 왼쪽 **Workers & Pages** → **Create** → **Create Worker**(Hello World) → 이름 입력(예: `move-ai-coach`) → **Deploy**
2. **Edit code** → 기존 코드를 모두 지우고 `coach-worker.js` 내용을 붙여 넣기 → **Deploy**

## 3. 키 등록 (Secret)
1. Worker 화면 → **Settings** → **Variables and Secrets** → **Add**
2. Type: **Secret**, Name: `GROQ_API_KEY`, Value: 복사한 키 → **Deploy**

선택 설정(Type: Text):
- `ALLOWED_ORIGINS`: 접속을 허용할 사이트, 쉼표로 구분 (기본값: `https://wodnd119.github.io,http://localhost:5173,http://127.0.0.1:5173`)
- `MODEL`: 사용할 모델 (기본값: `openai/gpt-oss-120b`)

## 4. 주소 연결
1. Worker 주소를 복사합니다. 예: `https://move-ai-coach.내아이디.workers.dev`
2. 저장소의 `.env.production`에서 `VITE_COACH_URL=`을 Worker 주소로 바꿔 커밋합니다.
   (또는 GitHub 저장소 → Settings → Secrets and variables → Actions → **Variables**에 `VITE_COACH_URL`을 추가하고 배포를 다시 실행합니다. 이 값이 우선합니다.)
3. 배포가 끝나면 코치 패널에 'AI 코치 사용'이 나타납니다.

Worker 주소는 비밀이 아니지만 키는 비밀입니다. 키가 노출되면 Groq 콘솔에서 즉시 삭제하고 새로 발급하세요.
무료 한도를 넘으면 Groq가 요청을 거절하고, 앱은 자동으로 규칙 기반 코치로 대신합니다(요금 청구 없음).
