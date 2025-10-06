let ws;
const messagesEl = document.getElementById('messages');
const userEl = document.getElementById('user');
const textEl = document.getElementById('text');
const sendBtn = document.getElementById('send');

function connect() {
  ws = new WebSocket(`ws://${location.host}`);
  ws.onopen = () => addMsg('Système','Connecté au serveur');
  ws.onmessage = e => {
    try{
      const msg = JSON.parse(e.data);
      if(msg.type==='message') addMsg(msg.user, msg.text, msg.time);
    }catch{}
  };
  ws.onclose = () => {
    addMsg('Système','Déconnecté, tentative de reconnexion dans 5s...');
    setTimeout(connect,5000); // reconnect lent
  };
}

function addMsg(user,text,time){
  const div = document.createElement('div');
  div.textContent = `[${time||new Date().toLocaleTimeString()}] ${user}: ${text}`;
  messagesEl.appendChild(div);
  messagesEl.scrollTop = messagesEl.scrollHeight;
}

sendBtn.onclick = ()=>{
  if(!ws || ws.readyState!==WebSocket.OPEN) return;
  const user = userEl.value.trim() || 'Anonyme';
  const text = textEl.value.trim();
  if(!text) return;
  ws.send(JSON.stringify({type:'message',user,text}));
  textEl.value='';
};

connect();