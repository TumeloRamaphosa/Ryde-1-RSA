// Single-origin local review server. No real payment configuration or dispatch API.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { makeServer } from './pay/server.mjs';
import { fileURLToPath } from 'node:url';
const root = new URL('./', import.meta.url);
const approved = new Map([
 ['/', 'index.html'],['/index.html','index.html'],['/portal.css','portal.css'],['/portal.js','portal.js'],
 ['/airport-staff/','airport-staff/index.html'],['/airport-staff/index.html','airport-staff/index.html'],['/airport-staff/styles.css','airport-staff/styles.css'],['/airport-staff/app.mjs','airport-staff/app.mjs'],['/airport-staff/dispatch.mjs','airport-staff/dispatch.mjs'],
 ['/intake/ride/','intake/ride/index.html'],['/intake/ride/index.html','intake/ride/index.html'],['/intake/ride/ride.css','intake/ride/ride.css'],['/intake/ride/ride.js','intake/ride/ride.js']
]);
const mimetype = file => file.endsWith('.html') ? 'text/html' : file.endsWith('.css') ? 'text/css' : 'text/javascript';
export function reviewServer(){
  const checkout=makeServer();
  return createServer(async(req,res)=>{
    let url;try{url=new URL(req.url,'http://127.0.0.1');}catch{res.writeHead(400).end();return;}
    if(url.pathname==='/pay'){res.writeHead(302,{Location:'/pay/'}).end();return;}
    if(url.pathname.startsWith('/pay/')){checkout.emit('request',req,res);return;}
    if(req.method!=='GET' && req.method!=='HEAD'){res.writeHead(405).end();return;}
    const redirects={'/airport-staff':'/airport-staff/','/intake/ride':'/intake/ride/'};
    if(redirects[url.pathname]){res.writeHead(302,{Location:redirects[url.pathname]}).end();return;}
    const file=approved.get(url.pathname);if(!file){res.writeHead(404).end();return;}
    try{const content=await readFile(new URL(file,root));res.writeHead(200,{'Content-Type':mimetype(file)+'; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'});res.end(req.method==='HEAD'?undefined:content)}catch{res.writeHead(500).end()}
  });
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const port=Number(process.env.PORT||8787);if(!Number.isInteger(port)||port<1024||port>65535)throw new Error('Invalid port');
 reviewServer().listen(port,'127.0.0.1',()=>console.log(`Ryde One REVIEW ONLY on http://127.0.0.1:${port}/ — payment disabled`));
}
