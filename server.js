const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto');
const PORT=+(process.env.PORT||3000),PASS=process.env.ADMIN_PASSWORD||'Somto@2026',SECRET=process.env.SESSION_SECRET||'';
const TOKEN=process.env.TELEGRAM_BOT_TOKEN||'',ADMIN=process.env.TELEGRAM_ADMIN_CHAT_ID||'';
if(!PASS||!SECRET){console.error('Set ADMIN_PASSWORD and SESSION_SECRET');process.exit(1)}
const dir=path.join(__dirname,'data'),db=path.join(dir,'reports.json'),pub=path.join(__dirname,'public');
fs.mkdirSync(dir,{recursive:true});if(!fs.existsSync(db))fs.writeFileSync(db,'[]');
let items=JSON.parse(fs.readFileSync(db)),sessions=new Map(),offset=0;
const save=()=>fs.writeFileSync(db,JSON.stringify(items,null,2));
const reply=(res,n,obj,headers={})=>{res.writeHead(n,{'Content-Type':'application/json','Cache-Control':'no-store',...headers});res.end(JSON.stringify(obj))};
const cookie=req=>Object.fromEntries((req.headers.cookie||'').split(';').map(x=>x.trim()).filter(Boolean).map(x=>{let i=x.indexOf('=');return[x.slice(0,i),decodeURIComponent(x.slice(i+1))]}));
const auth=req=>{let id=cookie(req).sid;return id&&sessions.get(id)>Date.now()};
const body=req=>new Promise((ok,no)=>{let s='';req.on('data',c=>{s+=c;if(s.length>50000)no(Error('Too large'))});req.on('end',()=>{try{ok(JSON.parse(s||'{}'))}catch{no(Error('Invalid JSON'))}})});
async function bot(method,data){if(!TOKEN)throw Error('Bot not configured');let r=await fetch(`https://api.telegram.org/bot${TOKEN}/${method}`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(data)}),j=await r.json();if(!j.ok)throw Error(j.description);return j.result}
async function notify(text){if(TOKEN&&ADMIN)try{await bot('sendMessage',{chat_id:ADMIN,text})}catch(e){console.error('Bot notification:',e.message)}}
async function botLoop(){if(!TOKEN||!ADMIN)return;try{let us=await bot('getUpdates',{offset,timeout:20,allowed_updates:['message']});for(let u of us){offset=Math.max(offset,u.update_id+1);let m=u.message;if(!m||String(m.chat.id)!==String(ADMIN))continue;let c=(m.text||'').split(/\s/)[0].split('@')[0];if(['/start','/help'].includes(c))await bot('sendMessage',{chat_id:ADMIN,text:'Report Engine commands:\\n/status — case counts\\n/recent — latest cases\\nThis bot tracks cases; it does not submit reports or ban accounts.'});if(c==='/status')await bot('sendMessage',{chat_id:ADMIN,text:`Total: ${items.length}\\nOpen: ${items.filter(x=>x.status==='Open').length}\\nReview: ${items.filter(x=>x.status==='Under review').length}\\nClosed: ${items.filter(x=>x.status==='Closed').length}`});if(c==='/recent')await bot('sendMessage',{chat_id:ADMIN,text:items.slice(0,8).map(x=>`${x.target} — ${x.reason} [${x.status}]`).join('\\n')||'No cases yet'})}}catch(e){console.error('Bot polling:',e.message);await new Promise(r=>setTimeout(r,4000))}setImmediate(botLoop)}
if(TOKEN&&ADMIN)botLoop();
const server=http.createServer(async(req,res)=>{let u=new URL(req.url,'http://localhost'),p=u.pathname;
try{
if(req.method==='GET'&&p==='/api/health')return reply(res,200,{ok:true,botConfigured:!!(TOKEN&&ADMIN)});
if(req.method==='POST'&&p==='/api/login'){let b=await body(req);if(String(b.password||'')!==PASS)return reply(res,401,{error:'Wrong password'});let id=crypto.randomBytes(32).toString('hex');sessions.set(id,Date.now()+43200000);return reply(res,200,{ok:true},{'Set-Cookie':`sid=${id}; HttpOnly; SameSite=Strict; Path=/; Max-Age=43200`})}
if(req.method==='POST'&&p==='/api/logout'){sessions.delete(cookie(req).sid);return reply(res,200,{ok:true},{'Set-Cookie':'sid=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0'})}
if(p.startsWith('/api/')&&!auth(req))return reply(res,401,{error:'Login required'});
if(req.method==='GET'&&p==='/api/reports')return reply(res,200,{reports:items});
if(req.method==='POST'&&p==='/api/reports'){let b=await body(req),target=String(b.target||'').trim().replace(/^@?/,'@'),reason=String(b.reason||''),reporter=String(b.reporter||'').trim();if(target.length<2||!reason||!reporter)return reply(res,400,{error:'Target, reason and reporter required'});let x={id:crypto.randomUUID(),target,reason,reporter,evidence:String(b.evidence||'').slice(0,2000),status:'Open',createdAt:new Date().toISOString()};items.unshift(x);save();await notify(`New case logged\\n${target}\\n${reason}\\nBy: ${reporter}`);return reply(res,201,{report:x})}
let m=p.match(/^\\/api\\/reports\\/([\\w-]+)$/);if(m&&req.method==='PATCH'){let b=await body(req),x=items.find(a=>a.id===m[1]);if(!x)return reply(res,404,{error:'Not found'});if(!['Open','Under review','Closed'].includes(b.status))return reply(res,400,{error:'Invalid status'});x.status=b.status;save();return reply(res,200,{report:x})}if(m&&req.method==='DELETE'){items=items.filter(x=>x.id!==m[1]);save();return reply(res,200,{ok:true})}
if(req.method==='GET'){let f=p==='/'?'index.html':path.basename(p),full=path.join(pub,f);return fs.readFile(full,(e,d)=>{if(e){res.writeHead(404);return res.end('Not found')}res.writeHead(200,{'Content-Type':f.endsWith('.html')?'text/html; charset=utf-8':'text/plain'});res.end(d)})}
reply(res,404,{error:'Not found'})
}catch(e){reply(res,400,{error:e.message})}});
server.listen(PORT,()=>console.log(`Listening on ${PORT}`));
