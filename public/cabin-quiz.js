import {cabinRequest,net} from './multiplayer.js';
const $=id=>document.getElementById(id);
const panel=$('quiz'),page=$('quiz-page');
let current,signature='',busy=false,epoch=0,lastPacket,opened=false;
export function enterQuiz(){
  opened=true;panel.hidden=false;page.hidden=false;page.inert=false;
  $('fold').textContent='收起';
  if(net.connected)syncQuiz();
  else submit();
}
export function leaveQuiz(){
  epoch++;busy=false;opened=false;panel.hidden=true;
  current=lastPacket=null;signature='';page.textContent='正在取题…';
}
export function syncQuiz(){
  if(!opened||busy||!net.state?.quiz||lastPacket===net.state)return;
  lastPacket=net.state;
  render(net.state.quiz);
}
export function expanded(){return opened&&!page.hidden}
$('fold').onclick=()=>{
  page.hidden=!page.hidden;
  $('fold').textContent=page.hidden?'继续答题':'收起';
};
const icon=i=>'<img src="/images/'+(i?'bubu':'yier')+'.jpg" alt="'+(i?'布布':'一二')+'">';
function render(q){
  const stamp=JSON.stringify([q.round,q.index,q.ready,q.answers,q.ownChoice,q.done]);
  if(stamp===signature)return;
  current=q;signature=stamp;
  const headline='<div class="quiz-meta"><span>'+(q.practice?'单人模拟':'双人同行')+' · '+Math.min(q.index+1,q.total)+' / '+q.total+'</span><b>默契 '+q.score+'</b></div>';
  if(q.done){
    page.innerHTML=headline+'<h2>心有灵犀</h2><p>有 '+q.score+' 道题，你们选了同一只熊。</p>'+(q.player===0?'<button data-do="restart">再来一局</button>':'<p>等待房主再开一局</p>');
    return;
  }
  const choices=[0,1].map(i=>'<button class="pick '+(q.ownChoice===i?'chosen':'')+'" data-do="answer" data-i="'+i+'" '+(q.ownChoice!==null?'disabled':'')+'>'+icon(i)+'</button>').join('');
  const reveal=q.answers&&'<div class="quiz-pair">'+icon(q.answers[q.player])+'<b>'+(q.answers[0]===q.answers[1]?'默契 +1':'各有想法')+'</b>'+icon(q.answers[1-q.player])+'</div><button data-do="next" '+(q.ready?'disabled':'')+'>'+(q.ready?'等对方继续…':q.index===q.total-1?'看看成绩':'下一题')+'</button>';
  page.innerHTML=headline+'<h2></h2>'+(reveal||'<div class="quiz-pair">'+choices+'</div>'+(q.ownChoice===null?'':'<p>已选好，等对方揭晓</p>'));
  page.querySelector('h2').textContent=q.question;
}
async function submit(action,choice){
  if(busy||!opened)return;
  const mark=epoch;
  busy=true;page.inert=true;
  try{
    const result=await cabinRequest(action,{choice,round:current?.round,index:current?.index});
    if(mark!==epoch)return;
    lastPacket=net.state;render(result);
  }catch{
    if(mark===epoch){
      signature='';
      page.innerHTML='<p>连接中断，刷新当前题目</p><button data-do="refresh">重试</button>';
    }
  }finally{
    if(mark===epoch){busy=false;page.inert=false}
  }
}
page.onclick=e=>{
  const btn=e.target.closest('[data-do]');
  if(btn)submit(btn.dataset.do==='refresh'?undefined:btn.dataset.do,Number(btn.dataset.i));
};
