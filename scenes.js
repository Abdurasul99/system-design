let deliveryRating=4
function selectRating(value){
    if(!Number.isInteger(value)||value<1||value>5)return
    deliveryRating=value
    jump(0)
}
function buildScene(){
    const phase=step
    const scenario=selectedCase?17+selectedCase.index:lesson
    const local=translate
    const at=(...options)=>options[phase]
    const show=(index,content)=>phase>=index?content:''
    const row=(left,right,order=0)=>'<div class="record reveal" style="--order:'+order+'"><span>'+left+'</span><b>'+right+'</b></div>'
    const line=(...items)=>'<div class="line">'+items.join('')+'</div>'
    const large=value=>'<div class="large stamp">'+value+'</div>'
    const tag=(text,tone='')=>'<span class="pill '+tone+'">'+text+'</span>'
    const paper=(name,content,style='')=>'<section class="paper '+style+'"><div class="cap">'+local(name)+'</div>'+content+'</section>'
    const split=(...items)=>'<div class="split">'+items.join('')+'</div>'
    const mono=text=>'<div class="mono fly">'+text+'</div>'
    const bubble=(text,mine=false,order=1)=>'<div class="bubble reveal '+(mine?'mine':'')+'" style="--order:'+order+'">'+text+'</div>'
    const rail=(percent,color='#2e63e9')=>'<div class="rail"><i style="width:'+percent+'%;background:'+color+'"></i></div>'
    const gauge=(amount,text)=>'<div class="circle" style="--amount:'+amount+'%"><b>'+text+'</b></div>'
    const sequence=(length,render)=>Array.from({length},(unused,index)=>render(index)).join('')
    const rack=(columns,length,render)=>'<div class="rack" style="--columns:'+columns+'">'+sequence(length,index=>{
        const [text,tone='',style='']=render(index)
        return '<div class="slot '+tone+'" style="--order:'+Math.min(index,13)+';'+style+'">'+text+'</div>'
    })+'</div>'
    const stars=(count,interactive=false)=>'<div class="stars">'+sequence(5,index=>{
        const star='<span class="'+(index<count?'lit':'')+'" style="--order:'+index+'">★</span>'
        return interactive?'<button aria-label="'+(index+1)+' / 5" aria-pressed="'+(count===index+1)+'" onclick="selectRating('+(index+1)+')">'+star+'</button>':star
    })+'</div>'
    const plot=(values,color='#2e63e9')=>{
        const points=values.map((value,index)=>(12+index*356/Math.max(values.length-1,1))+','+(130-value)).join(' ')
        return '<svg class="chart" viewBox="0 0 380 148"><path d="M10 20H370M10 55H370M10 90H370M10 130H370" stroke="#d9e5f6"/><polyline class="trace" points="'+points+'" pathLength="1" stroke="'+color+'" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" fill="none"/>'+values.map((value,index)=>'<circle class="reveal" style="--order:'+index+'" cx="'+(12+index*356/Math.max(values.length-1,1))+'" cy="'+(130-value)+'" r="4" fill="'+color+'"/>').join('')+'</svg>'
    }
    const total=local('Итого|Total|합계')
    const now=local('Сейчас|Now|현재')
    const time=local('Время|Time|시간')
    const balance=local('Баланс|Balance|잔액')
    const stock=local('Остаток|Stock|재고')
    const incoming=local('Вход|Input|입력')
    const available=local('Доступно|Available|사용 가능')
    const amount=local('Сумма|Amount|금액')
    const reviews=local('Отзывы|Reviews|리뷰')
    const waiting=tag(local('Ожидание|Waiting|대기'),'wait')
    const ok=tag('✓ OK','good')
    const ticket=content=>'<div class="ticket">'+content+'<div class="codebar"></div></div>'
    const path=stage(phase)[0].split(' ')[0].split('>').map(position=>current()[2][0].split(',')[position])
    function example(name,content){
        return '<div class="studio" data-scenario="'+scenario+'" data-phase="'+phase+'" style="--pace:'+speed+'"><div class="banner"><span class="headline">'+local(name)+'</span>'+tag(at(...[0,1,2,3].map(index=>stage(index)[0].split(' ').slice(1).join(' '))))+'</div>'+content+'<div class="mono">'+path.join(' → ')+'</div></div>'
    }
    function wave(version){
        return '<div class="wave">'+sequence(44,position=>'<i style="--order:'+position+';height:'+(8+Math.floor(Math.abs(Math.sin((position+version)*0.27)*Math.cos(position*0.62))*88))+'%"></i>')+'</div>'
    }
    switch(scenario){
    case 0:
        return example('Мобильный банк · счёт 42|Mobile banking · account 42|모바일 뱅킹 · 계좌 42',split(
            paper('Мой кошелёк|My wallet|내 지갑',mono('USD  ••••  0042')+large(phase===3?'$125.00':'$ ••••')+rail((phase+1)*25,'#50deb9')+line(balance,phase===3?ok:waiting),'ink'),
            paper('Журнал запроса|Request trace|요청 추적',row('HTTPS','GET /balance')+show(1,row('user 42',tag('✓ account 42','good'),1))+show(2,row('SQL · 12 ms','12500 ¢',2))+show(3,row(total,'120 ms · 200 OK',3)))))
    case 1:
        return example('Пик нагрузки · 900 запросов/с|Peak traffic · 900 requests/s|최대 부하 · 초당 900건',
        paper('Распределение трафика|Traffic distribution|트래픽 분배',
        line('API A',tag(at('0','450','450','900')+' / 600 RPS',phase===3?'bad':''))+rail(at(0,75,75,100),phase===3?'#d94c42':'#3267ed')+
        line('API B',phase>=2?tag('503 · OFFLINE','bad fail'):tag(at('0','450')+' / 600 RPS'))+rail(phase===1?75:0)+
        row(local('Рост очереди|Backlog growth|대기열 증가'),phase===3?tag('+300/s','bad'):at('900 RPS','0/s','503'))+
        show(3,rack(6,6,index=>['+50','red']))))
    case 2:
        return example('Магазин · кроссовки №7|Store · sneakers #7|쇼핑몰 · 운동화 7번',split(
        paper('Витрина · item:7|Storefront · item:7|상품 화면 · item:7',line(large(phase?'$80':'—'),tag(at('MISS','DB','TTL 60 s','HIT'),'wait'))+mono(at('GET item:7','SELECT price','SET item:7 80 EX 60','GET item:7 = 80'))+rail(at(0,0,100,91.67),'#efac17')),
        paper('Цена в источнике|Source price|원본 가격',large(phase>=2?'$85':'$80')+row('Redis',phase>=2?'$80':'∅')+show(2,row('Δ',tag('$5 · '+local('проверить при оплате|recheck at checkout|결제 시 확인'),'bad'),2))+show(3,row('TTL','55 s',3)))))
    case 3:
        return example('Чек за заказ №81|Receipt for order 81|주문 81 영수증',split(
        paper('Транзакция|Transaction|트랜잭션',row('orders','81 · created')+row('outbox',phase?'81 · sent':'81 · ready',1)+show(2,row('receipt_jobs',tag('81 · UNIQUE','good'),2))),
        paper('Очередь чеков|Receipt queue|영수증 큐',rack(4,4,index=>[at('—',81+index,82+index,82+index),phase?'hot queueItem':''])+show(2,ticket(line('JOB 81',phase===3?ok:waiting)))+show(3,row('500/s − 400/s','+6 000 / min')))))
    case 4:
        return example('Интернет-магазин · заказ 901|Web store · order 901|쇼핑몰 · 주문 901',split(
        paper('Покупатель|Customer|고객',row('customers.id',tag('42'))+row('orders.customer_id',tag('42'))+row('orders.id',tag('901','good'),2)),
        paper('Позиция заказа|Order line|주문 항목',phase===0?mono('orders → order_items'):row('order_id / line_no',tag('901 / 1','good'))+row('product_id','7',1)+show(2,row('products.id','7 · USD 9.00',2))+show(3,row('3 × $8.00',large('$24'),3)))))
    case 5:
        return example('История платежей · B-tree|Payment history · B-tree|거래 내역 · B-tree',split(
        paper('Поиск по ключу|Key lookup|키 검색',line(tag('account_id = 42'),tag('LIMIT 20'))+
        '<div class="branch">'+tag('1–29','muted')+tag('30–59',phase?'':'muted')+tag('60–99','muted')+'</div>'+
        rack(5,10,index=>[40+index,index===2&&phase?'hot':''])+show(2,mono('42 · created_at DESC · id DESC'))),
        paper('План выполнения|Execution plan|실행 계획',mono(at('Seq Scan + Sort ?','Index Cond: account_id = 42','Index Scan → Heap','Limit → Index Scan'))+
        rack(10,20,index=>[index+1,phase>=2?'green':''])+show(3,row('actual rows',tag('20','good'))))))
    case 6:
        return example('Кинотеатр · последнее место F7|Cinema · last seat F7|영화관 · 마지막 좌석 F7',split(
        paper('Экран|Screen|스크린',rail(100,'#a8bbda')+rack(6,18,index=>[index===6?'F7':'×',index===6?(phase<2?'hot':'green'):''])+row(stock,phase<2?'1 → 0 · TX A':'0')),
        paper('Две кассы|Two checkouts|매표소 두 곳',row('A',tag(phase<2?'LOCK F7':'COMMIT','good'))+show(1,row('B',phase===3?tag('0 rows · SOLD OUT','bad'):waiting,1))+show(2,ticket(line('F7','A · ✓'))))))
    case 7:
        return example('Снимок отчёта · Repeatable Read|Report snapshot · Repeatable Read|보고서 스냅샷 · Repeatable Read',split(
        paper('Читатель A|Reader A|읽기 A',line(tag(phase===3?'TX 3':'TX 1'),large(phase===3?'$70':'$100'))+row('SELECT',at('v1','v1','v1 · $100','v2 · $70')),'ink'),
        paper('Версии строки|Row versions|행 버전',row('v1 · $100',phase===3?tag('VACUUM','muted'):tag('snapshot A'))+show(1,row('v2 · $70',tag('COMMIT B','good'),2))+show(2,row('Read Committed','$70',3)))))
    case 8:
        return example('Архив GPS · 2026|GPS archive · 2026|GPS 이력 · 2026',
        line(tag('500/s'),tag('43.2 M / day'),tag('8.64 GB / day'))+split(
        paper('Январь|January|1월',rack(7,31,index=>[index+1,index===30&&phase===1?'hot':''])+tag(at('01-01 ≤ t < 02-01','INSERT 31','PRUNED','DETACH · archive'),phase>=2?'muted':'')),
        paper('Февраль|February|2월',rack(7,28,index=>[index+1,index===11&&phase>=2?'green':''])+tag(phase>=2?'SELECT · Feb 12':'02-01 ≤ t < 03-01'))))
    case 9:
        return example('Банк · задержка чтения|Bank · read lag|은행 · 읽기 지연',split(
        paper('Основная база|Primary|주 데이터베이스',large('$70')+row('WAL',phase?tag('FLUSH 108','good'):tag('RAM','wait'))+rack(4,4,index=>[105+index,index<3||phase?'hot':''])),
        paper('Реплика|Replica|복제본',large(phase===3?'$70':'$100')+row('REPLAY',phase===3?ok:tag('107','wait'))+rack(4,4,index=>[105+index,index<3||phase===3?'green':''])+show(2,row('Δ',phase===3?'$0':tag('$30','bad'))))))
    case 10:
        return example('Перевод между кошельками|Wallet transfer|지갑 간 이체',
        split(...['A','B'].map((name,index)=>paper('Wallet '+name,large('$'+(index?(phase>=2?50:20):(phase>=2?70:100)))+rail(index?(phase>=2?50:20):(phase>=2?70:100),index?'#0caf8a':'#4d7aff')+line(tag(at('USD','LOCK',index?'+$30':'−$30','COMMIT'),index?'good':''),mono('TX 71')),index?'':'ink')))+
        line(tag('A + B = $120','good'),phase>=2?mono('−3000 ¢ + 3000 ¢ = 0'):mono('USD 30.00')))
    case 11:
        return example('Покупка · повтор после тайм-аута|Checkout · retry after timeout|결제 · 시간 초과 후 재시도',split(
        paper('Запросы клиента|Client attempts|고객 요청',row('POST /pay',tag('K7 · $30'))+show(1,row('UNIQUE','user 42 + K7',1))+show(2,row('HTTP',tag('TIMEOUT','bad fail'),2))+show(3,row('POST /pay',tag('K7 · REPLAY','good'),3))),
        paper('Фактическое списание|Actual charge|실제 청구',large(phase>=2?'1 × $30':'$0')+rail(phase>=2?100:0,'#53e2b7')+row('K7',tag(at('NEW','PENDING','UNKNOWN','SUCCEEDED'),phase===3?'good':'wait')),'ink')))
    case 12:
        return example('Заказ O9 · компенсация|Order O9 · compensation|주문 O9 · 보상',split(
        paper('Склад|Warehouse|창고',rack(5,5,index=>[index===4?'O9':'✓',index===4&&phase<2?'hot':'green'])+row(available,phase>=2?'5 / 5':'4 / 5')+row('O9',phase>=2?tag('RELEASED','good'):tag('HOLD · 10 min','wait'))),
        paper('Журнал Saga|Saga log|사가 로그',row('01 · Stock','HOLD')+show(1,row('02 · Payment',tag('DECLINED','bad fail'),1))+show(2,row('03 · Stock',tag('RELEASE','good'),2))+show(3,row('04 · Order','CANCELLED',3)))))
    case 13:
        return example('Диалог · переподключение|Conversation · reconnection|대화 · 재연결',split(
        paper('Alice',bubble(local('Ты уже в кафе?|At the café yet?|카페에 도착했어?'),true)+row('m8',tag(at('WS','seq 42','✓ SAVED','✓✓'),'good'))),
        paper('Bob',line(tag(phase===3?'ONLINE':'OFFLINE',phase===3?'good':'muted'),mono('seq '+(phase===3?42:41)))+bubble(local('Я в пути|On my way|가는 중이야'),true)+show(3,bubble(local('Ты уже в кафе?|At the café yet?|카페에 도착했어?'),false,4)))))
    case 14:
        return example('Киноплеер · сегмент 7|Movie player · segment 7|동영상 플레이어 · 구간 7',split(
        paper('HD · 4 Mb/s','<div class="sky"><div class="mountain"></div><div class="flag">'+tag(at('00:24','BUFFER','00:26','00:28'))+'</div></div>'+rack(8,8,index=>[index+1,index<6?'green':index===6&&phase>=2?'hot':''])),
        paper('CDN · Seoul',large(at('4 s','MISS','2 MB','HIT'))+row('Origin',at('—','GET /7','2 MB','0 B'))+show(3,row('98% HIT','4 Tb/s → 80 Gb/s',2)))))
    case 15:
        return example('Две копии каталога · CAP|Two catalog replicas · CAP|카탈로그 복제본 · CAP',
        split(paper('Seoul',large('v8')+row('Client A','WRITE ✓'),'ink'),paper('Tokyo',large('v7')+row('Client B',at('—','?',tag('BLOCK','bad'),tag('READ v7','wait')))))+
        line(phase?tag('Seoul  ┄ × ┄  Tokyo','bad fail'):tag('WRITE v8'),tag(at('COMMIT','TIMEOUT','CP · no read','AP · stale read'))))
    case 16:
        return example('Маршрут · GPS 42|Route · GPS 42|경로 · GPS 42',split(
        paper('Карта|Map|지도','<div class="map"><svg viewBox="0 0 340 166" class="chart"><path d="M-20 90L140 22L230 155L360 75M90 180L280 -10M10 12L342 130" fill="none" stroke="white" stroke-width="15"/><path d="M18 99L118 60L191 87L278 30" class="trace" pathLength="1" stroke="#2664ed" stroke-width="6" fill="none"/><circle cx="278" cy="30" r="10" fill="#235ce2" stroke="white" stroke-width="4"/>'+show(3,'<circle cx="191" cy="87" r="9" fill="#ef9a20" class="reveal"/>')+'</svg></div>'+row(now,'10:02')),
        paper('MQTT · QoS 1',row('device_id','42')+show(1,row('100 ms','50 events',1))+show(2,row('history','10:02',2))+show(3,row('10:01',tag('history ✓ · latest ×','wait'),3)))))

    case 17:
        return example('Поиск по правилам отпусков|Leave policy search|휴가 규정 검색',split(
        paper('Google · RAG',bubble(local('Сколько дней отпуска?|How many days of leave?|휴가는 며칠인가요?'),true)+show(1,row('HR-12',tag('0.96 · ACL ✓','good')))+show(1,row('Private',tag('ACL ×','bad'),1))+show(2,row('20 → 5','top 5',2))),
        paper('Ответ с источником|Grounded answer|근거가 있는 답변',phase===3?bubble(local('20 дней · правило HR-12, §3|20 days · HR-12, §3|20일 · HR-12, §3'))+row('HR-12','§3 ✓',3):large(at('167 QPS','20 docs','5 docs'))+rail(at(10,100,25),'#23a98c'))))
    case 18:
        return example('Лента · три кандидата из 500|Feed · three of 500 candidates|피드 · 후보 500개 중 3개',split(
        paper('Кандидаты|Candidates|후보',row('A · '+local('Спорт|Sports|스포츠'),phase>=2?'0.74':'5 min')+row('B · '+local('Музыка|Music|음악'),phase>=2?'0.96':'8 min',1)+row('C · '+local('Скрыто|Hidden|숨김'),phase>=2?tag('× ACL','bad'):'1 min',2)),
        paper('Feed · top 20',phase<2?large(phase?'500 IDs':'20 slots')+rail(phase?100:4):'<div class="fly">'+row('1 · B','0.96')+rail(96)+row('2 · A','0.74',2)+rail(74,'#13a981')+'</div>'+show(3,mono('cursor = feed_71:20')))))
    case 19:
        return example('Amazon · изменение оценки наушников|Amazon · editing a headphone review|Amazon · 헤드폰 평점 수정',split(
        paper('Order 901 · SKU 7',line(tag('v1'),stars(3))+line(tag('v2','good'),stars(4))+show(1,mono('UPDATE review SET stars = 4'))),
        paper('Рейтинг товара|Product rating|상품 평점',large(phase>=2?'4.1 / 5':'4.0 / 5')+row(reviews,'10 → 10')+row(amount,phase>=2?'40 − 3 + 4 = 41':'40')+show(3,tag('41 ÷ 10 = 4.1','good')))))
    case 20:
        return example('Ассистент · поток токенов|Assistant · streaming tokens|어시스턴트 · 토큰 스트리밍',split(
        paper('Chat · turn 18',bubble(local('Что такое кэш?|What is a cache?|캐시란 무엇인가요?'),true)+show(1,mono('context: turns 15–18'))+show(2,tag('GPU · TTFT 360 ms'))),
        paper('SSE · text/event-stream',phase===3?'<div>'+local('Кэш хранит копию для быстрого чтения.|A cache keeps a copy for fast reads.|캐시는 빠른 조회를 위해 사본을 저장합니다.').split(' ').map((word,index)=>'<span style="display:inline-block;--order:'+index+'" class="reveal">'+word+'</span> ').join('')+'</div>'+row('event_id','18:07',8):row('turn 18',waiting)+rail(at(0,28,65)))))
    case 21:
        return example('Пул GPU · обработка документов|GPU pool · document processing|GPU 풀 · 문서 처리',
        split(paper('Очереди моделей|Model queues|모델 큐',row('S · 1 GPU',phase===0?'CACHE ?':phase===1?'8 × S':'0')+row('L · 8 GPU',phase===3?ok:waiting)+rail(at(0,35,100,0),'#f5ac31')),
        paper('GPU 0–7',rack(4,8,index=>[phase<2?'GPU '+index:phase===2?'S'+(index+1):'L1',phase<2?'':phase===2?'hot':'green',phase===3?'background:#51ead4':''])+tag(at('IDLE','S + L','S1 … S8','L1 · 8/8'),'good'))))
    case 22:
        return example('DeepMind · две политики чтения|DeepMind · two read policies|DeepMind · 두 읽기 정책',
        paper('Реплики · A / B|Replicas · A / B|복제본 · A / B',row('A · commit',tag('v8','good'))+row('B · local',tag('v7','wait'))+
        line(phase?tag('×  network partition','bad fail'):tag('v8 ✓'),mono('READ B'))+
        split(paper('Linearizable',phase>=2?tag('BLOCK · timeout','bad'):waiting),paper('Available',phase===3?tag('v7 · stale','wait'):waiting))))
    case 23:
        return example('Смена адреса сотрудника|Employee address change|직원 주소 변경',split(
        paper('Directory · user 42',mono('old@example.org')+large('v12')+mono('new@example.org')+show(1,row('outbox','2 jobs')),'ink'),
        paper('Синхронизация|Sync targets|동기화',row('Mail',phase>=2?tag('v12 ✓','good'):'v11')+row('Chat',phase===3?tag('429 · retry','bad fail'):phase===2?waiting:'v11',2)+rail(at(0,0,50,50))+show(3,mono('retry = Chat / 42 / v12')))))
    case 24:
        return example('Выплата продавцу · $80|Merchant payout · $80|판매자 지급 · $80',
        paper('Stripe · payout 71',line(tag('ID 71'),tag(at('NEW','RESERVED','UNKNOWN','SETTLED'),phase===3?'good':'wait'))+
        split(...[available,local('В резерве|Held|보류'),local('Выплачено|Paid|지급')].map((label,index)=>{
            const value=[[200,0,0],[120,80,0],[120,80,0],[120,0,80]][phase][index]
            return paper(label,large('$'+value)+rail(value/2,['#3865e1','#e3a11a','#00a986'][index]))
        }))+row(total,'$200')))
    case 25:
        return example('Личные сообщения · шардирование|Direct messages · sharding|개인 메시지 · 샤딩',split(
        paper('100M DAU × 20',large(phase?'116k / s':'23 148 / s')+plot(phase?[15,20,26,40,65,109,72,33]:[20,21,18,23,22,21])),
        paper('Chat 42 · shard 2',rack(4,4,index=>['S'+index,phase&&index===2?'hot':''])+show(1,mono('42 % 4 = 2'))+show(2,bubble('msg 42:901 '+(phase===3?'✓✓':'✓')))+show(3,row('ACK','42:901',3)))))
    case 26:{
        const published=phase===3
        const nextTotal=36+deliveryRating
        const nextAverage=(nextTotal/10).toFixed(1)
        const bins=[0,0,2,5,2]
        const histogram=sequence(5,index=>{
            const value=5-index
            const count=bins[value-1]+(published&&deliveryRating===value?1:0)
            return '<div class="ratingBin"><b>'+value+' ★</b>'+rail(count*100/(published?10:9),published&&value===deliveryRating?'#12a685':'#ffb629')+'<b>'+count+'</b></div>'
        })
        return example('DoorDash · доставка из кафе Seoul Bowl|DoorDash · Seoul Bowl delivery|DoorDash · 서울 보울 배달',split(
        paper('Заказ #5821|Order #5821|주문 #5821',
        line('<div class="dish"><span></span></div>',tag(local('Доставлено|Delivered|배달 완료'),'good'))+
        '<b>'+local('Как прошла доставка?|How was your delivery?|배달은 어땠나요?')+'</b>'+stars(deliveryRating,true)+
        (phase===0?local('Выбери звёзды и нажми «Запустить»|Pick a rating and press Play|별점을 선택하고 재생을 누르세요'):mono('INSERT · #5821 · '+deliveryRating+' ★'))+
        show(1,row('review_id',tag('R82 · COMMIT','good')))),
        paper('Рейтинг ресторана|Restaurant rating|식당 평점',line(large((published?nextAverage:'4.0')+' ★'),tag(reviews+' · '+(published?10:9)))+histogram+
        (phase<2?mono('36 ÷ 9 = 4.0'):tag('(36 + '+deliveryRating+') ÷ (9 + 1) = '+nextAverage,published?'good':'wait')))))
    }
    case 27:
        return example('Хранение переписки · чат 7|Persisting chat 7|채팅 7 저장',split(
        paper('POST /messages',mono('{ chat: 7, sender: 42, id: "m8" }')+bubble(local('Встреча в три|Meet at three|세 시에 만나요'),true)+show(2,row('WS · m8',ok))),
        paper('PostgreSQL · messages',mono('chat_id   seq   client_id')+row('7 · 41','m7')+show(1,row('7 · 42',tag('m8 · UNIQUE','good'),2))+show(3,mono('WHERE seq > 41 → [42]')))))
    case 28:
        return example('Ночная обработка видео · задача 62|Overnight video job 62|야간 영상 작업 62',split(
        paper('Scheduler · UTC',large(at('01:55','01:59','02:00','02:01'))+row('run_at','02:00')+rail(at(0,30,60,100))),
        paper('Worker · lease',row('job 62',tag(at('NEW','PENDING','LEASE #1','DONE'),'good'))+show(1,mono('run_at ≤ now()'))+show(2,row('SKIP LOCKED','60 s'))+show(3,row('lease #1','expired · #2 ✓',3)))))
    case 29:
        return example('Выписка сотрудника|Employee statement|직원 명세서',split(
        paper('Employee 42 · USD',tag('GET /me')+large(phase?'$3,150':'••••')+show(1,row('as_of','12:00 UTC')),'ink'),
        paper('История начислений|Earnings history|지급 내역',phase<2?waiting:row('2026-11 · #98','$3,000')+row('2026-11 · #97','+$150',2)+row('cursor','2026-11 / 97',3)+show(3,tag('50 rows · page 1','good')))))
    case 30:
        return example('Мониторинг API · задержка|API latency monitoring|API 지연 모니터링',split(
        paper('1 000 × 10/s',large('10k/s')+rack(6,12,index=>[index+1,phase>0?'hot queueItem':''])+show(1,mono('batch: service=feed'))),
        paper('12:00 – 13:00 UTC',phase>=2?plot([12,20,18,55,25,45,95,75,19,36,22,32])+row('p99',phase===3?'60 × 1 min':'histogram'):waiting)))
    case 31:
        return example('Лимит запросов · Token bucket|Request limit · token bucket|요청 제한 · 토큰 버킷',
        paper('Client 42 · 5/s',line(large(at('10 / 10','10 / 10','0 / 10','0 / 10')),tag(phase===3?'#11 · 429':'burst = 10',phase===3?'bad fail':''))+
        '<div class="tokens">'+sequence(10,index=>'<span class="coin '+(phase>=2?'spend':'')+'" style="--order:'+index+'">'+(index+1)+'</span>')+'</div>'+
        row(phase===3?'Retry-After':'refill',phase===3?'1 s · token +200 ms':'+1 / 200 ms')+show(2,tag('10 × 200 OK','good'))))
    case 32:
        return example('Лента котировок · разрыв последовательности|Market feed · sequence gap|시세 스트림 · 순번 누락',split(
        paper('Exchange A · XYZ',rack(3,3,index=>[101+index,index===0||phase>=2?'green':phase===1&&index===1?'red':''])+row('buffer',at('∅','103','102, 103','∅'))+show(1,tag(phase===1?'GAP · 102':'REPLAY ✓',phase===1?'bad':'good'))),
        paper('USD · XYZ',plot(phase<2?[20,40,30]:[20,40,30,55,90],'#00967e')+line(large(phase<2?'$101':'$103'),tag(phase===3?'LIVE':'seq 101…')))))
    case 33:
        return example('Уведомление о покупке · E91|Purchase notification · E91|구매 알림 · E91',
        paper('PayPal · event E91',line(mono('order #561'),tag('outbox ✓','good'))+split(
        paper('Email',bubble('E91 · user 42')+tag(at('READY','QUEUED','SENT','DELIVERED'),'good')),
        paper('Push',phase===0?waiting:bubble('E91 · mobile')+tag(at('','QUEUED','503 · RETRY','ACCEPTED'),phase===2?'bad':'wait')))))
    case 34:
        return example('Короткая ссылка на выписку|Short statement link|명세서 단축 링크',
        paper('URL shortener',mono('https://example.org/account/statements/2026/11')+rail(at(100,35,35,100))+
        show(1,line(large('ex.org/ab7'),tag('ab7 · UNIQUE','good')))+show(2,row('Redis','GET ab7 · TTL 90 s',2))+show(3,row('HTTP 302',tag('Location · /account/…','good'),3))))
    case 35:
        return example('Выпуск карты · заказ C5|Card issuance · order C5|카드 발급 · 주문 C5',split(
        paper('Revolut',line('<div class="chip"></div>',tag('C5'))+large('••••   ••••   0582')+mono('DEMO · 12/30'),'ink'),
        paper('Доставка|Delivery|배송',row('C5',tag(at('NEW','PENDING','PRINT','SHIPPED'),'good'))+'<div class="truckRoad"><span style="left:'+at(0,20,48,88)+'%">▰</span></div>'+rail((phase+1)*25)+show(2,mono('provider_id = C5'))+show(3,row('webhook',ok)))))
    case 36:
        return example('Видеозагрузка · 100 ГБ|Video upload · 100 GB|영상 업로드 · 100GB',split(
        paper('Upload U17',large(at('0%','99.9%','100%','100%'))+rail(at(0,99.9,100,100))+row('100 MB × 1 000',at('START','999 / 1 000','RETRY #17','COMPLETE'))),
        paper('Фрагмент · 1–20|Part preview · 1–20|조각 미리보기 · 1–20',rack(5,20,index=>[index+1,phase===0?'':index===16&&phase===1?'red':index===16&&phase>=2?'green':'hot'])+show(3,tag('TRANSCODE ✓','good')))))
    case 37:
        return example('Датчик · окно из 5 измерений|Sensor · five-sample window|센서 · 5개 표본 구간',split(
        paper('50 Hz',plot([20,44,36,90,68])+line('0 ms','20','40','60','80 ms')),
        paper('100 ms · deadline',gauge(at(20,80,95,100),at('20 ms','80 ms','95 ms','>100 ms'))+row('Model',phase===3?tag('STALE','bad'):tag(at('50 Hz','20 ms left','15 ms'))))))
    case 38:
        return example('Переход в резервный регион|Regional failover|리전 장애 전환',split(
        paper('Seoul',large(phase===3?'OFFLINE':'450/s')+rail(phase===3?0:50)+row('Primary',phase===3?tag('FENCED','bad'):ok)),
        paper('Tokyo',large(phase===3?'900/s':'450/s')+rail(phase===3?100:50,'#099f81')+row('Copy',phase>=2?tag('SYNC ✓','good'):waiting)))+line(tag('Σ 900/s'),mono(at('RPS','450 + 450','replication','0 + 900'))))
    case 39:
        return example('Показы трейлера за 24 часа|Trailer impressions in 24 hours|24시간 예고편 노출',
        paper('Netflix · user 42',line(large(phase<2?'2 / 3':'3 / 3'),tag(phase===3?'BLOCK':'24 h',phase===3?'bad fail':''))+
        rack(4,4,index=>[['09:00','14:00','18:00','19:00'][index],index<2||index===2&&phase>=2?'hot':index===3&&phase===3?'red':''])+rail(phase<2?66.67:100,'#e2384c')+row(time,phase===3?local('Следующий показ завтра с 09:00|Next eligible tomorrow at 09:00|내일 09:00부터 가능'):local('Сегодня|Today|오늘'))))
    case 40:
        return example('Студия · проверка дубляжа|Studio · dubbing review|스튜디오 · 더빙 검수',split(
        paper('Episode 1 · 00:12.400',wave(phase>=2?1:0)+line(tag('L17'),tag(at('v1','+300 ms','v2','SYNC ✓'),phase===1?'bad':'good'))+rail(phase===3?100:66)),
        paper('Editor · 3 lines',row('L15 · 00:04',ok)+row('L16 · 00:08',ok)+row('L17 · 00:12',tag(at('REVIEW','FIX','RETAKE','✓'),'wait'))+show(1,bubble(local('Начни на 300 мс раньше|Start 300 ms earlier|300ms 앞당겨 주세요'))))))
    case 41:
        return example('Запись 17 · журнал решений|Take 17 · decision history|녹음 17 · 승인 이력',split(
        paper('Actor · L17',wave(phase>=2?1:0)+line(tag(phase>=2?'v2':'v1'),tag(at('REVIEW','CHANGES','REVIEW','APPROVED'),phase===3?'good':'wait'))),
        paper('Version gate',row('v1 · submitted','✓')+show(1,row('v1 · reviewer',tag('RETAKE','bad'),1))+show(2,row('v1 · late approval',tag('0 rows','bad fail'),2))+show(3,row('v2 · export',tag('LOCKED ✓','good'),3)))))
    case 42:
        return example('Студия · наследование прав|Studio · inheritance|스튜디오 · 권한 상속',paper('Access tree · user 8',
        line(tag('Workspace · READ'),mono('policy '+(phase===3?'v2':'v1')))+
        '<div class="branch">'+tag(phase===1||phase===2?'A · EDIT':'A · READ')+tag('B · READ','muted')+'</div>'+
        split(paper('Project A',row('Original',phase>=2?tag('DENY WRITE','bad'):tag('inherit'))+row('Dub',phase===3?tag('READ','wait'):tag(phase?'EDIT':'READ','good'))),paper('Project B',row('Track 9',tag('READ','muted'))))))
    case 43:
        return example('Синтез речи · модель без звука|Speech synthesis · silent model|음성 합성 · 무음 시뮬레이션',split(
        paper('WebSocket',mono('{"text":"Good "} ')+show(1,mono('{"text":"morning!"}'))+show(2,tag('audio · chunk 1','good'))+show(3,mono('{"text":""}'))),
        paper('Audio buffer',wave(phase)+rail(at(0,35,75,0),'#0b9a7e')+line(tag(at('TEXT','WAIT','PLAY','END')),mono(at('0 ms','80 ms','160 ms','0 ms'))))))
    case 44:
        return example('Подписчики · событие evt_71|Subscribers · event evt_71|구독자 · 이벤트 evt_71',
        paper('Webhook dispatcher',line(tag('payment.succeeded'),tag('evt_71'))+
        split(paper('Endpoint A',row('POST',phase>=2?tag('200 OK','good'):waiting)+rail(at(0,35,100,100),'#0ea87d')),
        paper('Endpoint B',row('POST',phase<2?waiting:tag('503','bad fail'))+show(3,row('retry · evt_71',ok,2))+rail(at(0,35,35,100),phase===3?'#0ea87d':'#f8a61e')))))
    case 45:
        return example('Рассинхронизация платежа|Payment divergence|결제 불일치',
        split(paper('Primary',large(phase?'$40':'$100')+rail(phase?40:100)+row('pay_9',phase?ok:waiting)),paper('Replica',large(phase===3?'$40':'$100')+rail(phase===3?40:100,'#ffb31c')+row('pay_10',phase===2?tag('BLOCK $60','bad'):tag('—'))))+
        line(tag(at('READ','WRITE','× LINK','REPLAY ✓'),phase===2?'bad':'good'),mono('Δ = $'+(phase>0&&phase<3?60:0))))
    case 46:
        return example('Банкомат · снятие $40|ATM · $40 withdrawal|ATM · $40 출금',split(
        paper('ATM · W7','<div class="cashSlot"></div>'+line(sequence(2,index=>'<span class="note '+(phase?'fly':'')+'">$20</span>'))+row('W7',tag(at('HOLD','DISPENSE','?','✓'),'wait')),'ink'),
        paper('Account',row(balance,phase===3?'$60':'$100')+row('hold',phase===3?'$0':'$40')+row(available,large('$60'))+show(2,tag(phase===2?'ACK LOST':'JOURNAL ✓',phase===2?'bad fail':'good')))))
    case 47:
        return example('Пять банкоматов · запас купюр|Five ATMs · cash inventory|ATM 5대 · 지폐 잔량',
        paper('ATM 01–05 · $20',sequence(5,index=>{
            let absent=index===3&&phase>=1
            let value=[72,15,63,45,74][index]
            return '<div class="ratingBin"><b>0'+(index+1)+'</b>'+rail(absent?0:value*1.25,index===1?'#eb7940':'#1aa586')+'<b>'+(absent?'?':value)+'</b></div>'
        })+line(phase?tag('04 · offline','wait'):tag('5 / 5'),show(2,tag('02 · 80 − 15 = 65','bad')),show(3,tag('1 alert ✓','good')))))
    case 48:
        return example('Переговорная · календарь|Meeting room · calendar|회의실 · 일정',paper('Room 302',line('10:00','10:30','11:00','11:30','12:00')+
        '<div class="schedule"><div class="period fly">A · 10–11</div>'+show(1,'<div class="period fly" style="margin-left:'+(phase===3?50:25)+'%;background:'+(phase===3?'#07886d':'#d74740')+'">'+at('','B · 10:30','409 ×','B · 11–12')+'</div>')+'</div>'+row('tstzrange',mono(at('[10,11)','[10:30,11:30)','overlap 30 min','[11,12) ✓')))))
    case 49:
        return example('Счётчик электроэнергии|Electricity meter|전력 계량기',split(
        paper('Home · 81',rack(4,4,index=>[at('1200','1203','1203','0002')[index],'green'])+line(time,at('08:00','09:00','09:00','10:00')),'ink'),
        paper('kWh',large(at('1 200','1 203','+3 kWh','RESET ?'))+rail(at(25,75,75,0))+row('08:00–09:00',phase>=2?tag('3 kWh','good'):waiting)+show(3,tag('10:00 · GAP','bad')))))
    case 50:
        return example('Скользящее окно · 60 секунд|Sliding window · 60 seconds|이동 창 · 60초',
        paper('API · 3 / 60 s',line(tag('t = '+at(0,55,61,66)+' s'),tag(at('READY','3 / 3','429','200'),phase===2?'bad':'good'))+
        '<div class="schedule"><div class="window" style="margin-left:'+at(0,0,1.25,7.5)+'%"></div>'+[5,25,55,61,66].map((value,index)=>phase>0&&(index<3||index===3&&phase===2||index===4&&phase===3)?'<div class="tick reveal" style="left:'+value*1.25+'%;--order:'+index+';background:'+(index===3?'#d44345':phase===3&&index===0?'#9eabbd':'#265de4')+'">'+value+'</div>':'').join('')+'</div>'+mono(at('quota = 3','[5, 25, 55]','(1, 61] · 3 / 3','(6, 66] · [25, 55, 66]'))))
    case 51:
        return example('Один купон на пользователя|One coupon per user|사용자당 쿠폰 하나',split(
        paper('Offers',ticket(line(large('−20%'),tag('A · 0.95')))+row('B · −5%',tag('0.74'))+row('C',tag('expired','bad'))),
        paper('User 42',mono(at('eligible = A,B','cursor = A:0.95','INSERT (42,A)','UNIQUE (42,A)'))+show(2,row('Tab 1',ok))+show(3,row('Tab 2',tag('EXISTS','wait'),2))+show(3,large('1 × A')))))
    case 52:
        return example('Бюджет AI-агента|AI agent budget|AI 에이전트 예산',split(
        paper('Token quota',gauge(at(100,40,40,58),at('1 000','400','400','580'))),
        paper('Agent 7',row('reserve',phase?'600':'0')+show(1,row('Agent 8 · 500',phase===3?ok:waiting,1))+show(2,row('input + output',tag('420'),2))+show(3,row('600 − 420',tag('+180','good'),3)))))
    case 53:
        return example('Продолжить на другом устройстве|Continue on another device|다른 기기에서 이어 보기',split(
        paper('Phone · v8','<div class="sky"><div class="mountain"></div><div class="flag">'+tag('12:40')+'</div></div>'+rail(63.3)),
        paper('TV · v9',phase>=2?'<div class="sky"><div class="mountain"></div><div class="flag">'+tag(phase===2?'12:40':'12:44')+'</div></div>'+rail(phase===2?63.3:63.67):row('resume',phase===1?'760 s':waiting)))+line(tag('760 / 4 = 190'),mono(at('pause','save v8','GET 190','save v9'))))
    case 54:
        return example('Концерт · начало продаж|Concert · ticket release|공연 · 예매 시작',split(
        paper('B4 · floor',rack(6,18,index=>['ABC'[Math.floor(index/6)]+(index%6+1),index===9?(phase===3?'green':'hot'):''])+row('B4',tag(at('OPEN','120 s','HOLD','SOLD')))),
        paper('Admission',phase===3?ticket(line('ENTRY · 1',large('B4'))):large(at('1 250','02:00','01:43'))+rail(at(20,100,86))+tag(at('QUEUE','HOLD','PAYMENT')))))
    case 55:
        return example('Переводы · окно 24 часа|Transfers · rolling 24 hours|이체 · 최근 24시간',split(
        paper('USD · 24 h',large(at('$900','$900','$950','$955'))+plot([29,35,32,27,40,38,70,phase>=2?91:70,phase===3?97:71],'#009c78')),
        paper('1 440 × 1 min',row('−24 h',phase>=2?tag('−$20','bad'):'$20')+show(2,row(now,tag('+$70','good'),1))+show(3,row('late',tag('+$5','good'),2))+mono(at('SUM(USD)','1 440 buckets','900 − 20 + 70','950 + 5')))))
    case 56:
        return example('Обновление настроек · 10 клиентов|Config rollout · 10 clients|설정 배포 · 기기 10대',
        paper('feature_v18 = OFF',line('Edge A',tag('v18 · OFF','good'))+rack(5,10,index=>{let fresh=index<at(0,5,8,10);return [fresh?'v18':'v17',fresh?'green':'red']})+row('v18',large(at('0%','50%','80%','100%')))+rail(at(0,50,80,100),'#16a380')))
    case 57:
        return example('Документ · смена версии|Document · version switch|문서 · 버전 전환',split(
        paper('Q3.pdf · doc 3',ticket(line(tag(phase<2?'v1':'v2'),mono(phase<2?'4 MB':'6 MB')))+row('head',phase<2?'v1':'v2')),
        paper('Object storage',row('doc3/v1',ok)+show(1,row('doc3/v2',phase===1?waiting:ok,1))+rail(at(0,65,100,100))+show(2,mono('checksum ✓'))+show(3,tag('GET v2 · 200','good')))))
    case 58:
        return example('Книга заявок · цена и время|Order book · price and time|호가창 · 가격과 시간',split(
        paper('ASK · price × qty',row('A · 71',phase>=2?tag('FILLED','good'):'101 × 2')+row('B · 72','101 × '+(phase>=2?1:2),1)+row('C · 73','102 × 5',2)),
        paper('BUY · limit 101',large(phase>=2?'3 / 3':'0 / 3')+rail(phase>=2?100:0,'#16a380')+show(2,row('T1 · A','2 × 101',1))+show(2,row('T2 · B','1 × 101',2))+show(3,tag('REPLAY · 2 trades ✓','good')))))

    }
    throw new Error('Missing animation '+scenario)
}
