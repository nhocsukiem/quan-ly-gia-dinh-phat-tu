import fs from 'node:fs';
import http from 'node:http';
const root=new URL('.',import.meta.url);
function page(){let html=fs.readFileSync(new URL('Index.html',root),'utf8');for(const name of ['Styles','Script'])html=html.replace(`<?!= include('${name}'); ?>`,fs.readFileSync(new URL(`${name}.html`,root),'utf8'));return html}
http.createServer((req,res)=>{res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});res.end(page())}).listen(4173,'127.0.0.1',()=>console.log('Preview: http://127.0.0.1:4173'));
