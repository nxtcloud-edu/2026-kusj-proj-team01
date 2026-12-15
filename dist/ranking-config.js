// 게임용 S3에서만 공개 API를 사용한다. 로컬 실행은 브라우저에 저장한다.
export const rankingOrigin = globalThis.location?.origin === 'http://kusj-dl-27-game.s3-website-us-east-1.amazonaws.com'
  ? 'https://32.201.50.207' : '';
