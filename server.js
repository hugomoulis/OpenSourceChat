const express = require('express');
const http = require('http');
const fs = require('fs');
const path = require('path');
const WebSocket = require('ws');

const PORT = process.env.PORT || 3000;

const LOG_FILE = path.join(__dirname, 'logs.txt');          
const CONNECTION_FILE = path.join(__dirname, 'connections.txt'); 
const BANS_FILE = path.join(__dirname, 'bans.txt');

function normalizeIp(raw) { return raw?.startsWith('::ffff:') ? raw.split('::ffff:')[1] : raw || ''; }

function loadBans() {
  if (!fs.existsSync(BANS_FILE)) fs.writeFileSync(BANS_FILE, '', 'utf8');
  const data = fs.readFileSync(BANS_FILE, 'utf8').trim();
  return new Set(data ? data.split(/\r?\n/).map(l => l.trim()).filter(Boolean) : []);
}
function saveBans(set){ fs.writeFileSync(BANS_FILE, Array.from(set).join('\n') + (set.size?'\n':''),'utf8'); }

if(!fs.existsSync(LOG_FILE)) fs.writeFileSync(LOG_FILE,'','utf8');
if(!fs.existsSync(CONNECTION_FILE)) fs.writeFileSync(CONNECTION_FILE,'','utf8');

const bans = loadBans();
const clientsInfo = new Map();
let clientIdCounter = 1;

const app = express();
app.use(express.static(path.join(__dirname,'public')));
app.get('/logs',(req,res)=>fs.readFile(LOG_FILE,'utf8',(e,d)=>res.type('text/plain').send(e?'Erreur':d)));
app.get('/connections',(req,res)=>fs.readFile(CONNECTION_FILE,'utf8',(e,d)=>res.type('text/plain').send(e?'Erreur':d)));

const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

function appendLog(line){ fs.appendFile(LOG_FILE,line+'\n',()=>{}); }
function appendConnection(line){ fs.appendFile(CONNECTION_FILE,line+'\n',()=>{}); }
function sanitize(str){ return (''+str).replace(/[<>&"]/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;'}[c])); }

wss.on('connection',(ws,req)=>{
  const ip = normalizeIp(req.socket.remoteAddress);
  if(bans.has(ip)){ ws.close(1008,'Banned'); return; }
  const id = clientIdCounter++;
  clientsInfo.set(ws,{id,ip});
  appendConnection(`[${new Date().toISOString()}] CONNECT #${id} IP=${ip}`);
  
  ws.on('message', raw=>{
    try{
      const msg = JSON.parse(raw);
      if(msg?.type==='message'){
        const last = ws.lastMsgTime||0;
        const now = Date.now();
        if(now-last<2000) return; // rate-limit 1 msg / 2s
        ws.lastMsgTime = now;

        const time = new Date().toISOString();
        const user = sanitize(msg.user||'Anonyme');
        const text = sanitize(msg.text);
        appendLog(`[${time}] ${user} (IP=${ip}): ${text}`);
        const payload = {type:'message',user,text,time};
        wss.clients.forEach(c=>{ if(c.readyState===WebSocket.OPEN)c.send(JSON.stringify(payload)); });
      }
    }catch{}
  });

  ws.on('close',()=>{ 
    appendConnection(`[${new Date().toISOString()}] DISCONNECT #${id} IP=${ip}`);
    clientsInfo.delete(ws);
  });
});

// Admin console simple
const readline = require('readline');
const rlConsole = readline.createInterface({ input: process.stdin, output: process.stdout, prompt: '> ' });
rlConsole.prompt();
rlConsole.on('line', line=>{
  const parts = (line||'').trim().split(/\s+/);
  const cmd = parts[0]?.toLowerCase();
  if(!cmd){ rlConsole.prompt(); return; }

  if(cmd==='clear'){ fs.writeFileSync(LOG_FILE,'','utf8'); console.log('logs.txt vidé'); }
  else if(cmd==='banip'){ 
    const ip = parts[1]; 
    if(ip){ bans.add(ip); saveBans(bans); console.log(`IP ${ip} bannie`);
      wss.clients.forEach(c=>{ if(clientsInfo.get(c)?.ip===ip){ try{c.close(4003,'Banned');}catch{} clientsInfo.delete(c); }});
    } else console.log('Usage: banip <ip>');
  }
  else if(cmd==='unbanip'){ 
    const ip = parts[1];
    if(ip){ if(bans.delete(ip)){ saveBans(bans); console.log(`IP ${ip} débannie`);}else console.log('IP non trouvée');} 
    else console.log('Usage: unbanip <ip>'); 
  }
  else if(cmd==='clients'){ 
    console.log('Clients connectés:'); clientsInfo.forEach(v=>console.log(`  #${v.id} IP=${v.ip}`));
  }
  else console.log('Commande inconnue. stop, clear, banip <ip>, unbanip <ip>, clients');
  rlConsole.prompt();
});

server.listen(PORT,()=>console.log(`HugoChat en ligne sur port ${PORT}`));