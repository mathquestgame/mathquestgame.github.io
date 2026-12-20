// Math Quest parties: up to 4 classmates in one room, over Supabase Realtime broadcast.
// Privacy: only class nicknames are shared, there is no typed chat, and rooms have unguessable ids
// that the server only gives to members of the same class.
export const SAY=['Over here!','Help me!','Ready?','Let\u2019s go!','Nice one!','Heal up first','Thank you!','Good game!'];
const num=(v,a,b)=>{v=+v;return Number.isFinite(v)?Math.min(b,Math.max(a,v)):null};
const cleanNick=s=>String(s||'').replace(/[^\p{L}\p{N} ._'-]/gu,'').slice(0,20)||'Ally';
const AREA=/^(hub|w[0-4])$/;

export function initParty(G,w,box){
 const me=crypto.getRandomValues(new Uint32Array(2)).join('-').slice(0,20);
 const url=G.API.replace(/^https/,'wss').replace(/\/rest\/v1\/rpc\/$/,'/realtime/v1/websocket')+'?apikey='+G.PUB+'&vsn=1.0.0';
 let P=null,ws=null,ready=false,ref=0,tries=0,reT=0,lastSend=0,lastSig='',lastHost=0,lastSay=0,tm=0,beat=0,msg='';
 const mem=new Map();
 const cred=()=>({p_student:G.S.cls.sid,p_key:G.S.cls.skey});
 const topic=()=>'realtime:mq-'+P.room;
 const raw=(t,event,payload)=>{if(ws&&ws.readyState===1)ws.send(JSON.stringify({topic:t,event,payload,ref:String(++ref)}))};
 const send=(event,payload)=>{if(P&&ready)raw(topic(),'broadcast',{type:'broadcast',event,payload:{i:me,...payload}})};

 /* ---------- connection ---------- */
 function connect(){clearTimeout(reT);const room=P.room;const s=ws=new WebSocket(url);ready=false;
  s.onopen=()=>raw(topic(),'phx_join',{config:{broadcast:{self:false,ack:false},presence:{key:''},private:false}});
  s.onmessage=ev=>{if(s!==ws||!P)return;let m;try{m=JSON.parse(ev.data)}catch(e){return}if(m.topic!==topic())return;
   if(m.event==='phx_reply'&&!ready){if(m.payload&&m.payload.status==='ok'){ready=true;tries=0;msg='';lastSig='';tick();draw()}else{msg='The party room could not be opened. Trying again.';s.close()}}
   else if(m.event==='broadcast'&&m.payload)recv(m.payload.event,m.payload.payload||{});
   else if(m.event==='phx_error'||m.event==='phx_close')s.close()};
  s.onclose=()=>{if(s!==ws)return;ready=false;if(P&&P.room===room){tries++;msg='Reconnecting to your party…';draw();reT=setTimeout(()=>{if(P&&P.room===room)connect()},Math.min(15000,1000*2**Math.min(tries,4)))}}}
 function recv(ev,d){const id=String(d.i||'').slice(0,20);if(!id||id===me)return;
  if(ev==='bye'){drop(id);return}
  if(ev==='p'){const x=num(d.x,0,60),y=num(d.y,0,40);if(x==null||y==null||!AREA.test(d.a))return;let o=mem.get(id);
   if(!o){if(mem.size>=3)return;o={id,n:cleanNick(d.n)};mem.set(id,o);w.addOther(id,{name:o.n,x,y,a:d.a});G.toast(`${o.n} is in your party`);G.sfx('coin');lastSig='';o.fresh=1}
   Object.assign(o,{x,y,a:d.a,hp:num(d.h,0,100)??100,L:!!d.L,busy:!!d.c,dead:!!d.k,away:!!d.v,at:performance.now()});
   w.moveOther(id,{x,y,a:d.a,f:num(d.f,-10,10)||0,n:String(d.m||'')});
   if(d.e&&authority(d.a)===id)w.netElite(d.a,d.e);drawHud();if(o.fresh){o.fresh=0;draw()}return}
  if(!mem.has(id))return;const o=mem.get(id);
  if(ev==='h'){const dm=num(d.d,1,90);if(dm&&o.a===G.S.pos.a)w.netHit(Math.round(dm),authority(o.a)===me,!!d.s)}
  else if(ev==='k'){if(o.a===G.S.pos.a)w.netKill()}
  else if(ev==='q'){const t=SAY[d.q|0];if(t&&performance.now()-(o.q||0)>700){o.q=performance.now();w.say(id,t)}}}
 function drop(id){const o=mem.get(id);if(!o)return;mem.delete(id);w.dropOther(id);G.toast(`${o.n} left the party`);draw()}

 /* ---------- who runs the champion: the leader if present and watching, else the lowest id ---------- */
 function authority(a){const c=[];const s=w.self();if(s&&s.a===a)c.push({id:me,L:P&&P.leader,bad:s.v});for(const o of mem.values())if(o.a===a)c.push({id:o.id,L:o.L,bad:o.away});
  c.sort((p,q)=>p.bad-q.bad||q.L-p.L||(p.id<q.id?-1:1));return c.length?c[0].id:me}

 /* ---------- sending ---------- */
 function tick(){if(!P)return;const now=performance.now();for(const o of [...mem.values()])if(now-o.at>12000)drop(o.id);
  if(now-beat>25000){beat=now;raw('phoenix','heartbeat',{})}
  if(P.leader&&Date.now()-lastHost>60000&&G.S.cls){lastHost=Date.now();G.rpc('mq_party_host',{...cred(),p_area:areaId()}).catch(()=>{})}
  if(!ready)return;const s=w.self();if(!s)return;const el=mem.size&&authority(s.a)===me?w.eliteState():null;
  const body={n:P.nick,x:s.x,y:s.y,a:s.a,f:s.f,m:s.n,h:s.h,L:+P.leader,c:+s.c,k:+s.k,v:+s.v,...(el?{e:el}:{})};
  const sig=JSON.stringify([body.x,body.y,body.a,body.m,body.h,body.c,body.k,body.v,el&&[el.s,el.n,el.h,el.x,el.y]]),gap=now-lastSend;
  if(sig!==lastSig&&gap>=(mem.size?380:3000)||gap>=4000){lastSig=sig;lastSend=now;send('p',body)}}
 const areaId=()=>AREA.test(G.S.pos&&G.S.pos.a)?G.S.pos.a:'hub';

 /* ---------- joining and leaving ---------- */
 async function enter(fn,args){msg='Connecting…';draw();try{const j=await G.rpc(fn,{...cred(),...args});stop();P={id:j.party,room:j.room,leader:j.leader,nick:G.S.cls.nick};lastHost=Date.now();beat=performance.now();connect();tm=setInterval(tick,190);draw();drawHud()}
  catch(e){msg=G.em(e);if(e.message==='no_party')list();else draw()}}
 function stop(){if(P)send('bye',{});P&&clearInterval(tm);clearTimeout(reT);P=null;ready=false;tries=0;if(ws){const s=ws;ws=null;s.onmessage=s.onclose=null;setTimeout(()=>s.close(),80)}for(const id of mem.keys())w.dropOther(id);mem.clear();drawHud()}
 function leave(){const c=G.S.cls;stop();msg='You left the party.';if(c)G.rpc('mq_party_leave',cred()).catch(()=>{}).then(()=>list());else draw()}
 addEventListener('pagehide',()=>{if(P)send('bye',{})});

 /* ---------- panel ---------- */
 let open=false,rows=null;
 const el=id=>document.getElementById(id);
 async function list(){if(!G.S.cls||P)return draw();rows=null;draw();try{rows=await G.rpc('mq_party_list',cred())}catch(e){msg=G.em(e);rows=[]}draw()}
 const areaName=a=>a==='hub'?'Haven':(G.WORLDS[+String(a).slice(1)]||{}).name||'';
 function draw(){if(!open||!el('pBody'))return;const E=G.esc,m=msg?`<p class="alert" role="status">${E(msg)}</p>`:'';let h;
  if(!G.S.cls)h=`<p>Parties are for classmates. Join your teacher's class with a class code, then you can team up here.</p><div class="row"><button type="button" class="go" data-p="class">Join a class</button></div>`;
  else if(P)h=`${m}<p>Party <span class="code">${E(P.id)}</span> in ${E(G.S.cls.name)}. Classmates can join it from their own Party button.</p><ul class="plist"><li><b>${E(P.nick)}</b><span>You${P.leader?', leader':''}</span></li>${[...mem.values()].map(o=>`<li><b>${E(o.n)}</b><span>${o.L?'Leader, ':''}${E(areaName(o.a))}</span></li>`).join('')}</ul>${mem.size?'':'<p class="note">Waiting for classmates…</p>'}<p>Meet in the same land and find its champion near the entrance. While you cast a spell, your friends keep the champion busy.</p><h3>Say something</h3><div class="chips">${SAY.map((t,i)=>`<button type="button" data-p="say:${i}">${t}</button>`).join('')}</div><div class="row" style="margin-top:14px"><button type="button" class="ghost" data-p="leave">Leave party</button></div>`;
  else h=`${m}<p>Team up with up to 3 classmates from ${E(G.S.cls.name)} to defeat the champions, the toughest foes in each land.</p><div class="row"><button type="button" class="go" data-p="host">Start a party</button><button type="button" class="ghost" data-p="list">Refresh list</button></div><h3>Open parties in your class</h3>${rows==null?'<p class="note">Looking for parties…</p>':rows.length?`<ul class="plist">${rows.map(r=>`<li><b>${E(cleanNick(r.leader))}'s party</b><span>${+r.n} of 4 · ${E(areaName(r.area))}</span><button type="button" class="go" data-p="join:${E(r.party)}" ${r.n>=4?'disabled':''}>${r.n>=4?'Full':'Join'}</button></li>`).join('')}</ul>`:'<p class="note">No one has started a party yet.</p>'}`;
  el('pBody').innerHTML=h}
 function panel(){open=true;msg='';G.modal('<p class="k">Class party</p><h2 id="mT">Party up</h2><div id="pBody"></div>');if(G.S.cls&&!P)list();else draw()}
 el('modal').addEventListener('click',e=>{const b=e.target.closest('[data-p]');if(!b||b.disabled)return;const[a,v]=b.dataset.p.split(':');G.sfx('tick');
  if(a==='class'){G.closeModal();G.go('class')}else if(a==='host')enter('mq_party_host',{p_area:areaId()});else if(a==='join')enter('mq_party_join',{p_party:v});else if(a==='list'){msg='';list()}else if(a==='leave')leave();
  else if(a==='say'){G.closeModal();say(+v)}});
 function say(i){const now=performance.now();if(!P||now-lastSay<900)return;lastSay=now;send('q',{q:i});w.say(null,SAY[i])}

 const btn=document.createElement('button');btn.type='button';btn.className='pbtn3';btn.textContent='Party';btn.onclick=panel;
 const hud=document.createElement('ul');hud.className='phud3';hud.hidden=true;hud.setAttribute('aria-label','Party members');box.append(btn,hud);
 function drawHud(){btn.textContent=P?`Party ${mem.size+1}/4`:'Party';hud.hidden=!mem.size;hud.innerHTML=[...mem.values()].map(o=>`<li><b>${G.esc(o.n)}</b><i><u style="width:${o.hp}%"></u></i>${o.a!==areaId()?`<small>${G.esc(areaName(o.a))}</small>`:''}</li>`).join('')}

 return{panel,send,say,active:()=>!!P,size:()=>1+mem.size,isBoss:()=>!P||!mem.size||authority(areaId())===me,
  allies:()=>[...mem.values()].filter(o=>o.a===areaId()),names:()=>[...mem.values()].map(o=>o.n),_st:()=>({P,ready,mem:[...mem.values()],me})}}
