import http from 'node:http';
import fs from 'node:fs';
const log = fs.createWriteStream(process.argv[2] || 'probe.log', {flags:'a'});
http.createServer((req,res)=>{
  const chunks=[];req.on('data',c=>chunks.push(c));req.on('end',()=>{
    const body=Buffer.concat(chunks);
    log.write(`${new Date().toISOString()} ${req.method} ${req.url} ct=${req.headers['content-type']} len=${body.length} auth=${req.headers.authorization?'y':'n'}\n`);
    const ct=req.headers['content-type']||'';
    if(ct.startsWith('application/connect+')){res.writeHead(200,{'content-type':ct});const end=Buffer.from('{}');const h=Buffer.alloc(5);h[0]=2;h.writeUInt32BE(end.length,1);res.end(Buffer.concat([h,end]));return;}
    if(ct.includes('proto')){res.writeHead(200,{'content-type':'application/proto'});res.end();return;}
    if(ct.includes('json')){res.writeHead(200,{'content-type':'application/json'});res.end('{}');return;}
    res.writeHead(200,{'content-type':'text/html'});res.end('<html><body>brok local</body></html>');
  });
}).listen(8799,'127.0.0.1',()=>console.log('probe on 8799'));
