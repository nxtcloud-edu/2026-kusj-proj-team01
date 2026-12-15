import {randomBytes} from 'node:crypto';
import {writeFileSync,existsSync} from 'node:fs';
import {parseEnv} from 'node:util';
import {createInterface} from 'node:readline/promises';
import {execFileSync} from 'node:child_process';

if (existsSync('.env')) throw Error('기존 .env를 유지합니다. 변경은 직접 편집하세요.');
const rl=createInterface({input:process.stdin,output:process.stdout});
const host=(await rl.question('RDS endpoint (host only): ')).trim();
rl.close();
if(!/^[a-z0-9.-]+\.rds\.amazonaws\.com$/i.test(host)) throw Error('RDS 엔드포인트만 입력하세요.');
const password=execFileSync('bash',['-c','IFS= read -rs -p "MySQL password (user_27): " pw && printf "%s" "$pw"'],
  {stdio:['inherit','pipe','inherit'],encoding:'utf8'});
console.log();
if(!password)throw Error('비밀번호가 비어 있습니다.');
const quote=["'",'"',String.fromCharCode(96)].find(q=>!password.includes(q));
const settings=[
  'DB_HOST='+host,'DB_PORT=3306','DB_NAME=db_27','DB_USER=user_27',
  'DB_PASSWORD='+quote+password+quote,'DB_CA=./global-bundle.pem',
  'API_HOST=127.0.0.1','PORT=3000','API_TOKEN='+randomBytes(32).toString('hex'),''
].join('\n');
if(!quote || parseEnv(settings).DB_PASSWORD!==password)throw Error('비밀번호 인용 형식을 확인하세요.');
writeFileSync('.env',settings,{flag:'wx',mode:0o600});
console.log('설정 완료. npm start 로 실행하세요.');
