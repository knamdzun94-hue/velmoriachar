import {cast,fields,limit,moduleName,data,read,parse,prompts,endpoint} from './engine.js';

const ctx=()=>SillyTavern.getContext();
const demo=false;
const sheet=new URL('./garden.css',import.meta.url).href;
const host=document.createElement('div');
host.id='velmoria-garden';
const root=host.attachShadow({mode:'open'});
root.innerHTML=`<link rel="stylesheet" href="${sheet}"><div id="garden"></div>`;
const panel=root.querySelector('#garden');
const icons={
 heart:'M12 21C8 17 2 13 2 7.8A5.3 5.3 0 0 1 12 5a5.3 5.3 0 0 1 10 2.8C22 13 16 17 12 21ZM5.5 8Q5.5 6 8 6',
 shield:'M12 2Q17 5 21 5C21 15 18 19 12 22C6 19 3 15 3 5Q7 5 12 2ZM8 12l3 3 5-6',
 bond:'M12 12C6 2 1 7 1 12s5 10 11 0 11-5 11 0-5 10-11 0Z',
 eye:'M1.5 12Q12-2 22.5 12Q12 26 1.5 12ZM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM12 2v2M4 4l2 2M20 4l-2 2',
 moon:'M19 16A9 9 0 0 1 9 3a9.6 9.6 0 1 0 10 13ZM17 2l1.5 4L22 7l-3.5 1.5L17 12l-1-3.5L12 7l4-1Z',
 thorn:'M12 22C3 21 0 13 6 7q0 5 3 5c-1-5 4-6 2-11 7 3 4 9 7 10q2-1 1-4c5 8 0 14-7 15Zm0 0q-5-2 0-8 5 5 0 8Z',
 settings:'M4 6h3m4 0h9M4 12h9m4 0h3M4 18h3m4 0h9M11 6a2 2 0 1 1-4 0 2 2 0 0 1 4 0ZM17 12a2 2 0 1 1-4 0 2 2 0 0 1 4 0ZM11 18a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z',
 down:'M5 9l7 7 7-7', up:'M5 15l7-7 7 7',
 edit:'M4 16 17 3l4 4-13 13-5 1ZM14 6l4 4M4 16l4 4',
 sparkle:'M10 3Q10 12 1 13Q10 14 10 23Q11 14 19 13Q11 12 10 3ZM19 1v7M15.5 4.5h7',
 back:'M10 5l-7 7 7 7M3 12h18',undo:'M4 9h10a6 6 0 0 1 0 12H9M9 4 4 9l5 5',close:'M5 5l14 14m0-14L5 19',
 check:'M3 12l6 6L21 6',pen:'M4 21 16 9M6 19Q1 4 22 2Q21 10 17 14l-5 1 2 2Q10 20 6 19Z',
};
const ic=n=>`<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${icons[n]}"/></svg>`;
const esc=t=>String(t??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const branch=`<svg class="branch" viewBox="0 0 116 34" aria-hidden="true"><g fill="none" stroke="#ac8044" stroke-width="1.25"><path d="M4 19Q38 11 69 20T112 14M52 16Q68 3 83 10M32 16Q45 30 62 24"/></g><g fill="#54806a"><path d="M96 21Q88 14 81 16Q87 23 96 21M75 9Q68-1 60 4Q67 10 75 9M65 10Q54 11 50 4Q60 4 65 10M50 25Q38 24 40 32Q48 31 50 25M69 21Q72 30 85 29Q77 22 69 21M31 16Q24 6 14 10Q22 16 31 16M92 21Q100 30 110 24Q102 20 92 21M101 18Q100 5 111 3Q110 14 101 18"/></g><g fill="#c57f62"><circle cx="84" cy="10" r="3"/><circle cx="90" cy="7" r="2"/><circle cx="62" cy="24" r="2.5"/></g><path fill="#b18338" d="M4 13 6 18 11 20 6 21 4 26 2 21-2 20 2 18Z"/></svg>`;
let page='home',notice='',busy=null,target='',clock,waiting,observer,enabledControl;
const autoChats=new Set();
const apiKeys=new Map();
const chatKey=c=>JSON.stringify([c.groupId??null,c.characterId??null,c.getCurrentChatId?.()??c.chatId??c.chatMetadata?.chat_id??c.chat?.[0]?.send_date]);
const conf=()=>ctx().extensionSettings[moduleName]||{provider:'main',model:'',endpoint:'',profile:''};
const profiles=()=>{
 try{
  const c=ctx(),list=c.ConnectionManagerRequestService?.getSupportedProfiles?.()||c.extensionSettings.connectionManager?.profiles;
  return Array.isArray(list)?list:[];
 }catch{return []}
};;
const currentAuto=()=>autoChats.has(chatKey(ctx()));
const mode=()=>demo?'Демо':conf().provider==='extra'?'Extra API':conf().provider==='profile'?'Профиль ST':'Основной API';
const current=()=>read(ctx());
function save(){
 try{Promise.resolve(ctx().saveMetadata()).catch(saveError)}catch{saveError()}
}
function saveError(){notice='Не удалось сохранить чат. Проверь подключение к SillyTavern.';paint()}
function button(id,icon,label,cl=''){return `<button type="button" data-go="${id}" class="${cl}" aria-label="${label}" title="${label}">${ic(icon)}${cl==='bare'?'':'<span>'+label+'</span>'}</button>`}
function paint(){
 const c=ctx(),d=data(c),t=read(c),h=cast.find(x=>x.id===d.hero)||cast[0];
 const actor=t.state[h.id],editing=page==='edit',open=d.open;
 const tab=cast.map(x=>`<button type="button" class="tab" data-go="pick-${x.id}" aria-pressed="${h===x}">${x.short}${t.entry?.changes?.[x.id]?'<i aria-label="Есть изменения">✦</i>':''}</button>`).join('');
 const bars=fields.map(([id,n,color,hi,icon],i)=>{
  const v=actor.v[i],delta=v-t.before[h.id].v[i];
  return `<label class="stat" style="--a:${color};--b:${hi};--v:${v}%">
    <span class="statline">${ic(icon)}<span>${n}</span>${!editing&&delta?' <small>'+(delta>0?'+':'')+delta+'</small>':''}<b>${v}</b></span>
    ${editing?`<input type="range" min="0" max="100" value="${v}" aria-label="${n}">`:`<span class="rail" role="meter" aria-label="${n}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${v}"><u></u></span>`}</label>`
 }).join('');
 const why=actor.note||'Пока без заметок. Можно выставить чувства вручную или разобрать последнюю сцену.';
 const header=`<div class="top"><div class="flies">${Array.from({length:11},(_,i)=>`<i style="left:${(13+31*i)%94}%;top:${(7+53*i)%93}%;animation-delay:-${i*.53}s"></i>`).join('')}</div>
 <button type="button" class="fold" data-go="fold" aria-expanded="${open}">${ic('moon')}<span><small>ВЕЛМОРИЯ</small><strong>Сад чувств</strong></span>${!open?'<em>'+h.short+'</em>':''}</button>
 ${button('settings',page==='settings'?'back':'settings',page==='settings'?'Назад':'Настройки','bare')}${button('fold',open?'up':'down',open?'Свернуть':'Развернуть','bare')}</div>`;
 const foot=`<div class="foot"><button type="button" class="indicator" data-go="settings"><i class="${currentAuto()?'on':''}"></i>${currentAuto()?'Авто':'Вручную'} · ${mode()}</button>
 ${busy?button('cancel','close','Остановить'):button('edit','edit','Изменить')+button('analyze','sparkle',t.entry?'Пересчитать':'Разобрать','primary')}</div>`;
 const bottom=editing?`<div class="edit-note"><input name="note" aria-label="Заметка" maxlength="155" placeholder="Что повлияло на чувства?" value="${esc(actor.note)}"></div>
 <div class="foot">${button('back','back','Назад')}${button('save','check','Сохранить','primary')}</div>`:
 `<div class="note">${ic('pen')}<span>${esc(why)}</span></div>${foot}`;
 const main=`${editing?'':`<nav aria-label="Герои">${tab}</nav>`}
 <div class="paper"><div class="name">${branch}<h2>${h.name}</h2>${branch}</div>
 <div class="stats">${bars}</div>${bottom}</div>`;
 const msg=busy?'Разбираю последнюю сцену…':notice;
 panel.innerHTML=`<section class="book ${open?'':'shut'}">${header}${open?(page==='settings'?options(d,t):main):''}
 ${open&&msg?`<div role="status" class="msg">${esc(msg)}</div>`:''}</section>`;
}
function options(d,t){
 const p=conf(),ps=profiles();
 return `<div class="paper settings"><div class="name">${branch}<h2>Настройки</h2>${branch}</div>
 ${demo?'<p>Пример с вымышленными значениями. Кнопка «Разобрать» имитирует анализ без сети. В расширении здесь выбирается основной API, профиль ST или Extra API.</p>':`
 <label>Кто оценивает сцену<select name="provider">
 ${[['main','Основной API SillyTavern'],['profile','Отдельный профиль SillyTavern'],['extra','Extra API · совместимый с OpenAI']].map(([k,v])=>`<option value="${k}" ${p.provider===k?'selected':''}>${v}</option>`).join('')}</select></label>
 <div data-for="profile" ${p.provider!=='profile'?'hidden':''}><label>Профиль Connection Manager<select name="profile"><option value="">Выбери профиль</option>${ps.map(x=>`<option value="${esc(x.id)}" ${String(x.id)===p.profile?'selected':''}>${esc(x.name)}</option>`).join('')}</select></label><p>Создай профиль в менеджере подключений ST. Основной чат останется на своей модели.</p></div>
 <div data-for="extra" ${p.provider!=='extra'?'hidden':''}>
 <label>Адрес API<input name="endpoint" type="url" autocomplete="off" placeholder="https://…/v1" value="${esc(p.endpoint)}"></label>
 <label>Модель<input name="model" placeholder="ID модели" value="${esc(p.model)}"></label>
 <label>Ключ API<input name="token" type="password" autocomplete="new-password" placeholder="${apiKeys.has(p.endpoint)?'В памяти вкладки • пустое поле сохранит ключ':'Оставь пустым для локального API'}"></label>
 <p>Нужен доступ из браузера (CORS). Ключ живёт до перезагрузки. ${apiKeys.size?'<button type="button" data-go="forget">Забыть ключи</button>':''}</p></div>
 <label class="check"><input type="checkbox" name="auto" ${currentAuto()?'checked':''}>Авторазбор новых ответов до перезагрузки</label>
 <p>Каждый разбор — отдельный запрос. Выбранная модель получит до трёх сообщений, имя игрока, краткие черты героев и значения шкал. Возможны расходы. Выбор API общий. Авторазбор включается для этого чата.</p>`}
 <label class="check"><input type="checkbox" name="follow" ${d.follow?'checked':''}>Показывать героя с самым большим изменением</label>
 <p>Все шкалы независимы, от 0 до 100. Повторный разбор заменяет результат последней сцены, включая ручные правки к ней.</p>
 <div class="foot">${button('back','back','Назад')}${t.entry?button('undo','undo','Снять оценки'):''}${button('apply','check','Применить','primary')}</div></div>`
}


function cancel(){
 if(busy){busy.controller.abort();busy=null}
}
const $=key=>panel.querySelector('[name="'+key+'"]');
function optionsSave(){
 const c=ctx(),d=data(c,true);
 if(!demo){
  const provider=$('provider').value,profile=$('profile').value,model=$('model').value.trim();
  let url=conf().endpoint||'';
  if(provider==='extra'){
   try{url=endpoint($('endpoint').value)}catch{throw Error('Введи адрес HTTPS либо локальный адрес с портом.')}
   if(!model)throw Error('Укажи модель Extra API.');
   const token=$('token').value.trim();
   if(token)apiKeys.set(url,token);
  }
  if(provider==='profile'&&(!profile||!c.ConnectionManagerRequestService?.sendRequest))throw Error('Нужен доступный профиль Connection Manager. Можно выбрать Extra API.');
  if(JSON.stringify([provider,url,profile,model])!==JSON.stringify([conf().provider,conf().endpoint,conf().profile,conf().model]))autoChats.clear();
  c.extensionSettings[moduleName]={provider,profile,model,endpoint:url};
  c.saveSettingsDebounced();
  if($('auto').checked)autoChats.add(chatKey(c));else autoChats.delete(chatKey(c));
 }
 d.follow=$('follow').checked;
 save();page='home';notice='Настройки сохранены.';
}
async function request(c,t,signal){
 if(demo){
  await new Promise(done=>setTimeout(done,480));
  return JSON.stringify({changes:[{id:'edgar',d:[2,4,1,0,-2,0],why:'Ты оставила ему выбор. Эдгар впервые сам попросил тебя задержаться.'}]});
 }
 const p=conf(),messages=prompts(c,t);
 if(p.provider==='extra'){
  const url=endpoint(p.endpoint),token=apiKeys.get(url);
  const headers={'Content-Type':'application/json'};
  if(token)headers.Authorization='Bearer '+token;
  const r=await fetch(url,{method:'POST',headers,signal,credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',body:JSON.stringify({model:p.model,messages,stream:false,max_tokens:650})});
  if(!r.ok)throw Error('HTTP '+r.status);
  return (await r.json()).choices?.[0]?.message?.content;
 }
 if(p.provider==='profile'){
  const r=await c.ConnectionManagerRequestService.sendRequest(p.profile,messages,650,{stream:false,extractData:true,signal,includePreset:false});
  return r?.content??r?.choices?.[0]?.message?.content??r;
 }
 return c.generateRaw({systemPrompt:messages[0].content,prompt:messages[1].content,responseLength:650});
}
async function analyze(automatic=false){
 const c=ctx(),t=read(c),d=data(c);
 if(busy||!d.on||!t.key||page!=='home'||(automatic&&(!currentAuto()||t.entry)))return;
 if(t.entry&&!automatic&&!demo&&!confirm('Заменить оценки последней сцены, включая её ручные правки?'))return;
 const task={controller:new AbortController(),chat:chatKey(c),key:t.key};
 busy=task;notice='';paint();
 let timer;
 try{
  const raw=await Promise.race([request(c,t,task.controller.signal),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('timeout')),75000)})]);
  if(task!==busy||chatKey(ctx())!==task.chat||current().key!==t.key||!data(ctx()).on)return;
  let changes;
  try{changes=parse(raw,t.before)}catch{throw Error('format')}
  const db=data(ctx(),true);
  db.turns[t.key]={changes};
  const magnitude=id=>changes[id].v.reduce((s,x,k)=>s+Math.abs(x-t.before[id].v[k]),0);
  const ids=Object.keys(changes).sort((a,b)=>magnitude(b)-magnitude(a));
  if(db.follow&&ids.length)db.hero=ids[0];
  notice=ids.length?'Изменения · '+ids.map(id=>cast.find(h=>h.id===id).short).join(', '):'В этой сцене чувства не изменились.';
  save();
 }catch(err){
  if(task!==busy)return;
  const msg=String(err?.message);
  notice=msg==='format'?'Модель не вернула оценки в формате JSON. Шкалы сохранены.':msg==='timeout'?'Время ожидания вышло. Оценки без изменений.':(/^HTTP \d+$/.test(msg)?msg+' · ':'')+'Разбор не удался. Проверь подключение, модель и ключ. Для прямого API нужен CORS.';
 }finally{
  clearTimeout(timer);
  if(busy===task){busy=null;task.controller.abort();paint()}
 }
}
panel.addEventListener('input',e=>{
 const el=e.target;
 if(el.type==='range')el.closest('label').querySelector('b').textContent=el.value;
 if(el.name==='provider')panel.querySelectorAll('[data-for]').forEach(box=>box.hidden=box.dataset.for!==el.value);
});
panel.addEventListener('click',e=>{
 const action=e.target.closest('button')?.dataset.go;
 if(!action)return;
 e.preventDefault();e.stopPropagation();
 const c=ctx(),d=data(c),t=read(c);
 if(!d.on||target!==chatKey(c)+t.key)return refresh();
 notice='';
 if(action==='analyze')return void analyze();
 if(action==='cancel'){cancel();notice='Оценки оставлены без изменений.'}
 if(action==='fold'){d.open=!d.open;page='home';save()}
 else if(action.startsWith('pick-')){d.hero=action.slice(5);save()}
 else if(action==='settings'){if(busy)return;page=page==='settings'?'home':'settings';d.open=true;save()}
 else if(action==='back')page='home';
 else if(action==='edit'){page='edit'}
 else if(action==='apply'){
   try{optionsSave()}catch(err){panel.querySelector('.msg')?.remove();const el=document.createElement('div');el.className='msg';el.textContent=err.message;panel.querySelector('section').appendChild(el);return}
 }
 else if(action==='forget'){apiKeys.clear();notice='Ключи удалены из памяти вкладки.'}
 else if(action==='undo'){
   if(!confirm('Снять все оценки у последнего ответа? Текст останется на месте.'))return;
   delete d.turns[t.key];save();page='home';
 }
 else if(action==='save'){
   const v=Array.from(panel.querySelectorAll('input[type=range]'),el=>limit(+el.value));
   const changes={...t.entry?.changes,[d.hero]:{v,note:$('note').value.trim()||'Оценки изменены вручную.'}};
   d.turns[t.key]={changes};save();page='home';
 }
 paint()
});
// Keep one card outside the message text. ST can replace the rendered message when swiping.
function refresh(){
 const c=ctx(),d=data(c),t=d.on?read(c):{key:'',i:c.chat?.findLastIndex(m=>!m.is_user&&!m.is_system&&m.mes?.trim())??-1},id=chatKey(c)+t.key;
 if(enabledControl){
  enabledControl.textContent=d.on?'Скрыть в этом чате':'Включить в этом чате';
  enabledControl.disabled=t.i<0&&!d.on;
  enabledControl.title=t.i<0?'Дождись ответа персонажа':'';
 }
 if(id!==target){target=id;page='home';notice='';cancel()}
 if(!d.on||!t.key){host.remove();return}
 const row=document.querySelector('#chat .mes[mesid="'+t.i+'"]');
 if(!row){host.remove();return}
 const block=row.querySelector('.mes_block')||row;
 const chat=document.querySelector('#chat');
 const bottom=chat.scrollHeight-chat.scrollTop-chat.clientHeight<50;
 if(host.parentNode!==block)block.appendChild(host);
 if(page==='home'||!panel.firstChild)paint();
 if(bottom&&!demo)requestAnimationFrame(()=>{if(chat.isConnected)chat.scrollTop=chat.scrollHeight});
}
function schedule(){clearTimeout(clock);clock=setTimeout(refresh,90)}
function mount(){
 const box=document.querySelector('#extensions_settings2')||document.querySelector('#extensions_settings');
 if(box&&!document.getElementById('velmoria-switch')){
   const line=document.createElement('div');line.id='velmoria-switch';
   line.innerHTML='<strong>☾ Велмория · Сад чувств</strong><button type="button" class="menu_button"></button>';
   enabledControl=line.querySelector('button');
   enabledControl.onclick=()=>{
     const c=ctx(),d=data(c,true);d.on=!d.on;d.open=true;page='home';cancel();
     if(!d.on){autoChats.delete(chatKey(c));pending=null;clearTimeout(waiting)}
     save();refresh();
     if(d.on)host.scrollIntoView({block:'nearest'});
   };
   box.appendChild(line);
 }
 if(!observer&&document.querySelector('#chat')){
   observer=new MutationObserver(records=>{
     if(data(ctx()).on&&!host.isConnected&&records.some(r=>[...r.addedNodes].some(n=>n.nodeType===1&&(n.matches('.mes')||n.querySelector('.mes')))))schedule();
   });
   observer.observe(document.querySelector('#chat'),{childList:true,subtree:true});
 }
 refresh()
}
const {eventSource:bus,eventTypes:E}=ctx();
let pending=null, pendingSince=0;
function received(id){
 const c=ctx();
 if(!data(c).on||!currentAuto())return;
 const t=read(c);
 if(!t.key||t.entry||t.i!==c.chat.length-1||Number.isInteger(id)&&id!==t.i)return;
 pending=chatKey(c)+t.key;pendingSince=Date.now();
 schedule();
 queue();
}
function queue(){
 clearTimeout(waiting);
 waiting=setTimeout(()=>{
   if(!pending)return;
   const c=ctx(),t=read(c);
   if(pending!==chatKey(c)+t.key){pending=null;return}
   if(Date.now()-pendingSince<12000&&document.querySelector('#mes_stop:not([hidden])')?.getClientRects().length){queue();return}
   pending=null;refresh();void analyze(true);
 },700)
}
for(const n of ['CHAT_CHANGED','CHARACTER_MESSAGE_RENDERED','MESSAGE_SWIPED','MESSAGE_EDITED','MESSAGE_DELETED','GENERATION_ENDED','MORE_MESSAGES_LOADED']){
 if(E[n])bus.on(E[n],()=>{
   if(n==='CHAT_CHANGED'){pending=null;cancel();target='';host.remove()}
   schedule();if(n==='GENERATION_ENDED'&&pending)queue();
 });
}
bus.on(E.MESSAGE_RECEIVED,received);
if(E.APP_READY)bus.on(E.APP_READY,mount);
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();

