const http=require('http'),fs=require('fs'),path=require('path');
const mime={'.html':'text/html; charset=utf-8','.png':'image/png','.js':'text/javascript','.css':'text/css'};
http.createServer((q,r)=>{
  let f=decodeURIComponent(q.url.split('?')[0]);
  if(f==='/')f='/index.html';
  const fp=path.join(process.cwd(),f);
  if(!fp.startsWith(process.cwd())||!fs.existsSync(fp)||fs.statSync(fp).isDirectory()){r.statusCode=404;r.end('nf');return;}
  r.setHeader('content-type',mime[path.extname(fp)]||'application/octet-stream');
  r.end(fs.readFileSync(fp));
}).listen(8917,()=>console.log('up'));
