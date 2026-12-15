# Campus Run 랭킹 API

EC2의 Node.js 22.21 이상에서 실행한다. EC2가 Lambda에 점수 계산을 요청하고 검증한 뒤 RDS에 저장한다. 이 패키지만 설치하면 기존 게임은 계속 로컬 기록을 사용한다.

## EC2에서 처음 실행하기

배포 ZIP을 EC2 홈에 campusrun-api-v2.zip 이름으로 전송한다. 게임용 공개 S3에는 업로드하지 않는다. 아래 명령은 새 폴더에서 실행한다.

```bash
mkdir -p ~/campusrun-api-v2
cd ~/campusrun-api-v2
unzip -n ~/campusrun-api-v2.zip
cd server
npm ci --omit=dev --ignore-scripts
curl -fsS https://truststore.pki.rds.amazonaws.com/global/global-bundle.pem -o global-bundle.pem
node setup.mjs
# 아래 Lambda 연동 설정 후 실행
node --env-file=.env check-lambda.mjs
npm start
```

저장소 전체를 이미 EC2에 복사했다면 그 안의 server 폴더에서 npm ci부터 실행한다. dist/core.js, scenarios.js, result-records.js, tiers.js와 lambda/score.mjs, lambda/index.mjs, 루트 package.json이 필요하다.

setup.mjs는 RDS 엔드포인트와 개인 DB 비밀번호를 묻는다. 엔드포인트에는 프로토콜, 포트, 경로를 빼고 호스트 이름만 입력한다. 비밀번호는 입력 중 표시되지 않는다. db_27과 user_27을 사용하며 .env를 권한 600으로 생성한다. 기존 .env는 덮어쓰지 않는다. API_TOKEN은 Nginx와 Node.js 사이에서만 사용한다. EC2와 Lambda는 SCORE_SECRET으로 요청을 검증한다. .env와 비밀번호, 토큰은 GitHub, S3, 채팅에 올리지 않는다.

서버 시작 시 TLS 인증서와 호스트 이름, campusrun_scores의 닉네임 고유 인덱스 및 랭킹 조회를 확인한다. DB와 테이블은 이미 있어야 한다. 기존 notes, texts는 사용하지 않는다. 초기 실행은 현재 터미널에서만 유지된다. Ctrl+C로 종료한다.

다른 EC2 터미널에서 다음을 실행한다.

```bash
cd ~/campusrun-api-v2/server
node --env-file=.env health.mjs
```

정상이면 200 {"ok":true}가 나온다. 오류가 발생하면 DB_HOST, DB 권한, 인증서 파일, 포트 점유 여부를 확인한다. npm test는 실제 RDS에 접속하지 않고 임시 SQLite와 HTTP로 검증한다.

## Lambda 연동 및 기존 EC2 서버 업그레이드

1. campusrun-score.zip을 점수 계산용 Lambda에 업로드한다. 핸들러는 index.handler로 둔다. lambda/test-event.json으로 직접 테스트한다. 대기업 합격(big), 22000점이 정상이다.
2. 신뢰할 수 있는 터미널에서 openssl rand -hex 32로 새 비밀값을 생성한다. Lambda 환경 변수 SCORE_SECRET에 등록한다. DB 비밀번호와 API_TOKEN은 Lambda에 입력하지 않는다.
3. 교육 계정에서 허용하는 경우 Lambda 함수 URL을 인증 유형 NONE, CORS 비활성화로 만든다. URL은 공개 호출 가능하며 코드가 서명을 검증한다. 서명 오류도 호출 비용이 발생하므로 공개 전 동시성 제한과 비용 모니터링을 검토한다.
4. v2 ZIP을 기존 서버와 별도 경로 ~/campusrun-api-v2 에 풀고 server 폴더에서 npm ci를 진행한다. 기존 설치가 있다면 setup.mjs 대신 아래 명령으로 설정을 복사한다. 새 폴더에서만 실행한다.

```bash
cd ~/campusrun-api-v2/server
cp -n ~/campusrun-api/server/{.env,global-bundle.pem} .
chmod 600 .env
```

5. 새 .env 맨 아래에 SCORE_URL=함수URL 과 SCORE_SECRET=위에서생성한비밀값 두 줄을 추가한다. URL 끝에 /score는 붙이지 않는다. API_HOST=127.0.0.1은 유지한다. node --env-file=.env check-lambda.mjs 로 실제 호출을 검증한다. 이 명령은 RDS에 쓰지 않는다.
6. 검증 후 기존 서버 터미널에서 Ctrl+C로 종료하고 새 서버에서 npm start를 실행한다. 실패하면 기존 폴더에서 다시 npm start로 복구한다. Lambda 응답이 잘못되거나 연결 실패 시 등록은 503으로 중단하고 랭킹 조회는 유지한다.

게임용 S3에서는 dist/ranking-config.js에 지정된 HTTPS 주소로 요청한다. IP가 바뀌면 이 주소와 Nginx 설정, 인증서를 함께 갱신한다. 서버 API는 Authorization 헤더에 Bearer 다음 공백과 API_TOKEN을 요구한다. 토큰을 게임 파일에 넣지 않는다. 공개 전 HTTPS, 요청 제한, 인증 경계와 서비스 자동 재시작을 구성한다. Lambda에서 EC2로 들어오는 포트는 필요 없다.

## 요청과 응답

- GET /api/health 는 DB 읽기 성공 시 200을 반환한다.
- POST /api/scores 는 Content-Type application/json, 최대 4096바이트다. 예시는 아래와 같다.

```json
{"nickname":"새내기","baseScore":12000,"year":4,"student":"boy","caught":false,"stats":{"gpa":3.85,"spec":78,"money":32.5,"fatigue":65,"interest":42}}
```

성공 시 201과 id(문자열), nickname, score, ending, year, student, graduated를 반환한다. 클라이언트는 최근 id를 저장한다. 중복 시 409 NICKNAME_TAKEN을 표시하고 새 이름을 받는다. DB의 문자 비교 규칙에 따라 대소문자가 같은 이름으로 처리될 수 있다. 점수 버전은 4다.

- GET /api/rankings?id=1 은 top 배열(최대 5명), latest(해당 기록), rank(해당 순위)를 반환한다. id 생략 또는 없는 기록이면 latest와 rank는 null이다. 동점은 먼저 등록된 id 순이다. id는 조회용이며 소유자 인증에 사용하지 않는다.
- 입력 오류는 400, 인증 실패는 401, DB 오류는 503이다. 닉네임은 화면에 textContent 또는 이스케이프 처리 후 표시한다.

서버는 게임 규칙으로 엔딩과 보너스를 다시 계산하지만 원점수와 스탯은 클라이언트가 제출한다. 조작 방지나 로그인 기능은 포함하지 않는다.
