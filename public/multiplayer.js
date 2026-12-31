const $=id=>document.getElementById(id);
const key='new-year-room';
const target=new URLSearchParams(location.search).get('room');
let session;
try {session=JSON.parse(localStorage.getItem(key))}catch{}
if(session?.practice || (target && target!==session?.code))session=null;
export const net={player:0,state:null,offset:0,connected:!!session,action:null};
let creating=false;

function update(){
  $('online').hidden=!session;
  $('offline').hidden=!!session;
  $('notice').textContent='';
  if(session){
    $('code').textContent=session.code;
    $('link').value=location.origin+'/ride?room='+session.code;
  }
}
function clear(){
  session=null;
  localStorage.removeItem(key);
  location.replace('/ride');
}
$('leave').onclick=()=>{if(confirm('退出当前双人房间？'))clear()};
$('invite').onclick=()=>{update();$('room').showModal()};
$('close').onclick=()=>$('room').close();
$('copy').onclick=async()=>{
  try{await navigator.clipboard.writeText($('link').value);$('notice').textContent='已复制邀请链接'}
  catch{$('link').select();$('notice').textContent='请选择并复制链接'}
};
async function enter(code){
  if(creating)return;
  creating=true;
  try{
    const res=await fetch('/api/rooms'+(code?'/'+code+'/join':''),{
      method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({timeZone:Intl.DateTimeFormat().resolvedOptions().timeZone})
    });
    const data=await res.json();
    if(!res.ok)throw new Error(data.error);
    session={token:data.token,code:data.state.code};
    localStorage.setItem(key,JSON.stringify(session));
    location.replace('/ride'+(code?'':'?invite=1'));
  }catch(e){$('notice').textContent=e.message;creating=false}
}
$('go').onclick=()=>enter();
$('join').onsubmit=e=>{e.preventDefault();enter($('join').elements.room.value)};
if(!session&&/^\d{6}$/.test(target)){
  $('join').elements.room.value=target;
  $('invite').click();
}
if(session&&location.search.includes('invite=1')){
  history.replaceState(null,'','/ride');$('invite').click();
}
export function connect(pos){
  if(!session){$('status').textContent='单人漫游';return}
  let initialized=false;
  async function tick(){
    const start=Date.now(), action=net.action;
    try{
      const res=await fetch('/api/rooms/'+session.code+'/park',{
        method:'POST',headers:{Authorization:'Bearer '+session.token,'Content-Type':'application/json'},
        body:JSON.stringify(initialized?{...pos,action,tripStart:net.state?.trip?.start}:{}),signal:AbortSignal.timeout(3500)
      });
      if([401,404].includes(res.status))return clear();
      if(!res.ok)throw Error();
      const state=await res.json();
      const offset=state.serverTime-(start+Date.now())/2;
      net.offset=initialized?net.offset*.9+offset*.1:offset;
      net.player=state.player;
      if(!initialized) Object.assign(pos,state.people[state.player]);
      initialized=true;
      net.state=state;
      if(net.action===action)net.action=null;
      const peer=state.people[1-state.player];
      $('status').textContent=session.code+' · '+(state.serverTime-peer.seen<4500?'两人同行':state.joined?'等对方入园':'等待加入');
    }catch{$('status').textContent='正在重连…'}
    setTimeout(tick,Math.max(18,110-(Date.now()-start)));
  }
  tick();
}

let demo;
export async function cabinRequest(action, body){
  if(!session&&!demo){
    const res=await fetch('/api/rooms',{
      method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({practice:true,timeZone:Intl.DateTimeFormat().resolvedOptions().timeZone})
    });
    if(!res.ok)throw Error();
    const data=await res.json();
    demo={code:data.state.code,token:data.token};
    return data.state;
  }
  const room=session||demo;
  const res=await fetch('/api/rooms/'+room.code+(action?'/'+action:''),{
    method:action?'POST':'GET',headers:{Authorization:'Bearer '+room.token,'Content-Type':'application/json'},
    body:action?JSON.stringify(body):undefined,signal:AbortSignal.timeout(5500)
  });
  if(!res.ok){
    if(!session&&res.status===404)demo=null;
    throw Error();
  }
  return res.json();
}
