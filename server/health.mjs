const {API_HOST='127.0.0.1', PORT='3000', API_TOKEN}=process.env;
const r=await fetch('http://'+API_HOST+':'+PORT+'/api/health',{
  headers:{Authorization:'Bearer '+API_TOKEN},signal:AbortSignal.timeout(8000)
});
console.log(r.status,await r.text());
if(!r.ok)process.exitCode=1;
