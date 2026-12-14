const element = identifier=>document.getElementById(identifier)
const paths = ['M4 5h16v12H4z M8 21h8 M12 17v4','M12 3v7m-7 5v-5h14v5M2 15h6v6H2zM16 15h6v6h-6z','M13 2 4 14h7l-1 8 10-13h-8z','M3 4h18v6H3zM3 14h18v6H3zM6 7h2m-2 10h2','M3 4h18v16H3zM3 10h18M10 10v10','M10 3a7 7 0 1 0 .1 0M15 15l6 6','M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 14v3','M4 6a10 10 0 1 1-1 10M4 2v5h5M12 7v6l3 2','M3 4h18v16H3zM9 4v16M15 4v16','M2 3h13v13H2zM19 8h3v13H9v-2','M3 7h17l-4-4M21 17H4l4 4','M20 10a8 8 0 1 0-2 8M20 4v6h-6','M2 3h3l3 13h11l3-9H6M10 20h.1M18 20h.1','M3 4h18v13H9l-6 4z','M3 4h18v16H3zM10 9l5 3-5 3z','M12 2a10 10 0 1 0 .1 0M2 12h20M12 2q-9 10 0 20 9-10 0-20','M2 12h5l3-9 4 18 3-9h5','M6 4l13 8-13 8z','M8 5v14M16 5v14','M6 5v14M18 5l-9 7 9 7z','M18 5v14M6 5l9 7-9 7z','M3 4q6-2 9 1 3-3 9-1v16q-6-2-9 1-3-3-9-1zM12 5v16','M4 12l5 5 11-11']
function icon(index){return '<svg width="18" height="18" viewBox="0 0 24 24" stroke="currentColor" fill="'+(index===17?'currentColor':'none')+'" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[index]+'"/></svg>'}
const groups=['Основы|Fundamentals|기초','PostgreSQL','Архитектура сервисов|Service design|서비스 설계']
let saved={}
try{saved=JSON.parse(localStorage.getItem("systemlab")||'{}')}catch{}
if(!saved||typeof saved!=='object')saved={}
function validLesson(index){return Number.isInteger(index)&&index>=0&&index<curriculum.length}
let language=[0,1,2].includes(saved.language)?saved.language:0, lesson=validLesson(saved.lesson)?saved.lesson:0, completed=Array.isArray(saved.completed)?Array.from(new Set(saved.completed.filter(validLesson))):[], step=0, tab=0, timer=null, speed=1
function remember(){try{localStorage.setItem('systemlab',JSON.stringify({language,lesson,completed}))}catch{}}
function translate(value){let parts=typeof value==='string'?value.split('|'):value;return parts[language]||parts[0]}
function group(index){return translate(groups[index<4?0:index<10?1:2])}
function current(){return selectedCase?caseSection():curriculum[lesson]}
function stage(index){return current()[3+index*2]}
function title(index){return stage(index)[language+1]}
function navigation(){
const query=element('search').value.trim().toLowerCase()
let previous='',output=''
curriculum.forEach((section,index)=>{
if(query&&!JSON.stringify([section,terms[index]]).toLowerCase().includes(query))return
if(previous!==group(index)){previous=group(index);output+='<h4>'+previous+'</h4>'}
output+='<button class="'+(index===lesson&&!companyMode?'active':'')+'" onclick="choose('+index+')">'+icon(index)+translate(section[0])+(completed.includes(index)?'<span>✓</span>':'')+'</button>'
})
document.querySelector('nav').innerHTML=output||'<p>'+translate('Нет совпадений|No results|결과 없음')+'</p>'
}
function choose(index){if(!validLesson(index))return;selectedCase=null;companyMode=false;pause();lesson=index;step=0;tab=0;element('side').classList.remove('open');element('search').value='';render();window.scrollTo(0,0);document.querySelector('nav .active')?.scrollIntoView({block:'nearest'})}
function render(){
document.documentElement.lang=['ru','en','ko'][language]
element('languages').innerHTML=['RU','EN','한국어'].map((label,index)=>'<button onclick="pause();language='+index+';render()" class="'+(language===index?'active':'')+'">'+label+'</button>').join('')
element('progress').innerHTML=translate('Пройдено|Completed|학습 완료')+' '+completed.length+' / 17 <progress value="'+completed.length+'" max="17"></progress>'
element('search').placeholder=translate('Поиск по курсу|Search lessons|학습 내용 검색')
element('menu').ariaLabel=translate('Темы|Topics|주제')
navigation()
element('companies').innerHTML=icon(4)+translate('Компании|Companies|기업별 사례')
element('companies').className=companyMode?'active':''
document.querySelector('article').className=companyMode?'caseview':''
if(companyMode){remember();companiesView();return}
element('topic').textContent=group(lesson)+'   /   '+translate('Урок|Lesson|학습')+' '+(lesson+1)+' '+translate('из|of|/')+' 17'
document.querySelector('h1').textContent=translate(current()[0])
element('summary').textContent=translate(current()[1])
element('tabs').innerHTML=['Симуляция|Simulation|시뮬레이션','Разбор|Study notes|개념 정리','Практика|Practice|실습'].map((label,index)=>'<button class="'+(tab===index?'active':'')+'" onclick="pause();tab='+index+';render()">'+icon([17,21,4][index])+translate(label)+'</button>').join('')
if(tab===0){element('content').innerHTML='<div class="panel"><div id="scene"></div><div class="controls"></div></div><div id="explain" aria-live="polite"></div>';draw()}
if(tab===1){notes();glossary()}
if(tab===2)practice()
document.querySelector('footer').innerHTML='<button class="secondary" onclick="mark()">'+icon(22)+translate(completed.includes(lesson)?'Пройдено|Completed|학습 완료':'Отметить пройденным|Mark complete|완료 표시')+'</button><button class="primary" onclick="choose('+(lesson+1)%17+')">'+translate(lesson===16?'К началу|First lesson|첫 학습':'Следующий урок|Next lesson|다음 학습')+'</button>'
remember()
}
function mark(){if(completed.includes(lesson))completed=completed.filter(value=>value!==lesson);else completed.push(lesson);render()}
function pause(){clearTimeout(timer);timer=null}
function jump(index){if(!Number.isInteger(index)||index<0||index>3)return;pause();step=index;draw()}
function play(){if(timer){pause();document.querySelector('#scene svg').pauseAnimations();controls();return}
if(step===3)step=0
advance()}
function advance(){timer=setTimeout(()=>{if(step===3){pause();document.querySelector("#scene svg").pauseAnimations();controls();return}step++;advance()},7000/speed);draw()}
function changeSpeed(){speed=speed===1?1.5:speed===1.5?2:1;if(timer){pause();advance()}else draw()}
function controls(){
document.querySelector('.controls').innerHTML='<button class="primary" onclick="play()">'+icon(timer?18:17)+translate(timer?'Пауза|Pause|일시 정지':step===3?'Повторить|Replay|다시 보기':'Запустить|Play|재생')+'</button>'+[-1,1].map(direction=>'<button class="square" aria-label="'+translate(direction===1?'Далее|Next|다음':'Назад|Previous|이전')+'" onclick="jump('+(step+direction)+')" '+(step+direction<0||step+direction>3?'disabled':'')+'>'+icon(direction===1?20:19)+'</button>').join('')+'<div class="track">'+[0,1,2,3].map(index=>'<button title="'+title(index)+'" class="'+(index<=step?'past':'')+'" onclick="jump('+index+')"></button>').join('')+'</div><span class="small">'+translate('Шаг|Step|단계')+' '+(step+1)+' / 4</span><button class="square" onclick="changeSpeed()">'+speed+'×</button>'
}
function block(width,height,offset,colors){
let depth=width*.42
return `<g transform="translate(0 ${offset})"><path fill="${colors[2]}" d="M0 0 L${width} ${-depth}v${height}L0 ${height}Z"/><path fill="${colors[1]}" d="M0 0 L${-width} ${-depth}v${height}L0 ${height}Z"/><path fill="${colors[0]}" d="M0 0 L${-width} ${-depth} 0 ${-2*depth} ${width} ${-depth}Z"/></g>`
}
function artwork(name,index){
const blue=['#85baff','#417fff','#204ec7'],purple=['#c3adff','#9265ed','#643fd0'],mint=['#8af1e0','#28cbb3','#0c9d97']
let graphic=block(66,9,30,['#f9fcff','#c7d9f9','#b3cbf2'])+block(63,4,24,['#edf4ff','#e3edff','#cadcff'])
if(/GPU|LLM|Model|Ranker/.test(name)){
graphic+=block(43,13,-4,purple)
graphic+='<rect x="-44" y="-76" rx="8" width="88" height="68" fill="#2e397d" stroke="#8189e5" stroke-width="3"/>'
for(let slot=0;slot<8;slot++){
let color='#899acb'
if(selectedCase?.index===4){
if(step===2)color=['#59dac6','#7ccaff','#fec674','#dbacff'][slot%4]
if(step===3)color='#51ead4'
}else if(step>0)color='#65e4c7'
graphic+='<rect x="'+(-36+19*(slot%4))+'" y="'+(-67+Math.floor(slot/4)*26)+'" width="15" height="22" rx="3" fill="'+color+'"/>'
}
}else if(/Queue|Buffer/.test(name)){
for(let layer=0;layer<3;layer++){
graphic+=block(42,12,-layer*21-7,layer===2?purple:mint)
for(let dot=0;dot<3;dot++)graphic+='<circle cx="'+(-32+10*dot)+'" cy="'+(-layer*21-14+dot*4)+'" r="2.4" fill="#fff"/>'
}
}else if(/PostgreSQL|Stock|Log$|Storage|Ledger|Redis|Heap|Origin|Replica|Primary|Events|WAL|January|February|Version|Orders|Products|items/.test(name)){
let shade=name==='Redis'?'#de5054':'#0e998f'
for(let level=0;level<3;level++){graphic+=`<g transform="translate(0 ${-level*22})"><path fill="url(#cylinder)" stroke="${shade}" d="M-38 -25v21a38 15 0 0 0 76 0v-21Z"/><ellipse cy="-25" rx="38" ry="15" fill="#95f0de" stroke="${shade}"/><ellipse cy="-25" rx="29" ry="10" fill="none" stroke="white" opacity=".7"/><circle cx="21" cy="-4" r="2.5" fill="white"/></g>`}
}else if(/Mobile|Client|Buyer|Wallet|Alice|Bob|Player|Customer|Reader|Writer|Device|Vehicle|Query/.test(name)){
graphic+=`<g transform="matrix(1 .29 0 1 -2 -5)"><rect x="-25" y="-83" width="56" height="94" rx="9" fill="#15389c"/><rect x="-29" y="-81" width="56" height="94" rx="9" fill="#3378ff" stroke="#1b53d8"/><rect x="-24" y="-76" width="46" height="83" rx="6" fill="#ecf6ff"/><rect x="-10" y="-74" width="17" height="4" rx="2" fill="#254db1"/><rect x="-19" y="-60" width="36" height="22" rx="4" fill="#4382fa"/><path stroke="#99bffd" stroke-width="4" stroke-linecap="round" d="M-16 -28h27m-27 10h17m-17 10h24"/><path d="M-13 -49h13m-13 5h7" stroke="white" stroke-width="2"/></g>`
}else if(/Router|Gateway|Broker|Balancer|B-tree|CDN|Planner|Seoul|Tokyo/.test(name)){
for(let level=0;level<3;level++)graphic+=block(44,17,-level*23-3,blue)+`<g transform="translate(0 ${-level*23}) skewY(23)"><rect x="-37" y="3" width="18" height="3" rx="1" fill="#d9eeff"/><circle cx="-9" cy="4" r="2" fill="#8effee"/></g>`
}else{
graphic+=block(43,52,-39,purple)+'<path d="M-27 -60l27 -11 27 11 -27 11Z" fill="#ede5ff"/><path d="M-17 -60l17 -7 17 7 -17 7Z" fill="#8756f4"/><g transform="skewY(23)" stroke="white" stroke-width="3" fill="none" stroke-linejoin="round"><path d="M-28 -22l-7 8 7 8m14-16 7 8-7 8m-4-19-6 22"/></g>'
}
return graphic
}
function draw(){
const compact=innerWidth<=560
const points=compact?[[100,130],[360,130],[360,357],[100,357]]:[[105,184],[335,139],[565,184],[795,139]]
const names=current()[2][0].split(',')
let [route,...message]=stage(step)[0].split(' ')
let sequence=route.split('>').map(Number)
let start=sequence[0],finish=sequence[sequence.length-1]
function line(first,second){
let [left,top]=points[first],[right,bottom]=points[second]
let detour=Math.abs(first-second)>1
if(compact&&detour)return 'M'+left+' '+top+' L230 235 L'+right+' '+bottom
if(detour)return 'M'+left+' '+top+' Q'+((left+right)/2)+' '+(top>bottom?320:15)+' '+right+' '+bottom
return 'M'+left+' '+top+' L'+right+' '+bottom
}
let edges=new Map()
for(let index=0;index<4;index++){
let order=stage(index)[0].split(' ')[0].split('>').map(Number)
order.slice(1).forEach((end,position)=>{let begin=order[position];let key=[begin,end].sort().join();if(!edges.has(key)||index===step)edges.set(key,[line(begin,end),index===step])})
}
let routePath=sequence.slice(1).map((end,position)=>line(sequence[position],end)).join(' ')
let picture=`<svg viewBox="0 0 ${compact?'460 445':'900 290'}" role="img" aria-label="${title(step)}"><defs><linearGradient id="cylinder"><stop stop-color="#14b7a0"/><stop offset=".35" stop-color="#46d8be"/><stop offset="1" stop-color="#05998f"/></linearGradient><filter id="shadow" x="-50%" width="200%" y="-50%" height="220%"><feGaussianBlur stdDeviation="7"/></filter></defs>`
for(let [path,active] of edges.values())picture+=`<path d="${path}" stroke="${active?'#3267fc':'#99b1d7'}" stroke-width="${active?3:2}" stroke-dasharray="${active?'7 5':'5 5'}" fill="none"/>`
points.forEach(([horizontal,vertical],index)=>{
let linked=sequence.includes(index)
let target=[0,1,2,3].find(position=>stage(position)[0].split(' ')[0].split('>').at(-1)===String(index))??0
picture+=`<g class="node" transform="translate(${horizontal} ${vertical})" onclick="jump(${target??0})"><ellipse cy="26" rx="60" ry="18" fill="#4262a7" opacity=".24" filter="url(#shadow)"/>${linked?'<ellipse cy="5" rx="78" ry="42" fill="#377bff0d" stroke="#7ca5ff" stroke-width="1.5"/>':''}${artwork(names[index],index)}<text text-anchor="middle" y="70" fill="${linked?'#214fc1':'#334461'}" font-size="${compact?18:17}" font-weight="650">${names[index]}</text></g>`
})
let caption=message.join(' ').replaceAll('<','&lt;')
let center=compact?230:450,top=compact?226:24
let width=Math.max(118,caption.length*9+34)
picture+=`<g transform="translate(${center} ${top})"><rect x="${-width/2}" y="-15" width="${width}" height="31" rx="9" fill="#e6efff" stroke="#bcd1ff"/><text y="5" text-anchor="middle" fill="#2459d8" font-family="monospace" font-weight="600" font-size="15">${caption}</text></g><g><circle r="13" fill="#2768ff" opacity=".18"/><circle r="7" fill="#2864ff" stroke="white" stroke-width="2.5"/><animateMotion path="${routePath}" dur="${Math.max(2,(sequence.length-1)*1.32)/speed}s" repeatCount="${timer?'indefinite':'2'}" fill="freeze"/></g></svg>`
element('scene').innerHTML=picture
if(window.matchMedia('(prefers-reduced-motion: reduce)').matches&&!timer)document.querySelector('#scene svg').pauseAnimations()
controls()
let explanation=translate(current()[4+step*2])
let headline=title(step)
if(selectedCase?.nodes){headline=stage(step)[0].split(' ').slice(1).join(' ')}
element('explain').innerHTML='<div class="number">'+(step+1)+'</div><div><h2>'+headline+'</h2><p>'+explanation+'</p></div>'
if(selectedCase?.index===4){
element('extra').innerHTML='<p class="small">'+translate(['8 свободных GPU|8 idle GPUs|GPU 8개 대기','S — малая модель, L — большая|S = small model, L = large model|S = 소형 모델, L = 대형 모델','8 независимых пакетов по 1 GPU|8 independent batches on one GPU each|GPU당 한 개씩 독립 배치 8개','1 общий пакет на 8 GPU|1 joint batch across 8 GPUs|GPU 8개로 배치 1개 처리'][step])+'</p>'
}
if(element('glossaryPanel'))element('glossaryPanel').remove()
glossary()
}
function notes(){
element('content').innerHTML='<h2>'+terms[lesson][0]+'</h2><p>'+translate(terms[lesson].slice(1))+'</p>'+[0,1,2,3].map(index=>'<details open><summary>'+title(index)+'</summary><p>'+translate(current()[4+index*2])+'</p><button class="secondary" onclick="step='+index+';tab=0;render();window.scrollTo(0,0)">'+icon(17)+translate('Показать шаг|Show step|단계 보기')+'</button></details>').join('')+(examples[lesson]?'<h2>'+translate('Пример кода|Code example|코드 예시')+'</h2><pre>'+examples[lesson].replaceAll('<','&lt;')+'</pre>':'')+references[lesson].map(index=>'<p><a target="_blank" rel="noopener" href="'+sources[index]+'">'+sources[index].split('/').slice(-1)[0].replace('.html','').replaceAll('-',' ')+' · '+new URL(sources[index]).hostname+'</a></p>').join('')
}
function practice(){
let quiz=tests[lesson]
element('content').innerHTML='<h2>'+translate(quiz[0])+'</h2><div class="box">'+[0,1,2].map(index=>'<button class="secondary" onclick="checkAnswer('+index+')">'+translate(quiz[1][index])+'</button>').join(' ')+'<p id="feedback" aria-live="polite"></p></div><details><summary>'+translate(current()[11])+'</summary><p>'+translate(current()[12])+'</p></details><div class="box"><h2>'+translate('Модель нагрузки|Load model|부하 모델')+'</h2><p>'+translate('Измени входящий поток и производительность одного обработчика. Очередь в начале пуста. Считаем постоянную нагрузку без накладных расходов.|Change input rate and capacity per worker. Start with an empty queue and assume constant rates without overhead.|유입량과 워커당 처리량을 바꿔 보세요. 빈 큐에서 시작하며 부하가 일정하고 오버헤드는 없다고 가정합니다.')+'</p>'+['Поступает в секунду|Incoming per second|초당 유입량','Один обработчик в секунду|Per worker per second|워커당 초당 처리량','Обработчики|Workers|워커 수','Байт на событие|Bytes per event|이벤트당 바이트'].map((label,index)=>'<label>'+translate(label)+' <b id="value'+index+'"></b><input type="range" id="range'+index+'" min="1" max="'+[5000,1500,20,2000][index]+'" value="'+[500,400,1,200][index]+'" oninput="calculate()"></label>').join('')+'<div class="values" id="result"></div><p class="small">'+translate('Очередь за минуту = max(0, вход − обработка) × 60. ГБ/сутки = вход × байты × 86 400 / 10⁹.|Backlog after a minute = max(0, input − capacity) × 60. GB/day = input × bytes × 86,400 / 10⁹.|1분 누적량 = max(0, 유입 − 처리 용량) × 60. 일일 GB = 유입 × 바이트 × 86,400 / 10⁹.')+'</p></div>'
calculate()
}
function loadEstimate(input,rate,count,bytes){
return [rate*count,Math.max(0,input-rate*count)*60,(input*bytes*.0000864).toFixed(2)]
}
function calculate(){
let [input,rate,count,bytes]=[0,1,2,3].map(index=>{let value=Number(element('range'+index).value);element('value'+index).textContent=value;return value})
element('result').innerHTML=['Мощность/с|Capacity/s|초당 용량','Очередь через 60 с|Backlog at 60 s|60초 후 대기량','ГБ/сутки на входе|Input GB/day|하루 유입 GB'].map((label,index)=>'<div>'+translate(label)+'<strong>'+loadEstimate(input,rate,count,bytes)[index]+'</strong></div>').join('')
}
function checkAnswer(index){let quiz=tests[lesson];element('feedback').textContent=translate(index===quiz[2]?'Верно. |Correct. |정답입니다. ':'Попробуй ещё раз. |Try again. |다시 시도하세요. ')+translate(quiz[3])}
element('searchbox').insertAdjacentHTML('afterbegin',icon(5))
window.addEventListener('resize',()=>{if(element('scene'))draw()})
render()
