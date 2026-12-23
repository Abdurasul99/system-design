// The animations of the first 17 lessons, in the order of course.js. Every lesson has the four steps written there.
import { hop, node, now, type Movie } from './movie.ts'

const CLIENT = 'Телефон|Phone|휴대폰', SERVICE = 'Сервис|Service|서비스', DB = 'База|Database|데이터베이스', BUYER = 'Покупатель|Shopper|구매자'

const request: Movie = {
  meter: { 'Прошло времени|Time so far|경과 시간': '0 ms' },
  nodes: [
    node('phone', 'phone', CLIENT, 0, 0, { rows: [['Баланс|Balance|잔액', '…']] }), node('gate', 'gateway', 'Шлюз|Gateway|게이트웨이', 1),
    node('api', 'server', SERVICE, 2), node('db', 'db', DB, 3, 0, { rows: [['id 42', '12500 ¢']] }),
  ],
  steps: [
    [now('Ты открыл приложение банка. Баланса на экране ещё нет.|You open the banking app. The balance is not there yet.|은행 앱을 열었습니다. 아직 잔액이 보이지 않습니다.'),
      hop('phone>gate', 'GET /balance', 'Телефон отправляет вопрос: «Сколько на счёте?» Канал зашифрован.|The phone sends a question: “How much is on the account?” The channel is encrypted.|휴대폰이 "잔액이 얼마인가요?"라고 묻습니다. 통신은 암호화됩니다.', {}, { meter: { 'Прошло времени|Time so far|경과 시간': '30 ms' } })],
    [now('Шлюз работает как охрана у входа: кто ты и не слишком ли часто спрашиваешь?|The gateway is like a guard at the door: who are you, and are you asking too often?|게이트웨이는 입구의 경비원입니다. 누구인지, 너무 자주 묻지 않는지 확인합니다.', { gate: { mark: 'токен?|token?|토큰?', tone: 'wait' } }),
      hop('gate>api', 'user=42', 'Пропуск в порядке. Сервис ещё раз проверяет: этот счёт точно твой?|The pass is fine. The service checks once more: is this account really yours?|통과했습니다. 서비스는 이 계좌가 정말 본인 것인지 다시 확인합니다.', { gate: { mark: '✓', tone: 'ok' }, api: { mark: 'счёт твой ✓|yours ✓|본인 ✓', tone: 'ok' } }, { meter: { 'Прошло времени|Time so far|경과 시간': '50 ms' } })],
    [hop('api>db', 'SELECT … id = 42', 'Сервис просит базу: «Дай строку счёта 42».|The service asks the database: “Give me the row of account 42.”|서비스가 DB에 "계좌 42의 행을 주세요"라고 요청합니다.', { db: { mark: 'ищу|searching|검색 중', tone: 'wait' } }),
      hop('db>api', '12500 ¢', 'База ответила за 12 мс. Деньги хранят в центах, чтобы не терять копейки при округлении.|The database answers in 12 ms. Money is kept in cents, so rounding never loses any.|DB가 12ms 만에 답합니다. 반올림 손실이 없도록 금액은 센트로 저장합니다.', { db: { mark: '12 ms', tone: 'ok' } }, { meter: { 'Прошло времени|Time so far|경과 시간': '62 ms' } })],
    [hop('api>gate>phone', '200 OK · $125.00', 'Ответ идёт назад той же дорогой.|The answer travels back the same way.|응답은 같은 길로 돌아갑니다.', { phone: { rows: [['Баланс|Balance|잔액', '$125.00', 'ok']], tone: 'ok' } }, { meter: { 'Прошло времени|Time so far|경과 시간': '120 ms' } }),
      now('Всего 120 мс, а база заняла только 12. Ускорять нужно весь путь, а не одну базу.|120 ms in total, and the database took only 12. Speed up the whole path, not just the database.|총 120ms 중 DB는 12ms뿐입니다. DB만이 아니라 전체 경로를 개선해야 합니다.', { db: { mark: '12 / 120 ms', tone: '' } })],
  ],
}

const balancing: Movie = {
  meter: { 'Приходит|Arriving|유입': '0/s', 'Не успеваем|Falling behind|밀리는 양': '0/s' },
  nodes: [
    node('crowd', 'user', 'Люди|People|사용자', 0, 0.5), node('lb', 'balancer', 'Балансировщик|Balancer|로드 밸런서', 1, 0.5, { pile: 0 }),
    node('a', 'server', 'Сервер A|Server A|서버 A', 2, 0, { load: 0 }), node('b', 'server', 'Сервер B|Server B|서버 B', 2, 1, { load: 0 }),
  ],
  steps: [
    [now('Обычно приходит 300 запросов в секунду. Но в час пик их втрое больше.|Usually 300 requests arrive per second. At rush hour there are three times more.|평소에는 초당 300건이지만 피크에는 세 배가 됩니다.', {}, { flow: { 'crowd>lb': 2 }, meter: { 'Приходит|Arriving|유입': '300/s' } }),
      now('Готовимся к пику: 900 в секунду. Среднее число тут обманывает.|We prepare for the peak: 900 per second. The average is misleading here.|피크인 초당 900건에 맞춰 준비합니다. 평균값은 오해를 부릅니다.', {}, { flow: { 'crowd>lb': 6 }, meter: { 'Приходит|Arriving|유입': '900/s' } })],
    [now('Балансировщик раздаёт запросы по очереди: один сюда, другой туда.|The balancer hands out requests in turn: one here, one there.|로드 밸런서가 요청을 번갈아 나눠 줍니다.', { a: { load: 75, tone: 'ok' }, b: { load: 75, tone: 'ok' } }, { flow: { 'lb>a': 3, 'lb>b': 3 } }),
      now('Каждый сервер может 600 в секунду, а получает 450. Есть запас.|Each server can take 600 per second and gets 450. There is room to spare.|각 서버는 초당 600건까지 가능하고 450건을 받습니다. 여유가 있습니다.', { a: { mark: '450 / 600' }, b: { mark: '450 / 600' } })],
    [now('Сервер B сломался.|Server B breaks down.|서버 B가 고장 났습니다.', { b: { off: true, tone: 'fail', load: 0, mark: '503' } }, { flow: { 'lb>b': 0 } }),
      hop('lb>b', 'ты жив?|alive?|살아 있니?', 'Балансировщик всё время спрашивает серверы: «Ты жив?» B молчит.|The balancer keeps asking the servers: “Are you alive?” B is silent.|로드 밸런서는 계속 "살아 있니?"라고 묻습니다. B는 대답이 없습니다.', { lb: { mark: 'B исключён|B removed|B 제외', tone: 'wait' } }, { tone: 'fail' })],
    [now('Теперь все 900 идут на A, а он может только 600.|Now all 900 go to A, but it can take only 600.|이제 900건이 모두 A로 가지만 A는 600건만 처리합니다.', { a: { load: 100, tone: 'fail', mark: '900 / 600' }, lb: { pile: 6 } }, { flow: { 'lb>a': 6 }, meter: { 'Не успеваем|Falling behind|밀리는 양': '300/s' } }),
      now('Каждую секунду 300 человек встают в очередь. Она растёт и не кончается.|Every second 300 more people join the queue. It only keeps growing.|매초 300명이 대기열에 섭니다. 줄은 계속 늘어납니다.', { lb: { pile: 22 } }),
      now('Вывод: нужны три сервера. Тогда при поломке одного двое оставшихся держат 1200.|The lesson: you need three servers. When one fails, the other two still carry 1,200.|결론: 서버 세 대가 필요합니다. 한 대가 고장 나도 두 대가 1,200건을 버팁니다.', { b: { off: false, tone: 'ok', load: 75, mark: 'B + C' }, a: { load: 75, tone: 'ok', mark: '450 / 600' }, lb: { pile: 0, mark: '✓', tone: 'ok' } }, { flow: { 'lb>a': 3, 'lb>b': 3 }, meter: { 'Не успеваем|Falling behind|밀리는 양': '0/s' } })],
  ],
}

const caching: Movie = {
  meter: { 'Ответ за|Answer in|응답 시간': '…', 'Запросов к базе|Database reads|DB 조회': '0/s' },
  nodes: [
    node('buyer', 'phone', BUYER, 0, 0.5, { rows: [['Цена|Price|가격', '…']] }), node('api', 'server', 'Магазин|Shop|쇼핑몰', 1, 0.5),
    node('redis', 'cache', 'Кэш Redis|Redis cache|Redis 캐시', 2, 0, { rows: [] }), node('db', 'db', DB, 2, 1, { rows: [['item:7', '$80']] }),
  ],
  steps: [
    [hop('buyer>api', 'item:7', 'Покупатель открывает карточку кроссовок.|A shopper opens the page of some sneakers.|구매자가 운동화 상품을 엽니다.'),
      hop('api>redis', 'item:7 ?', 'Магазин сначала смотрит в кэш: это быстрая память рядом.|The shop looks into the cache first: fast memory close by.|쇼핑몰은 먼저 가까운 빠른 메모리인 캐시를 봅니다.', { redis: { mark: 'пусто|empty|비어 있음', tone: 'wait' } }),
      hop('redis>api', 'нет|no|없음', 'Там пусто. Это называется промах.|It is empty. This is called a miss.|비어 있습니다. 이것을 미스라고 합니다.', {}, { tone: 'wait' })],
    [hop('api>db', 'SELECT price', 'Идём в базу. Она надёжная, но медленнее.|We go to the database. It is reliable but slower.|DB로 갑니다. 믿을 수 있지만 더 느립니다.'),
      hop('db>api', '$80', 'База нашла цену за 40 мс.|The database finds the price in 40 ms.|DB가 40ms 만에 가격을 찾습니다.', {}, { meter: { 'Ответ за|Answer in|응답 시간': '40 ms', 'Запросов к базе|Database reads|DB 조회': '1000/s' } })],
    [hop('api>redis', 'item:7 = $80 · 60 s', 'Магазин кладёт копию в кэш и вешает на неё срок годности: 60 секунд. Это TTL.|The shop puts a copy into the cache with a use-by date: 60 seconds. That is the TTL.|쇼핑몰은 60초 유효 기간을 붙여 사본을 캐시에 둡니다. 이것이 TTL입니다.', { redis: { rows: [['item:7', '$80', 'ok'], ['TTL', '60 s']], mark: 'есть копия|copy stored|사본 있음', tone: 'ok' } }),
      now('Продавец поднял цену до $85. В кэше всё ещё $80: копия устарела.|The seller raises the price to $85. The cache still says $80: the copy is stale.|판매자가 가격을 $85로 올렸습니다. 캐시는 아직 $80입니다. 사본이 낡았습니다.', { db: { rows: [['item:7', '$85', 'ok']] }, redis: { rows: [['item:7', '$80', 'fail'], ['TTL', '55 s']], mark: 'устарело|stale|오래됨', tone: 'fail' } }),
      hop('api>redis', 'DEL item:7', 'Поэтому при смене цены ключ удаляют, и следующий покупатель возьмёт свежую.|So the key is deleted when the price changes, and the next shopper gets the fresh one.|그래서 가격이 바뀌면 키를 지웁니다. 다음 구매자는 새 가격을 받습니다.', { redis: { rows: [['item:7', '$85', 'ok'], ['TTL', '60 s']], mark: 'свежая копия|fresh copy|새 사본', tone: 'ok' } })],
    [hop('buyer>api>redis', 'item:7 ?', 'Следующий покупатель открывает ту же карточку.|The next shopper opens the same page.|다음 구매자가 같은 상품을 엽니다.'),
      hop('redis>api>buyer', '$85', 'Кэш отвечает сразу, базу не тревожим. Это попадание.|The cache answers at once; the database is left alone. This is a hit.|캐시가 바로 답하고 DB는 쉬게 둡니다. 이것이 적중입니다.', { buyer: { rows: [['Цена|Price|가격', '$85', 'ok']], tone: 'ok' } }, { meter: { 'Ответ за|Answer in|응답 시간': '2 ms' } }),
      now('Если 95 из 100 чтений попадают в кэш, до базы доходит 50 в секунду вместо 1000.|If 95 of 100 reads hit the cache, 50 per second reach the database instead of 1,000.|100건 중 95건이 적중하면 DB에는 초당 1,000건 대신 50건만 갑니다.', {}, { flow: { 'buyer>api': 5, 'api>redis': 5, 'api>db': 1 }, meter: { 'Запросов к базе|Database reads|DB 조회': '50/s' } })],
  ],
}

const queues: Movie = {
  meter: { 'Клиент ждёт|Customer waits|고객 대기': '…', 'В очереди|Queued|대기 중': '0' },
  nodes: [
    node('api', 'server', 'Приём заказов|Order desk|주문 접수', 0), node('db', 'db', DB, 1, 0, { rows: [] }),
    node('queue', 'queue', 'Очередь|Queue|큐', 2, 0, { pile: 0 }), node('worker', 'worker', 'Обработчик чеков|Receipt worker|영수증 워커', 3),
  ],
  steps: [
    [now('Пришёл заказ. Нужно сохранить его и отправить чек. Чек медленный, заставлять клиента ждать не хочется.|An order arrives. We must save it and send a receipt. Receipts are slow, and we do not want the customer to wait.|주문이 왔습니다. 저장하고 영수증도 보내야 합니다. 영수증은 느려서 고객을 기다리게 하고 싶지 않습니다.', { api: { mark: 'заказ 81|order 81|주문 81' } }),
      hop('api>db', 'COMMIT', 'Одним действием пишем две строки: сам заказ и записку «отправить чек». Либо обе, либо ни одной.|One action writes two rows: the order and a note “send the receipt.” Both or none.|한 번에 두 줄을 씁니다. 주문과 "영수증 보내기" 메모입니다. 둘 다 아니면 모두 없습니다.', { db: { rows: [['orders', '81', 'ok'], ['outbox', '81', 'ok']], tone: 'ok' } }, { meter: { 'Клиент ждёт|Customer waits|고객 대기': '20 ms' } })],
    [hop('db>queue', '81', 'Записку перекладываем в очередь. Клиент уже получил «Заказ принят».|The note moves to the queue. The customer already sees “Order accepted.”|메모를 큐로 옮깁니다. 고객은 이미 "주문 완료"를 봤습니다.', { queue: { pile: 1 } }, { meter: { 'В очереди|Queued|대기 중': '1' } }),
      hop('db>queue', '81', 'Если сбой случился до отметки «отправлено», записка уйдёт второй раз. Это нормально, нужно лишь быть готовым.|If a crash comes before the note is marked as sent, it goes out twice. That is normal; we only have to be ready.|"전송됨" 표시 전에 장애가 나면 메모가 두 번 갑니다. 정상이며 대비만 하면 됩니다.', { queue: { pile: 2, mark: 'повтор|duplicate|중복', tone: 'wait' } }, { tone: 'wait', meter: { 'В очереди|Queued|대기 중': '2' } })],
    [hop('queue>worker', '81', 'Обработчик берёт записку и отправляет чек, когда ему удобно.|The worker takes a note and sends the receipt at its own pace.|워커가 자기 속도로 메모를 꺼내 영수증을 보냅니다.', { worker: { rows: [['81', '✓', 'ok']], tone: 'ok' }, queue: { pile: 1, mark: '', tone: '' } }),
      hop('queue>worker', '81', 'Пришёл повтор. Обработчик помнит номер 81 и второй чек не шлёт.|The duplicate arrives. The worker remembers number 81 and sends no second receipt.|중복이 왔습니다. 워커는 81번을 기억하고 두 번째 영수증을 보내지 않습니다.', { worker: { mark: '81 уже был|81 seen|81 처리됨', tone: 'wait' }, queue: { pile: 0 } }, { tone: 'wait' })],
    [now('Распродажа: приходит 500 заказов в секунду, а чеков успеваем 400.|A sale: 500 orders per second arrive, but only 400 receipts get done.|할인 행사: 초당 500건이 오지만 영수증은 400건만 처리됩니다.', { queue: { pile: 8 }, worker: { mark: '400/s', tone: 'wait' }, api: { mark: '500/s' } }, { flow: { 'api>db': 5, 'db>queue': 5, 'queue>worker': 4 }, meter: { 'В очереди|Queued|대기 중': '100' } }),
      now('Очередь растёт на 100 в секунду: через минуту там 6000. Заказы при этом не теряются.|The queue grows by 100 per second: 6,000 after a minute. No order is lost.|큐는 초당 100건씩 늘어 1분 뒤 6,000건이 됩니다. 주문은 사라지지 않습니다.', { queue: { pile: 24, mark: 'растёт|growing|증가 중', tone: 'fail' } }, { meter: { 'В очереди|Queued|대기 중': '6 000' } }),
      now('Добавили обработчиков: 600 в секунду. Очередь тает и через минуту пуста.|We add workers: 600 per second. The queue shrinks and is empty in a minute.|워커를 늘려 초당 600건. 큐가 줄어 1분 뒤 비워집니다.', { queue: { pile: 0, mark: 'пусто|empty|비어 있음', tone: 'ok' }, worker: { mark: '600/s', tone: 'ok' } }, { flow: { 'queue>worker': 6 }, meter: { 'В очереди|Queued|대기 중': '0' } })],
  ],
}

const schema: Movie = {
  nodes: [
    node('customer', 'user', 'Клиенты|Customers|고객', 0, 0, { rows: [['id 1', 'Anna']] }), node('orders', 'page', 'Заказы|Orders|주문', 1, 0, { rows: [] }),
    node('items', 'box', 'Позиции заказа|Order items|주문 항목', 2, 0, { rows: [] }), node('products', 'db', 'Товары|Products|상품', 3, 0, { rows: [['id 7', '$8']] }),
  ],
  steps: [
    [now('У каждой строки есть номер, который не повторяется. Это первичный ключ. Анна получила номер 1.|Every row has a number that never repeats. That is the primary key. Anna is number 1.|모든 행에는 겹치지 않는 번호가 있습니다. 이것이 기본 키입니다. Anna는 1번입니다.', { customer: { tone: 'ok' } }),
      hop('customer>orders', 'customer_id = 1', 'Заказ хранит не имя, а номер клиента. Это внешний ключ: ссылка на строку в другой таблице.|The order stores the customer’s number, not the name. That is a foreign key: a pointer to a row in another table.|주문에는 이름이 아니라 고객 번호를 저장합니다. 다른 테이블의 행을 가리키는 외래 키입니다.', { orders: { rows: [['id 81', '→ 1', 'ok']] } })],
    [now('В заказе много товаров, и один товар бывает во многих заказах. Одной ссылкой это не описать.|An order has many products, and a product is in many orders. A single pointer cannot describe that.|주문에는 상품이 여러 개이고 상품도 여러 주문에 들어갑니다. 참조 하나로는 표현할 수 없습니다.', { orders: { mark: '1 : ?', tone: 'wait' } }),
      hop('orders>items', 'order_id = 81', 'Поэтому нужна таблица-посредник: одна строка на каждый товар в заказе.|So we add a table in the middle: one row for every product in an order.|그래서 중간 테이블을 둡니다. 주문 속 상품마다 한 행입니다.', { items: { rows: [['81 · 1', '→ 7', 'ok']] }, orders: { mark: '1 : N', tone: 'ok' } })],
    [hop('items>products', 'product_id = 7', 'Название и текущую цену берём из каталога по номеру 7. Там они записаны один раз.|The name and the current price come from the catalog by number 7. They are written there once.|이름과 현재 가격은 7번으로 카탈로그에서 가져옵니다. 그곳에 한 번만 기록됩니다.'),
      now('Завтра цена станет $9. Но Анна платила $8! Цену покупки храним в позиции заказа.|Tomorrow the price becomes $9. But Anna paid $8! The price paid is kept in the order item.|내일 가격은 $9이 됩니다. 하지만 Anna는 $8을 냈습니다! 구매 당시 가격은 주문 항목에 저장합니다.', { products: { rows: [['id 7', '$9', 'wait']] }, items: { rows: [['81 · 1', '→ 7'], ['Цена|Price paid|구매 가격', '$8', 'ok']] } })],
    [hop('items>orders', '3 × $8 = $24', 'Сумму заказа считаем из позиций: 3 штуки по $8.|The total comes from the items: 3 pieces at $8.|합계는 항목에서 계산합니다. $8짜리 3개입니다.', { orders: { rows: [['id 81', '$24', 'ok']] } }),
      now('Кто-то пытается записать количество −1. База сама не пустит: на колонке стоит правило CHECK.|Someone tries to store a quantity of −1. The database itself refuses: the column has a CHECK rule.|누군가 수량 −1을 저장하려 합니다. 열의 CHECK 규칙이 있어 DB가 스스로 거부합니다.', { items: { mark: '−1 ✕', tone: 'fail' } })],
  ],
}

const indexes: Movie = {
  meter: { 'Прочитано строк|Rows read|읽은 행': '…', 'Время|Time|시간': '…' },
  nodes: [
    node('query', 'search', 'Запрос|Query|쿼리', 0, 0.5, { mark: 'счёт 42 → 20|acct 42 → 20|계좌 42 → 20건' }), node('plan', 'gateway', 'Планировщик|Planner|플래너', 1, 0.5),
    node('tree', 'page', 'Индекс|Index|인덱스', 2, 0, { rows: [['41', '…'], ['42', '…'], ['43', '…']] }), node('heap', 'db', 'Таблица: 10 млн строк|Table: 10M rows|테이블: 1천만 행', 2, 1, { load: 0 }),
  ],
  steps: [
    [hop('query>plan', 'LIMIT 20', 'Просим 20 последних операций счёта 42.|We ask for the last 20 operations of account 42.|계좌 42의 최근 거래 20건을 요청합니다.'),
      hop('plan>heap', 'читать всё|read all|전부 읽기', 'Индекса нет, значит, придётся перечитать всю таблицу. Как искать слово в книге без указателя.|Without an index the whole table must be read. Like finding a word in a book without an index page.|인덱스가 없으면 테이블 전체를 읽어야 합니다. 색인 없는 책에서 단어를 찾는 것과 같습니다.', { heap: { load: 100, tone: 'fail' } }, { tone: 'fail', meter: { 'Прочитано строк|Rows read|읽은 행': '10 000 000', 'Время|Time|시간': '4 s' } })],
    [now('Создаём индекс: отсортированный указатель «счёт, потом время».|We create an index: a sorted list of “account, then time.”|"계좌, 그다음 시간" 순으로 정렬된 인덱스를 만듭니다.', { tree: { tone: 'ok', mark: 'по порядку|sorted|정렬됨' }, heap: { load: 0, tone: '' } }),
      hop('plan>tree', '42 ?', 'Теперь идём по указателю сразу к счёту 42. Чужие строки даже не трогаем.|Now we go straight to account 42 and never touch the others.|이제 바로 계좌 42로 갑니다. 다른 행은 건드리지 않습니다.', { tree: { rows: [['41', '·'], ['42', '12:09…', 'ok'], ['43', '·']] } })],
    [hop('tree>heap', '20 адресов|20 addresses|주소 20개', 'В указателе записано, где лежат строки. Берём ровно 20 и останавливаемся.|The index says where the rows are. We take exactly 20 and stop.|인덱스에 행의 위치가 있습니다. 정확히 20건만 읽고 멈춥니다.', { heap: { load: 1, tone: 'ok' } }, { meter: { 'Прочитано строк|Rows read|읽은 행': '20', 'Время|Time|시간': '1 ms' } }),
      hop('heap>plan>query', '20', 'Было 4 секунды, стала 1 миллисекунда.|It was 4 seconds and is now 1 millisecond.|4초가 1밀리초로 줄었습니다.', { query: { mark: '20 ✓', tone: 'ok' } })],
    [hop('query>plan', 'EXPLAIN ANALYZE', 'Не верь на слово: команда EXPLAIN ANALYZE показывает, как база искала на самом деле.|Do not guess: EXPLAIN ANALYZE shows how the database really searched.|추측하지 마세요. EXPLAIN ANALYZE가 실제 검색 방법을 보여줍니다.', { plan: { mark: 'Index Scan', tone: 'ok' } }),
      now('Цена индекса: при каждой записи его тоже надо обновлять. Поэтому не ставь индекс на всё подряд.|The price of an index: every write must update it too. So do not index everything.|인덱스의 대가: 쓸 때마다 함께 갱신해야 합니다. 모든 열에 만들지 마세요.', { tree: { mark: 'запись +1|write +1|쓰기 +1', tone: 'wait' } })],
  ],
}

const locks: Movie = {
  meter: { 'Билетов осталось|Tickets left|남은 티켓': '1' },
  nodes: [
    node('a', 'user', 'Аня|Anya|아냐', 0), node('stock', 'db', 'Последний билет|The last ticket|마지막 티켓', 1, 0, { rows: [['available', '1']] }),
    node('b', 'user', 'Борис|Boris|보리스', 2), 
  ],
  steps: [
    [hop('a>stock', 'купить|buy|구매', 'Аня нажимает «Купить». База меняет 1 на 0 и вешает на строку замок.|Anya presses “Buy.” The database changes 1 to 0 and puts a lock on the row.|아냐가 "구매"를 누릅니다. DB는 1을 0으로 바꾸고 행을 잠급니다.', { stock: { rows: [['available', '1 → 0', 'wait']], mark: '🔒 Аня|🔒 Anya|🔒 아냐', tone: 'wait' }, a: { mark: 'оформляет|checking out|진행 중' } }),
      now('Замок висит, пока Аня не закончит. Остальные могут смотреть, но не менять.|The lock stays until Anya is done. Others may look but not change.|아냐가 끝낼 때까지 잠겨 있습니다. 다른 사람은 볼 수만 있습니다.')],
    [hop('b>stock', 'купить|buy|구매', 'Борис нажал ту же кнопку на долю секунды позже.|Boris presses the same button a moment later.|보리스가 아주 조금 늦게 같은 버튼을 누릅니다.', { b: { mark: 'ждёт|waiting|대기', tone: 'wait' } }, { tone: 'wait' }),
      now('База ставит его в ожидание. Без замка оба увидели бы «1» и билет продали бы дважды.|The database makes him wait. Without the lock both would see “1” and the ticket would be sold twice.|DB는 보리스를 기다리게 합니다. 잠금이 없으면 둘 다 "1"을 보고 표가 두 번 팔립니다.')],
    [hop('a>stock', 'COMMIT', 'Аня оплатила. Заказ и новый остаток сохраняются вместе, замок снят.|Anya has paid. The order and the new count are saved together, and the lock is released.|아냐가 결제했습니다. 주문과 새 수량이 함께 저장되고 잠금이 풀립니다.', { stock: { rows: [['available', '0', 'ok']], mark: '🔓', tone: '' }, a: { mark: 'билет её ✓|hers ✓|구매 완료 ✓', tone: 'ok' } }, { meter: { 'Билетов осталось|Tickets left|남은 티켓': '0' } }),
      now('Если бы оплата сорвалась, ROLLBACK вернул бы билет на место: всё или ничего.|If the payment had failed, ROLLBACK would have put the ticket back: all or nothing.|결제가 실패했다면 ROLLBACK이 표를 되돌렸을 것입니다. 전부 아니면 전무입니다.')],
    [now('Очередь Бориса. База заново проверяет условие «остаток больше нуля».|Boris is next. The database checks again whether anything is left.|보리스 차례입니다. DB가 남은 수량을 다시 확인합니다.', { stock: { mark: '0 > 0 ?', tone: 'wait' } }),
      hop('stock>b', '0 строк|0 rows|0행', 'Остаток ноль, изменено 0 строк. Борис видит «Распродано», и никто не обманут.|Nothing is left, 0 rows changed. Boris sees “Sold out,” and nobody is cheated.|남은 표가 없어 0행이 변경됩니다. 보리스는 "매진"을 봅니다.', { b: { mark: 'распродано|sold out|매진', tone: 'fail' }, stock: { mark: '', tone: '' } }, { tone: 'fail' })],
  ],
}

const mvcc: Movie = {
  nodes: [
    node('reader', 'user', 'Отчёт|Report|보고서', 0, 0.5), node('v1', 'page', 'Версия 1|Version 1|버전 1', 1, 0, { rows: [['Баланс|Balance|잔액', '$100']] }),
    node('v2', 'page', 'Версия 2|Version 2|버전 2', 1, 1, { hidden: true, rows: [['Баланс|Balance|잔액', '$70']] }), node('writer', 'card', 'Покупка|Purchase|구매', 2, 0.5),
  ],
  steps: [
    [hop('reader>v1', 'SELECT', 'Отчёт начинает читать и как бы фотографирует базу на этот момент.|The report starts reading and takes a kind of photo of the database at this moment.|보고서가 읽기를 시작하며 그 순간의 DB를 사진처럼 찍습니다.'),
      hop('v1>reader', '$100', 'На фотографии баланс $100.|In the photo the balance is $100.|사진 속 잔액은 $100입니다.', { reader: { mark: '📷 $100', tone: 'ok' } })],
    [now('В это время проходит покупка на $30.|Meanwhile a purchase of $30 goes through.|그사이 $30 구매가 진행됩니다.', { writer: { mark: '−$30', tone: 'wait' } }),
      hop('writer>v2', '$70', 'База не стирает старую строку, а кладёт рядом новую версию. Никто никого не ждёт.|The database does not erase the old row; it puts a new version next to it. Nobody waits for anybody.|DB는 이전 행을 지우지 않고 옆에 새 버전을 둡니다. 아무도 기다리지 않습니다.', { v2: { hidden: false, tone: 'ok' }, writer: { mark: '✓', tone: 'ok' } })],
    [hop('reader>v1', 'SELECT', 'Отчёт читает второй раз.|The report reads a second time.|보고서가 두 번째로 읽습니다.'),
      hop('v1>reader', '$100', 'И снова видит $100: у него своя фотография. Поэтому цифры в отчёте сходятся.|And sees $100 again: it has its own photo. That is why the numbers in the report add up.|또 $100을 봅니다. 자기 사진이 있기 때문입니다. 그래서 보고서의 숫자가 맞습니다.', { reader: { mark: '📷 = $100', tone: 'ok' } })],
    [hop('reader>v2', 'новый SELECT|new SELECT|새 SELECT', 'Новый отчёт делает новую фотографию и видит уже $70.|A new report takes a new photo and sees $70.|새 보고서는 새 사진을 찍고 $70을 봅니다.', { reader: { mark: '📷 $70', tone: 'ok' }, v1: { tone: 'wait', mark: 'не нужна|unused|불필요' } }),
      now('Старая версия больше никому не нужна. Уборщик VACUUM освобождает место.|Nobody needs the old version any more. The cleaner, VACUUM, frees the space.|이전 버전은 아무도 쓰지 않습니다. 청소부 VACUUM이 공간을 비웁니다.', { v1: { off: true, mark: 'VACUUM', tone: '' } })],
  ],
}

const partitions: Movie = {
  meter: { 'Просмотрено данных|Data scanned|읽은 데이터': '…' },
  nodes: [
    node('car', 'car', 'Машины|Cars|차량', 0, 0.5), node('events', 'gateway', 'События|Events|이벤트', 1, 0.5),
    node('jan', 'db', 'Январь|January|1월', 2, 0, { load: 0 }), node('feb', 'db', 'Февраль|February|2월', 2, 1, { load: 0 }),
  ],
  steps: [
    [now('Машины шлют 500 событий в секунду. За сутки это 43 миллиона строк.|Cars send 500 events per second. That is 43 million rows a day.|차량이 초당 500건을 보냅니다. 하루 4,300만 행입니다.', { events: { mark: '43M / 24 h' } }, { flow: { 'car>events': 5 } }),
      now('В одной таблице через год будет 15 миллиардов строк. Искать и чистить станет мучительно.|One table would hold 15 billion rows after a year. Searching and cleaning would become painful.|한 테이블이면 1년 뒤 150억 행입니다. 검색과 정리가 고통스러워집니다.', { events: { mark: '15 млрд|15 billion|150억', tone: 'fail' } })],
    [now('Делим таблицу по месяцам, как папки в шкафу.|We split the table by month, like folders in a cabinet.|서랍 속 폴더처럼 월별로 나눕니다.', { events: { mark: 'по месяцам|by month|월별', tone: 'ok' } }, { flow: { 'car>events': 3 } }),
      hop('events>jan', '31.01', 'Запись от 31 января сама попадает в январскую папку.|A record of 31 January goes to the January folder by itself.|1월 31일 기록은 알아서 1월 폴더로 갑니다.', { jan: { load: 100, tone: 'ok' } }),
      hop('events>feb', '01.02', 'Запись от 1 февраля попадает в февральскую.|A record of 1 February goes to the February one.|2월 1일 기록은 2월로 갑니다.', { feb: { load: 40, tone: 'ok' } })],
    [hop('events>feb', '12.02 ?', 'Ищем поездку 12 февраля. База открывает только папку «Февраль».|We look for a trip on 12 February. The database opens only the February folder.|2월 12일 운행을 찾습니다. DB는 2월 폴더만 엽니다.', { jan: { tone: '', mark: 'не читаем|skipped|건너뜀' }, feb: { mark: 'читаем|reading|읽는 중' } }, { meter: { 'Просмотрено данных|Data scanned|읽은 데이터': '1 / 12' } })],
    [now('Хранить январь больше не нужно. Удалять миллиарды строк по одной было бы долго.|January is no longer needed. Deleting billions of rows one by one would take ages.|1월은 더 필요 없습니다. 수십억 행을 하나씩 지우면 오래 걸립니다.', { jan: { mark: 'срок вышел|expired|만료', tone: 'wait' }, feb: { mark: '' } }),
      now('Папку «Январь» отцепляем целиком: одно быстрое действие, остальные данные не тронуты.|We detach the whole January folder: one quick action, and the rest is untouched.|1월 폴더를 통째로 떼어냅니다. 빠른 작업 한 번이며 나머지는 그대로입니다.', { jan: { off: true, load: 0, mark: 'DETACH', tone: '' } })],
  ],
}

const replication: Movie = {
  nodes: [
    node('client', 'phone', CLIENT, 0, 0.5, { rows: [['Вижу|I see|화면', '$100']] }), node('primary', 'db', 'Главная база|Primary|주 서버', 1, 0, { rows: [['Баланс|Balance|잔액', '$100']] }),
    node('wal', 'page', 'Журнал WAL|WAL log|WAL 로그', 2, 0, { rows: [] }), node('replica', 'db', 'Копия (реплика)|Copy (replica)|복제본', 1, 1, { rows: [['Баланс|Balance|잔액', '$100']] }),
  ],
  steps: [
    [hop('client>primary', '−$30', 'Ты перевёл другу $30. Все записи принимает только главная база.|You send a friend $30. Only the primary database accepts writes.|친구에게 $30을 보냈습니다. 쓰기는 주 서버만 받습니다.', { primary: { mark: 'запись|writing|쓰는 중', tone: 'wait' } })],
    [hop('primary>wal', '100 → 70', 'Сначала строчка в журнал на диске, потом всё остальное. Даже если выключат свет, журнал поможет всё восстановить.|First a line in the log on disk, then everything else. Even after a power cut the log restores it all.|먼저 디스크의 로그에 기록합니다. 전원이 꺼져도 로그로 복구할 수 있습니다.', { wal: { rows: [['#1', '100 → 70', 'ok']], tone: 'ok' } }),
      hop('primary>client', 'COMMIT ✓', 'Журнал сохранён, значит, перевод подтверждён.|The log is saved, so the transfer is confirmed.|로그가 저장되었으니 이체가 확정됩니다.', { primary: { rows: [['Баланс|Balance|잔액', '$70', 'ok']], mark: '✓', tone: 'ok' } })],
    [hop('client>replica', 'баланс?|balance?|잔액?', 'Ты сразу обновил экран, и запрос попал на копию.|You refresh the screen at once, and the request goes to the copy.|바로 화면을 새로 고쳤고 요청이 복제본으로 갔습니다.', { replica: { mark: 'отстаёт|behind|지연', tone: 'wait' } }),
      hop('replica>client', '$100', 'Копия ещё не получила новость и показывает старые $100. Это и есть задержка реплики.|The copy has not heard the news yet and shows the old $100. This is replication lag.|복제본은 아직 소식을 못 받아 이전 $100을 보여줍니다. 이것이 복제 지연입니다.', { client: { rows: [['Вижу|I see|화면', '$100 ?!', 'fail']], tone: 'fail' } }, { tone: 'fail' })],
    [hop('wal>replica', '100 → 70', 'Копия читает журнал и повторяет те же изменения.|The copy reads the log and repeats the same changes.|복제본이 로그를 읽고 같은 변경을 반복합니다.', { replica: { rows: [['Баланс|Balance|잔액', '$70', 'ok']], mark: 'догнала|caught up|따라잡음', tone: 'ok' } }),
      hop('replica>client', '$70', 'Теперь всё сходится. А сразу после записи читай с главной базы.|Now everything matches. Right after a write, read from the primary.|이제 모두 맞습니다. 쓰기 직후에는 주 서버에서 읽으세요.', { client: { rows: [['Вижу|I see|화면', '$70', 'ok']], tone: 'ok' } })],
  ],
}

const transfer: Movie = {
  meter: { 'Денег всего|Money in total|총금액': '$120' },
  nodes: [
    node('a', 'card', 'Кошелёк Ани|Anya’s wallet|아냐의 지갑', 0, 0, { rows: [['Баланс|Balance|잔액', '$100']] }), node('api', 'server', 'Переводы|Transfers|이체 서비스', 1, 0),
    node('ledger', 'page', 'Журнал проводок|Ledger|원장', 2, 0, { rows: [] }), node('b', 'card', 'Кошелёк Бориса|Boris’s wallet|보리스의 지갑', 3, 0, { rows: [['Баланс|Balance|잔액', '$20']] }),
  ],
  steps: [
    [hop('a>api', '$30 → Борис|$30 → Boris|$30 → 보리스', 'Аня переводит Борису $30.|Anya sends Boris $30.|아냐가 보리스에게 $30을 보냅니다.'),
      now('Главное правило: денег всего должно остаться $120. Не больше и не меньше.|The main rule: the total must stay $120. No more, no less.|핵심 규칙: 총금액은 $120으로 유지되어야 합니다.', { api: { mark: '100 + 20 = 120' } })],
    [now('Запираем оба кошелька, чтобы никто не поменял их одновременно.|Lock both wallets, so nobody changes them at the same time.|동시에 바뀌지 않도록 두 지갑을 잠급니다.', { a: { mark: '🔒', tone: 'wait' }, b: { mark: '🔒', tone: 'wait' } }),
      now('Под замком проверяем: у Ани есть $30? Есть $100.|Behind the lock we check: does Anya have $30? She has $100.|잠근 상태에서 아냐에게 $30이 있는지 확인합니다. $100이 있습니다.', { api: { mark: '100 ≥ 30 ✓', tone: 'ok' } })],
    [hop('api>ledger', '−30 / +30', 'Пишем в журнал две строки: минус у Ани и плюс у Бориса. В сумме ноль.|We write two lines in the ledger: minus for Anya, plus for Boris. Together they add up to zero.|원장에 두 줄을 씁니다. 아냐는 마이너스, 보리스는 플러스. 합은 0입니다.', { ledger: { rows: [['Аня|Anya|아냐', '−$30', 'fail'], ['Борис|Boris|보리스', '+$30', 'ok']] } }),
      now('В этой же транзакции меняются оба баланса.|Both balances change in the same transaction.|같은 트랜잭션에서 두 잔액이 바뀝니다.', { a: { rows: [['Баланс|Balance|잔액', '$70', 'ok']] }, b: { rows: [['Баланс|Balance|잔액', '$50', 'ok']] } })],
    [hop('api>a', 'COMMIT ✓', 'Только теперь говорим Ане «Готово» и снимаем замки.|Only now do we tell Anya “Done” and release the locks.|이제야 아냐에게 "완료"를 알리고 잠금을 풉니다.', { a: { mark: '✓', tone: 'ok' }, b: { mark: '✓', tone: 'ok' } }),
      now('Проверка: 70 + 50 = 120. Журнал не стирают: возврат тоже пишут отдельной строкой.|The check: 70 + 50 = 120. The ledger is never erased: a refund is one more entry.|확인: 70 + 50 = 120. 원장은 지우지 않습니다. 환불도 새 줄로 씁니다.', { api: { mark: '70 + 50 = 120', tone: 'ok' }, ledger: { mark: 'Σ = 0', tone: 'ok' } })],
  ],
}

const retries: Movie = {
  meter: { 'Списано с карты|Charged|청구 금액': '$0' },
  nodes: [
    node('client', 'phone', BUYER, 0), node('api', 'server', 'Платежи|Payments|결제 서비스', 1), node('db', 'db', DB, 2, 0, { rows: [] }), node('bank', 'card', 'Банк|Bank|은행', 3),
  ],
  steps: [
    [now('Покупка на $30. Телефон придумывает для неё номер: K7.|A purchase of $30. The phone invents a number for it: K7.|$30 결제입니다. 휴대폰이 번호 K7을 만듭니다.', { client: { mark: 'K7 · $30' } }),
      hop('client>api', 'K7 · $30', 'Номер едет вместе с запросом. Одна покупка, один номер.|The number travels with the request. One purchase, one number.|번호가 요청과 함께 갑니다. 구매 하나에 번호 하나입니다.')],
    [hop('api>db', 'K7: в работе|K7: pending|K7: 진행 중', 'Прежде чем трогать деньги, записываем K7. Второй такой номер база не примет.|Before touching any money we write down K7. The database refuses a second one.|돈을 건드리기 전에 K7을 기록합니다. DB는 같은 번호를 두 번 받지 않습니다.', { db: { rows: [['K7', 'в работе|pending|진행 중', 'wait']] } })],
    [hop('api>bank', 'K7 · $30', 'Банк списывает деньги…|The bank takes the money…|은행이 돈을 청구하고…', { bank: { mark: 'K7 ✓', tone: 'ok' } }, { meter: { 'Списано с карты|Charged|청구 금액': '$30' } }),
      hop('bank>api', '✕', '…но ответ теряется по дороге. Мы не знаем, прошло или нет!|…but the reply is lost on the way. We do not know whether it worked!|…응답이 도중에 사라집니다. 성공했는지 알 수 없습니다!', { api: { mark: 'не знаю|unknown|알 수 없음', tone: 'fail' }, db: { rows: [['K7', '???', 'fail']] } }, { tone: 'fail' })],
    [hop('client>api', 'K7 · $30', 'Покупатель нажимает ещё раз. Номер тот же: K7.|The shopper presses again. The number is the same: K7.|구매자가 다시 누릅니다. 번호는 같은 K7입니다.', { api: { mark: 'K7 уже был|K7 is known|K7 있음', tone: 'wait' } }),
      hop('api>bank', 'что с K7?|what about K7?|K7은?', 'Вместо нового списания спрашиваем банк: «Что стало с K7?»|Instead of charging again we ask the bank: “What happened to K7?”|다시 청구하는 대신 은행에 "K7은 어떻게 됐나요?"라고 묻습니다.'),
      hop('bank>api>client', 'оплачено|paid|결제됨', 'Уже оплачено. Деньги сняты один раз, хотя нажали дважды.|Already paid. The money was taken once, although the button was pressed twice.|이미 결제되었습니다. 버튼은 두 번 눌렀지만 청구는 한 번입니다.', { db: { rows: [['K7', 'оплачено|paid|결제됨', 'ok']] }, api: { mark: '✓', tone: 'ok' }, client: { mark: 'K7 ✓', tone: 'ok' } })],
  ],
}

const saga: Movie = {
  nodes: [
    node('order', 'server', 'Заказ|Order|주문', 0, 0.5, { mark: 'O9' }), node('stock', 'box', 'Склад|Stock|재고', 1, 0, { rows: [['На полке|On the shelf|재고', '5'], ['Отложено|On hold|보류', '0']] }),
    node('pay', 'card', 'Оплата|Payment|결제', 1, 1), node('ship', 'car', 'Доставка|Delivery|배송', 2, 0.5),
  ],
  steps: [
    [now('Склад, оплата и доставка живут в разных базах. Одной общей транзакции на всех нет.|Stock, payment and delivery live in different databases. There is no single transaction for all.|재고, 결제, 배송은 서로 다른 DB에 있습니다. 전체를 묶는 트랜잭션은 없습니다.'),
      hop('order>stock', 'отложи 1|hold 1|1개 보류', 'Поэтому идём шагами. Сначала просим склад отложить товар.|So we go step by step. First we ask the stock to put the item aside.|그래서 단계별로 진행합니다. 먼저 상품을 보류합니다.', { stock: { rows: [['На полке|On the shelf|재고', '4'], ['Отложено|On hold|보류', '1', 'wait']], tone: 'ok' } })],
    [hop('order>pay', '$30', 'Второй шаг: списать деньги.|The second step: charge the card.|두 번째 단계: 결제합니다.'),
      hop('pay>order', 'отказ|declined|거절', 'На карте не хватает денег. Дальше идти нельзя, а товар уже отложен.|The card has too little money. We cannot go on, yet the item is already on hold.|잔액이 부족합니다. 더 갈 수 없는데 상품은 이미 보류 상태입니다.', { pay: { mark: '✕', tone: 'fail' }, order: { mark: 'O9: назад|O9: undo|O9: 되돌리기', tone: 'wait' } }, { tone: 'fail' })],
    [hop('order>stock', 'верни 1|release 1|1개 해제', 'Отменяем сделанное обратным действием: «верни товар на полку». Это компенсация.|We undo what was done with an opposite action: “put it back.” This is a compensation.|한 일을 반대 동작으로 되돌립니다. "다시 넣기". 이것이 보상입니다.', { stock: { rows: [['На полке|On the shelf|재고', '5', 'ok'], ['Отложено|On hold|보류', '0']] } }),
      hop('order>stock', 'верни 1|release 1|1개 해제', 'Команда может прийти дважды. Склад помнит O9 и второй раз ничего не прибавляет.|The command may arrive twice. The stock remembers O9 and adds nothing the second time.|명령이 두 번 올 수 있습니다. 재고는 O9를 기억하고 두 번째에는 더하지 않습니다.', { stock: { mark: 'O9 уже был|O9 seen|O9 처리됨' } }, { tone: 'wait' })],
    [now('Заказ отменён, товар на месте, деньги не сняты. До доставки дело не дошло.|The order is canceled, the item is back, no money was taken. Delivery was never called.|주문은 취소되고 상품은 제자리이며 청구도 없습니다. 배송은 호출되지 않았습니다.', { order: { mark: 'отменён|canceled|취소됨', tone: 'fail' }, ship: { mark: 'не звали|not called|호출 안 됨' } })],
  ],
}

const messaging: Movie = {
  nodes: [
    node('alice', 'phone', 'Алиса|Alice|앨리스', 0, 0, { rows: [] }), node('chat', 'server', 'Чат-сервер|Chat server|채팅 서버', 1), node('log', 'db', 'История|History|기록', 2, 0, { rows: [['41', '…']] }),
    node('bob', 'phone', 'Боб|Bob|밥', 3, 0, { off: true, mark: 'не в сети|offline|오프라인', rows: [['41', '…']] }),
  ],
  steps: [
    [now('WebSocket похож на открытую телефонную линию: говорить могут обе стороны.|A WebSocket is like an open phone line: both sides may speak.|WebSocket은 열린 전화선과 같습니다. 양쪽 모두 말할 수 있습니다.', {}, { flow: { 'alice>chat': 1, 'chat>alice': 1 } }),
      hop('alice>chat', 'm8: «Привет»|m8: “Hi”|m8: "안녕"', 'Алиса пишет Бобу. У сообщения есть её номер: m8.|Alice writes to Bob. The message carries her own number: m8.|앨리스가 밥에게 씁니다. 메시지에는 자체 번호 m8이 있습니다.', { alice: { rows: [['m8', '🕓', 'wait']] } })],
    [hop('chat>log', '42: m8', 'Сервер сохраняет сообщение и даёт ему порядковый номер в чате: 42.|The server stores the message and gives it the next number in the chat: 42.|서버가 메시지를 저장하고 채팅의 순번 42를 붙입니다.', { log: { rows: [['41', '…'], ['42', 'm8', 'ok']], tone: 'ok' } })],
    [hop('chat>alice', '✓', 'Алиса видит одну галочку: сохранено. Это ещё не значит «доставлено».|Alice sees one tick: saved. It does not mean “delivered” yet.|앨리스는 체크 하나를 봅니다. 저장됨이며 아직 "전달됨"은 아닙니다.', { alice: { rows: [['m8', '✓', 'ok']] } }),
      hop('chat>bob', '42', 'Боб в метро, связи нет. Сообщение не пропадёт: оно лежит в истории.|Bob is in the subway without a connection. The message is safe in the history.|밥은 지하철에 있어 연결이 없습니다. 메시지는 기록에 안전하게 있습니다.', {}, { tone: 'fail' })],
    [hop('bob>chat', 'есть 41|I have 41|41까지 있음', 'Боб вышел из метро и говорит: «У меня всё до 41».|Bob is back and says: “I have everything up to 41.”|밥이 돌아와 "41까지 있어요"라고 말합니다.', { bob: { off: false, mark: 'в сети|online|온라인', tone: 'ok' } }),
      hop('log>chat>bob', '42', 'Сервер досылает всё после 41.|The server sends everything after 41.|서버가 41 이후를 모두 보냅니다.', { bob: { rows: [['41', '…'], ['42', 'm8', 'ok']] } }),
      hop('bob>chat>alice', '✓✓', 'Телефон Боба подтвердил получение. Вторая галочка: доставлено.|Bob’s phone confirms. The second tick: delivered.|밥의 휴대폰이 확인합니다. 두 번째 체크: 전달됨.', { alice: { rows: [['m8', '✓✓', 'ok']], tone: 'ok' } })],
  ],
}

const cdn: Movie = {
  meter: { 'Ответ за|Answer in|응답 시간': '…', 'Нагрузка на источник|Load on the origin|원본 부하': '0' },
  nodes: [
    node('player', 'browser', 'Зритель в Ташкенте|Viewer in Tashkent|타슈켄트 시청자', 0), node('edge', 'globe', 'CDN рядом|CDN nearby|가까운 CDN', 1, 0, { rows: [] }),
    node('origin', 'server', 'Источник в США|Origin in the US|미국 원본 서버', 2), node('files', 'bucket', 'Хранилище видео|Video storage|동영상 저장소', 3),
  ],
  steps: [
    [now('Фильм заранее порезан на кусочки по 4 секунды, каждый в нескольких качествах.|The film is cut into 4-second pieces in advance, each in several qualities.|영화는 미리 4초 조각으로 나뉘고 각각 여러 화질이 있습니다.', { files: { mark: '#1 #2 … #7', tone: 'ok' } }),
      hop('player>edge', '#7 · 1080p', 'Плеер просит кусочек 7. Интернет слабый? Попросит качество ниже.|The player asks for piece 7. On a weak connection it asks for lower quality.|플레이어가 7번 조각을 요청합니다. 인터넷이 약하면 낮은 화질을 요청합니다.')],
    [now('Сначала смотрим в ближайшем узле CDN. Кусочка 7 там ещё нет.|We look in the nearest CDN node first. Piece 7 is not there yet.|가장 가까운 CDN 노드를 먼저 봅니다. 아직 7번이 없습니다.', { edge: { mark: 'нет|miss|없음', tone: 'wait' } }),
      hop('edge>origin>files', '#7 ?', 'Приходится идти через океан, к источнику и в хранилище.|We have to cross the ocean to the origin and the storage.|바다 건너 원본 서버와 저장소까지 가야 합니다.', {}, { tone: 'wait' })],
    [hop('files>origin>edge', '#7 · 2 MB', 'Кусочек приехал, и CDN оставляет себе копию.|The piece arrives, and the CDN keeps a copy.|조각이 도착하고 CDN이 사본을 보관합니다.', { edge: { rows: [['#7', '2 MB', 'ok']], mark: 'есть копия|copy stored|사본 있음', tone: 'ok' } }),
      hop('edge>player', '#7', 'Первый зритель подождал 300 мс.|The first viewer waited 300 ms.|첫 시청자는 300ms를 기다렸습니다.', {}, { meter: { 'Ответ за|Answer in|응답 시간': '300 ms' } })],
    [hop('edge>player', '#7', 'Второй зритель из того же города получает кусочек за 15 мс.|The second viewer in the same city gets it in 15 ms.|같은 도시의 두 번째 시청자는 15ms 만에 받습니다.', { player: { tone: 'ok' } }, { meter: { 'Ответ за|Answer in|응답 시간': '15 ms' } }),
      now('Миллион зрителей, а до источника доходит только 2 из 100 запросов. Он спокоен.|A million viewers, yet only 2 of 100 requests reach the origin. It stays calm.|시청자가 백만 명이어도 원본에는 100건 중 2건만 갑니다.', { player: { mark: '1 000 000' } }, { flow: { 'edge>player': 6, 'origin>edge': 1 }, meter: { 'Нагрузка на источник|Load on the origin|원본 부하': '2%' } })],
  ],
}

const cap: Movie = {
  nodes: [
    node('a', 'phone', 'Клиент в Сеуле|Client in Seoul|서울 고객', 0), node('seoul', 'db', 'Сеул|Seoul|서울', 1, 0, { rows: [['Остаток|Balance|잔액', '$100']] }),
    node('tokyo', 'db', 'Токио|Tokyo|도쿄', 2, 0, { rows: [['Остаток|Balance|잔액', '$100']] }), node('b', 'phone', 'Клиент в Токио|Client in Tokyo|도쿄 고객', 3),
  ],
  steps: [
    [hop('a>seoul', '−$30', 'Клиент в Сеуле тратит $30.|A client in Seoul spends $30.|서울 고객이 $30을 씁니다.', { seoul: { rows: [['Остаток|Balance|잔액', '$70', 'ok']] } }),
      hop('seoul>tokyo', '$70', 'Пока связь есть, города сразу сообщают новости друг другу. Данные везде одинаковы.|While the link works, the cities tell each other the news at once. The data is the same everywhere.|연결이 있는 동안 두 도시는 소식을 바로 나눕니다. 데이터가 같습니다.', { tokyo: { rows: [['Остаток|Balance|잔액', '$70', 'ok']] } })],
    [now('Кабель между городами перерезан. Оба работают, но не слышат друг друга.|The cable between the cities is cut. Both still work but cannot hear each other.|도시 사이 케이블이 끊겼습니다. 둘 다 작동하지만 서로 듣지 못합니다.', { seoul: { mark: 'нет связи|no link|연결 끊김', tone: 'wait' }, tokyo: { mark: 'нет связи|no link|연결 끊김', tone: 'wait' } }),
      hop('a>seoul', '−$70', 'В Сеуле потратили остальное. Токио об этом не знает.|In Seoul the rest is spent. Tokyo knows nothing about it.|서울에서 나머지를 썼습니다. 도쿄는 모릅니다.', { seoul: { rows: [['Остаток|Balance|잔액', '$0', 'ok']] } }),
      hop('seoul>tokyo', '✕', 'Новость не доходит. В Токио всё ещё написано $70.|The news does not get through. Tokyo still says $70.|소식이 전달되지 않습니다. 도쿄에는 아직 $70입니다.', { tokyo: { rows: [['Остаток|Balance|잔액', '$70', 'fail']] } }, { tone: 'fail' })],
    [hop('b>tokyo', '−$70 ?', 'Клиент в Токио хочет потратить те же $70.|A client in Tokyo wants to spend the same $70.|도쿄 고객이 같은 $70을 쓰려고 합니다.'),
      hop('tokyo>b', 'подождите|please wait|기다려 주세요', 'Выбор 1, точность: банк говорит «подождите». Неудобно, зато деньги не потратят дважды.|Choice 1, consistency: the bank says “please wait.” Annoying, but money is not spent twice.|선택 1, 일관성: 은행은 "기다려 주세요"라고 합니다. 불편하지만 이중 지출은 없습니다.', { b: { mark: 'ждёт|waiting|대기', tone: 'wait' } }, { tone: 'wait' })],
    [hop('b>tokyo', 'описание товара?|product text?|상품 설명?', 'А если спросили описание товара? Пусть оно и чуть старое.|And if they ask for a product description? It may be a little old.|상품 설명이라면 조금 오래되어도 괜찮습니다.', { b: { mark: '', tone: '' } }),
      hop('tokyo>b', 'версия 7|version 7|버전 7', 'Выбор 2, доступность: отвечаем тем, что есть. При обрыве связи получить и то и другое нельзя.|Choice 2, availability: answer with what we have. During a cut you cannot have both.|선택 2, 가용성: 있는 것으로 답합니다. 연결이 끊기면 둘 다 가질 수 없습니다.', { b: { mark: 'ответ есть|answered|응답 받음', tone: 'ok' } })],
  ],
}

const telemetry: Movie = {
  meter: { 'Записей в базу|Writes to the database|DB 쓰기': '…' },
  nodes: [
    node('car', 'car', 'Машина|Car|차량', 0), node('broker', 'queue', 'Брокер MQTT|MQTT broker|MQTT 브로커', 1, 0, { pile: 0 }), node('worker', 'worker', 'Обработчик|Worker|워커', 2, 0, { pile: 0 }),
    node('db', 'db', DB, 3, 0, { rows: [] }),
  ],
  steps: [
    [hop('car>broker', '10:00 · #1', 'Машина каждую секунду сообщает, где она. У каждой точки есть время и номер.|The car reports its position every second. Every point has a time and a number.|차량은 매초 위치를 알립니다. 각 지점에는 시각과 번호가 있습니다.', { broker: { pile: 1 } }),
      hop('car>broker', '10:00 · #1', 'Связь моргнула, и машина на всякий случай отправила точку ещё раз.|The connection dropped for a moment, so the car sent the point again to be safe.|연결이 깜박여 차량이 같은 지점을 한 번 더 보냈습니다.', { broker: { pile: 2, mark: 'повтор #1|duplicate #1|중복 #1', tone: 'wait' } }, { tone: 'wait' })],
    [now('500 точек в секунду. Писать каждую отдельно дорого.|500 points per second. Writing each one alone is expensive.|초당 500개입니다. 하나씩 쓰면 비쌉니다.', { broker: { mark: '', tone: '', pile: 6 } }, { flow: { 'car>broker': 6, 'broker>worker': 6 }, meter: { 'Записей в базу|Writes to the database|DB 쓰기': '500/s' } }),
      now('Обработчик копит 50 штук за 0,1 секунды и пишет одной пачкой.|The worker collects 50 in 0.1 seconds and writes them as one batch.|워커는 0.1초 동안 50개를 모아 한 번에 씁니다.', { worker: { pile: 24, mark: '50', tone: 'ok' } }, { meter: { 'Записей в базу|Writes to the database|DB 쓰기': '10/s' } })],
    [hop('worker>db', '50', 'Пачка попадает в историю поездки. Повтор #1 база узнала по номеру и пропустила.|The batch goes into the trip history. The database recognizes duplicate #1 by its number and skips it.|묶음이 이력에 저장됩니다. 중복 #1은 번호로 알아보고 건너뜁니다.', { db: { rows: [['История|History|이력', '+49', 'ok'], ['Повтор|Repeat|중복', '#1 ✕', 'wait']], tone: 'ok' }, worker: { pile: 0, mark: '' } })],
    [hop('worker>db', '10:02', 'Точка 10:02 обновляет «Где машина сейчас».|The point of 10:02 updates “Where the car is now.”|10:02 지점이 "현재 위치"를 갱신합니다.', { db: { rows: [['Сейчас|Now|현재', '10:02', 'ok'], ['История|History|이력', '…']] } }),
      hop('worker>db', '10:01', 'Опоздавшая точка 10:01 приходит позже. В историю её берём, а «сейчас» не трогаем.|The late point of 10:01 arrives afterwards. It goes into the history, but “now” stays.|늦은 10:01 지점이 나중에 옵니다. 이력에는 넣고 "현재"는 그대로 둡니다.', { db: { rows: [['Сейчас|Now|현재', '10:02', 'ok'], ['История|History|이력', '+10:01', 'ok']] } }, { tone: 'wait' })],
  ],
}

export const MOVIES: Movie[] = [request, balancing, caching, queues, schema, indexes, locks, mvcc, partitions, replication, transfer, retries, saga, messaging, cdn, cap, telemetry]

/** An everyday picture for each lesson, shown before the animation. */
export const LIKENESS: string[] = [
  'Представь библиотеку: ты просишь книгу у стойки, охранник проверяет билет, библиотекарь идёт к полке и возвращается.|Think of a library: you ask at the desk, a guard checks your card, the librarian walks to the shelf and back.|도서관을 떠올리세요. 창구에 요청하면 경비가 카드를 확인하고 사서가 서가에 다녀옵니다.',
  'Представь кассы в супермаркете: администратор направляет людей к свободной, а сломанную кассу обходит.|Think of supermarket checkouts: a manager sends people to a free one and skips the one that is broken.|슈퍼마켓 계산대를 떠올리세요. 직원이 빈 계산대로 안내하고 고장 난 곳은 건너뜁니다.',
  'Представь записку на холодильнике: взглянуть на неё быстрее, чем искать номер в телефоне. Но записка может устареть.|Think of a note on the fridge: a glance is faster than searching your phone. But the note may go out of date.|냉장고 메모를 떠올리세요. 휴대폰을 뒤지는 것보다 빠르지만 오래될 수 있습니다.',
  'Представь кухню ресторана: официант вешает заказ на доску и идёт к следующему столу, а повар готовит по порядку.|Think of a restaurant kitchen: the waiter pins the order and moves on, and the cook works through them in turn.|식당 주방을 떠올리세요. 종업원은 주문서를 걸고 다음 테이블로 가고 요리사는 차례로 만듭니다.',
  'Представь записную книжку: вместо того чтобы везде переписывать адрес друга, пишешь «см. страницу 1».|Think of a notebook: instead of copying a friend’s address everywhere, you write “see page 1.”|수첩을 떠올리세요. 친구 주소를 매번 적는 대신 "1쪽 참고"라고 씁니다.',
  'Представь указатель в конце толстой книги: он сразу говорит, на какой странице нужное слово.|Think of the index at the back of a thick book: it tells you the page at once.|두꺼운 책 뒤의 색인을 떠올리세요. 필요한 단어의 쪽수를 바로 알려줍니다.',
  'Представь примерочную с замком: пока внутри один человек, второй ждёт снаружи.|Think of a fitting room with a lock: while one person is inside, the next one waits.|잠금장치가 있는 탈의실을 떠올리세요. 한 사람이 안에 있으면 다음 사람은 기다립니다.',
  'Представь фотографию доски: доску уже переписали, а ты спокойно читаешь по своему снимку.|Think of a photo of a whiteboard: the board has changed, but you calmly read from your picture.|칠판을 찍은 사진을 떠올리세요. 칠판은 바뀌었지만 사진을 보고 차분히 읽습니다.',
  'Представь папки по месяцам: чтобы найти февральский счёт, январскую папку не открывают.|Think of folders by month: to find a February bill nobody opens the January folder.|월별 폴더를 떠올리세요. 2월 청구서를 찾으려고 1월 폴더를 열지는 않습니다.',
  'Представь конспект, который друг переписывает за тобой: он всегда отстаёт на пару строк.|Think of a friend copying your notes: they are always a line or two behind.|친구가 내 필기를 베끼는 모습을 떠올리세요. 늘 한두 줄 늦습니다.',
  'Представь бухгалтерскую книгу: каждое движение денег пишут дважды, откуда ушло и куда пришло.|Think of an accountant’s book: every movement of money is written twice, where it left and where it arrived.|회계 장부를 떠올리세요. 돈의 이동은 나간 곳과 들어온 곳, 두 번 기록합니다.',
  'Представь кнопку лифта: нажми её пять раз, лифт всё равно приедет один.|Think of a elevator button: press it five times, and still only one elevator comes.|엘리베이터 버튼을 떠올리세요. 다섯 번 눌러도 엘리베이터는 한 번 옵니다.',
  'Представь отпуск: отель забронирован, а билетов не оказалось. Тогда бронь отеля отменяют отдельным звонком.|Think of a vacation: the hotel is booked, but there are no tickets. So you cancel the hotel with a separate call.|휴가를 떠올리세요. 호텔은 예약했는데 표가 없습니다. 그러면 따로 전화해 호텔을 취소합니다.',
  'Представь почту до востребования: друга нет дома, и письмо ждёт его на почте под своим номером.|Think of mail held at the post office: your friend is away, so the numbered letter waits there.|우체국 보관 우편을 떠올리세요. 친구가 없으면 번호가 붙은 편지가 기다립니다.',
  'Представь книжный магазин в твоём городе: популярная книга уже на полке, её не везут каждый раз с фабрики.|Think of a bookshop in your town: a popular book is on the shelf and is not shipped from the printer each time.|동네 서점을 떠올리세요. 인기 있는 책은 이미 서가에 있어 매번 공장에서 오지 않습니다.',
  'Представь две кассы одного банка без телефона между ними: либо обе ждут, либо каждая рискует ошибиться.|Think of two branches of a bank with no phone between them: either they wait, or each risks a mistake.|전화가 끊긴 은행 지점 두 곳을 떠올리세요. 기다리거나, 틀릴 위험을 감수해야 합니다.',
  'Представь открытки из поездки: они приходят не по порядку, но на каждой стоит дата.|Think of postcards from a trip: they arrive out of order, but each one is dated.|여행 엽서를 떠올리세요. 순서 없이 도착하지만 날짜가 적혀 있습니다.',
]
