const curriculum = `
#Путь запроса|Request lifecycle|요청의 흐름
Как приложение получает баланс счёта и почему каждый узел влияет на время ответа.|How an app reads an account balance and how each component affects response time.|앱에서 잔액을 조회할 때 각 구성 요소가 응답 시간에 미치는 영향을 살펴봅니다.
Mobile,Gateway,Service,PostgreSQL
0>1 GET /balance|Клиент отправляет запрос|Client sends a request|클라이언트가 요청을 전송합니다
DNS находит IP по имени. При новом соединении HTTPS клиент проверяет сертификат сервера и устанавливает защищённый канал. GET запрашивает данные без намерения их изменить.|DNS resolves a name to an IP address. On a new HTTPS connection the client verifies the server certificate and sets up a secure channel. GET asks to read data without requesting a change.|DNS는 이름에 해당하는 IP를 찾습니다. 새 HTTPS 연결에서는 서버 인증서를 확인하고 보안 채널을 설정합니다. GET은 변경 없이 데이터를 읽기 위한 요청입니다.
1>2 user=42|Шлюз проверяет доступ|Gateway checks access|게이트웨이가 접근을 확인합니다
API Gateway — единая точка входа. Шлюз проверяет токен и лимит запросов. Сервис отдельно проверяет, может ли пользователь 42 читать именно этот счёт.|An API gateway is a common entry point. It checks the token and request quota. The service separately verifies that user 42 may read this specific account.|API 게이트웨이는 공통 진입점입니다. 토큰과 요청 한도를 확인합니다. 서비스는 사용자 42에게 해당 계좌 조회 권한이 있는지 별도로 확인합니다.
2>3 SELECT|Сервис читает баланс|Service reads the balance|서비스가 잔액을 조회합니다
Сервис берёт соединение из пула, выполняет параметризованный запрос по ID и возвращает соединение. Пул ограничивает число одновременных подключений. При перегрузке время ожидания растёт.|The service borrows a pooled connection, runs a parameterized lookup by ID and releases the connection. The pool caps concurrent connections. Under load the wait grows.|서비스가 연결 풀에서 연결을 빌려 ID로 매개변수화된 쿼리를 실행한 뒤 반환합니다. 풀은 동시 연결 수를 제한합니다. 부하가 커지면 대기 시간이 늘어납니다.
3>2>1>0 200 OK|Приложение показывает результат|App displays the result|앱이 결과를 표시합니다
База вернула 12500 в центах и USD. API отдаёт JSON, приложение показывает $125.00. Если из 120 мс SQL занял 12, даже мгновенный SQL сэкономит лишь 12 мс. Измеряй весь путь.|The database returns 12500 cents and USD. The API sends JSON and the app displays $125.00. If SQL took 12 of 120 ms, even instant SQL saves only 12 ms. Measure the whole path.|DB가 12500센트와 USD를 반환합니다. API가 JSON을 보내고 앱은 $125.00를 표시합니다. 120ms 중 SQL이 12ms라면 SQL을 즉시 처리해도 12ms만 줄어듭니다. 전체 경로를 측정하세요.
Почему валидного токена недостаточно?|Why is a valid token insufficient?|유효한 토큰만으로 부족한 이유는 무엇인가요?
Токен подтверждает личность. Для каждого счёта нужна проверка прав, иначе подмена ID может открыть чужой баланс.|The token establishes identity. Check permissions on each account or changing an ID could expose another balance.|토큰으로 신원을 확인해도 계좌별 권한 검사가 필요합니다. 그렇지 않으면 ID 변경으로 다른 사람의 잔액이 노출될 수 있습니다.
#Балансировка нагрузки|Load balancing|부하 분산
Как распределить трафик и пережить потерю одного сервера.|Distribute traffic and handle a server failure.|트래픽을 분산하고 서버 한 대의 장애에 대응합니다.
Clients,Balancer,API A,API B
0>1 900 RPS|Оцени пик|Estimate peak demand|최대 부하 산정
RPS — число запросов в секунду. Если в среднем приходит 300, а пик втрое выше, проектируем под 900. При среднем времени 0,2 с в устойчивом режиме в работе около 180 запросов.|RPS is requests per second. At 300 average and a 3× peak, design for 900. With 0.2 seconds mean latency in steady state, roughly 180 requests are in flight.|RPS는 초당 요청 수입니다. 평균 300에 피크가 3배라면 900으로 설계합니다. 안정 상태에서 평균 지연이 0.2초면 약 180건이 동시에 처리됩니다.
1>2 450 RPS|Раздели поток|Split the load|트래픽 분배
Round robin чередует серверы. При одинаковой стоимости запросов каждый получает около 450 RPS. Храни состояние сессии вне процесса, чтобы запрос мог попасть на любую копию.|Round robin rotates servers. With similar requests each gets about 450 RPS. Keep session state outside the process so either copy can serve the next request.|라운드 로빈은 서버를 번갈아 선택합니다. 요청 비용이 비슷하면 각각 약 450 RPS를 받습니다. 어느 서버든 처리하도록 세션을 외부에 둡니다.
1>3 503|Обнаружь отказ B|Detect failure of B|B 장애 감지
Проверка готовности сообщает, может ли узел принимать запросы. После серии ошибок балансировщик исключает B. Один случайный тайм-аут может быть сетевой задержкой.|Readiness checks indicate whether a node can serve traffic. After repeated failures the balancer excludes B. One timeout might simply be network delay.|준비 상태 검사로 요청 처리 가능 여부를 봅니다. 실패가 반복되면 B를 제외합니다. 한 번의 시간 초과는 네트워크 지연일 수도 있습니다.
1>2 900 / 600|Проверь запас|Check headroom|여유 용량 확인
A выдерживает 600 RPS. После отказа очередь растёт на 300 в секунду. Три узла по 600 выдержат пик при потере одного. До масштабирования ограничь нагрузку и откажи части запросов быстро.|A can handle 600 RPS. After failure the queue grows by 300 per second. Three nodes at 600 can handle peak after one loss. Until scaling completes, shed excess work early.|A의 한도는 600 RPS입니다. 장애 후 대기열은 초당 300건씩 증가합니다. 600짜리 서버 3대면 한 대가 고장 나도 피크를 처리합니다. 증설 전에는 초과 요청을 조기에 거절합니다.
Почему средняя задержка скрывает проблему?|Why can mean latency hide a problem?|평균 지연 시간이 문제를 숨기는 이유는 무엇인가요?
Если 99 из 100 запросов занимают 10 мс, а один 5 с, среднее 59,9 мс. Следи за p95, p99, долей тайм-аутов и максимумом. Даже p99 может пропустить этот единственный выброс.|With 99 requests at 10 ms and one at 5 s the mean is 59.9 ms. Track p95, p99, timeout rate and maximum. Even p99 can miss that single outlier.|99건이 10ms, 한 건이 5초라면 평균은 59.9ms입니다. p95, p99, 시간 초과율과 최댓값을 봅니다. p99도 한 건의 이상치를 놓칠 수 있습니다.
#Кэш и TTL|Caching and TTL|캐시와 TTL
Почему повторное открытие карточки товара быстрее и когда цена устаревает.|Why product pages load faster on repeat visits and when prices go stale.|상품 재조회가 빨라지는 이유와 가격이 오래되는 시점을 살펴봅니다.
Client,Product API,Redis,PostgreSQL
0>1>2 GET item:7|Промах кэша|Cache miss|캐시 미스
Кэш — быстрая копия данных. В схеме Cache Aside приложение сначала спрашивает Redis. Ключа item:7 пока нет. Промах добавил сетевой вызов.|A cache is a fast copy of data. In cache-aside the app checks Redis first. Key item:7 is missing. This miss adds a network call.|캐시는 빠르게 읽을 수 있는 데이터 사본입니다. 캐시 어사이드에서는 Redis부터 확인합니다. item:7이 없어 네트워크 호출이 하나 추가됩니다.
1>3>1 $80|Чтение источника|Read the source|원본 조회
Сервис получает из основной базы цену $80. Если тысяча клиентов одновременно увидят промах, тысяча запросов придёт в БД. Объединяй одновременные чтения одного ключа.|The primary database returns $80. If a thousand clients miss together, a thousand queries hit the DB. Coalesce simultaneous reads for one key.|원본 DB에서 $80을 읽습니다. 천 명이 동시에 미스를 겪으면 DB에 천 건이 몰립니다. 같은 키의 동시 조회를 하나로 합칩니다.
1>2 SET EX 60|Ограничение срока|Set an expiry|만료 설정
TTL — срок жизни записи. Кэшируем на 60 секунд. Через 5 секунд продавец меняет цену на $85. Без удаления ключа старая цена может отображаться ещё 55 секунд.|TTL is time to live. Cache for 60 seconds. After 5 seconds the seller changes the price to $85. Without invalidation the old price may remain for 55 more seconds.|TTL은 항목의 유효 시간입니다. 60초로 설정하고 5초 후 판매자가 $85로 변경하면 삭제하지 않는 한 55초 더 이전 가격이 보일 수 있습니다.
0>1>2>1>0 HIT · $80|Попадание кэша|Cache hit|캐시 적중
Redis отвечает без SQL. При 1000 чтений/с и 95% попаданий остаётся около 50 чтений/с из БД. При оформлении заказа заново проверь цену и согласуй изменение с покупателем.|Redis answers without SQL. At 1,000 reads/s and 95% hits around 50 reads/s reach the DB. Recheck at checkout and confirm any price change with the buyer.|SQL 없이 응답합니다. 초당 1,000건에 적중률 95%면 약 50건만 DB로 갑니다. 결제 시 가격을 다시 확인하고 변경 시 구매자 동의를 받습니다.
Как избежать одновременного истечения тысяч ключей?|How can thousands of simultaneous expirations be avoided?|수천 개 키의 동시 만료를 어떻게 막을까요?
Добавь случайный разброс TTL в пределах допустимой свежести, например 50–60 с. Для одного горячего ключа всё ещё нужно объединение чтений.|Randomize TTL within the freshness budget, e.g. 50–60 s. A single hot key still needs request coalescing.|허용 범위에서 TTL을 50~60초로 분산합니다. 인기 키 하나에 대해서는 여전히 요청 병합이 필요합니다.
#Очереди и события|Queues and events|큐와 이벤트
Как отделить оформление заказа от отправки чека и сохранить событие при сбое.|Decouple checkout from receipt delivery while preserving events on failure.|주문과 영수증 전송을 분리하면서 장애 시 이벤트를 보존합니다.
Order API,PostgreSQL,Broker,Worker
0>1 COMMIT|Заказ и событие|Order and event|주문과 이벤트
Transactional Outbox — таблица исходящих событий. Запиши заказ и событие OrderCreated в одной транзакции. При откате исчезнут оба, при успехе событие доступно для отправки.|A transactional outbox holds outgoing events. Write the order and OrderCreated event in one transaction. Rollback discards both. Commit makes the event available for delivery.|트랜잭셔널 아웃박스는 발신 이벤트를 담습니다. 주문과 OrderCreated를 한 트랜잭션에 기록합니다. 롤백하면 둘 다 사라지고 커밋하면 전송할 수 있습니다.
1>2 event=81|Публикация|Publish|발행
Отдельный процесс читает outbox, отправляет запись брокеру и отмечает отправку после подтверждения. Сбой между этими действиями приводит к повтору.|A relay reads the outbox, sends the record to a broker and marks it sent after confirmation. A crash between these actions causes a repeat.|중계 프로세스가 아웃박스를 읽어 브로커에 보내고 확인 후 전송 완료를 표시합니다. 그 사이에 장애가 나면 중복될 수 있습니다.
2>3 event=81|Обработка|Consume|소비
Воркер — фоновый обработчик. Он сохраняет задание на чек с уникальным event_id, затем подтверждает обработку. Для внешней отправки передай тот же ключ провайдеру, если он поддерживает дедупликацию.|A worker runs background jobs. It persists a receipt job with a unique event_id and then acknowledges processing. Pass that key to an external provider if it supports deduplication.|워커는 백그라운드에서 처리합니다. 고유 event_id로 영수증 작업을 저장한 뒤 확인 응답을 보냅니다. 외부 서비스가 중복 제거를 지원하면 같은 키를 전달합니다.
3>2 ACK|Проверь отставание|Check consumer lag|처리 지연 확인
ACK подтверждает обработку. При входе 500 и обработке 400 событий/с за минуту накопится 6000. Подними скорость до 600/с и при том же входе очередь уйдёт за минуту.|ACK confirms processing. At 500 in and 400 out per second, 6,000 accumulate in a minute. Raise processing to 600/s at the same input and the backlog drains in a minute.|ACK는 처리 확인입니다. 초당 500건 유입, 400건 처리면 1분에 6천 건이 쌓입니다. 처리량을 600으로 올리면 같은 유입량에서 1분 안에 해소됩니다.
Что делать с постоянно ошибочным сообщением?|How do you handle a poison message?|계속 실패하는 메시지는 어떻게 처리할까요?
Ограничь повторы. После лимита перенеси событие с причиной в отдельную очередь DLQ, оповести команду и предусмотри безопасный повтор после исправления.|Bound retries. Move the event and reason to a dead-letter queue (DLQ), alert the team and support safe replay after fixing the cause.|재시도 횟수를 제한합니다. 원인과 함께 실패 큐(DLQ)로 옮기고 알림을 보낸 뒤 수정 후 안전하게 재처리합니다.
#Схема и связи|Schema and relations|스키마와 관계
Как хранить заказ, его позиции и цену на момент покупки.|Store orders, line items and the price at purchase.|주문, 주문 항목, 구매 당시 가격을 저장합니다.
Customer,Orders,Order items,Products
0>1 customer_id|Первичный ключ|Primary key|기본 키
Первичный ключ однозначно определяет строку и не допускает NULL. У одного клиента много заказов. orders.customer_id ссылается на customers.id. Внешний ключ предотвращает ссылку на отсутствующего клиента.|A primary key uniquely identifies a row and disallows NULL. One customer has many orders. The foreign key orders.customer_id references customers.id and prevents references to missing customers.|기본 키는 행을 고유하게 식별하며 NULL을 허용하지 않습니다. 고객 한 명은 여러 주문을 가집니다. 외래 키 orders.customer_id가 customers.id를 참조해 없는 고객을 가리키지 못하게 합니다.
1>2 order_id|Связь многие ко многим|Many-to-many relation|다대다 관계
Один заказ содержит много товаров, товар встречается в разных заказах. Связующая таблица хранит пару order_id и line_no как ключ, product_id и количество как атрибуты.|An order contains many products and a product appears in many orders. A junction table uses order_id and line_no as a key with product_id and quantity as attributes.|한 주문에 여러 상품이 있고 한 상품이 여러 주문에 포함됩니다. 연결 테이블은 order_id와 line_no를 키로, product_id와 수량을 속성으로 둡니다.
2>3 product_id|Нормализация|Normalization|정규화
Название и текущую цену товара храни в каталоге. JOIN соединяет строки по ключу. Изменение названия требует правки одной строки. Цена покупки имеет другой смысл и хранится в позиции заказа.|Keep the name and current price in the catalog. JOIN combines rows by key. A rename changes one row. The price paid is a distinct fact stored on the order line.|이름과 현재 가격은 카탈로그에 둡니다. JOIN은 키로 행을 결합합니다. 이름은 한 행만 수정합니다. 실제 구매가는 별개의 사실이므로 주문 항목에 저장합니다.
2>1 3 × 800|Ограничения|Constraints|제약 조건
CHECK вместе с NOT NULL исключает нулевое, отрицательное или пропущенное количество. Три позиции по 800 центов дают 2400. Для одной валюты суммируй quantity × unit_cents.|CHECK with NOT NULL excludes zero, negative or missing quantities. Three units at 800 cents total 2400. Sum quantity × unit_cents within one currency.|CHECK와 NOT NULL로 0, 음수, 누락된 수량을 막습니다. 800센트 3개는 2400센트입니다. 동일 통화에서 수량과 단가의 곱을 합산합니다.
Почему не хранить только итог заказа?|Why not store only the total?|주문 합계만 저장하면 어떤 문제가 생길까요?
Потеряются детали для частичного возврата. Если сохраняешь итог ради скорости, обновляй его вместе с позициями в одной транзакции и проверяй сверкой.|Partial refunds need line details. If you cache a total, update it with the lines in one transaction and reconcile it.|부분 환불에 항목 정보가 필요합니다. 합계를 저장한다면 항목과 같은 트랜잭션에서 갱신하고 대조하세요.
#Индексы и EXPLAIN|Indexes and EXPLAIN|인덱스와 EXPLAIN
Как быстро получить последние 20 операций по одному счёту.|Fetch the latest 20 transactions for one account efficiently.|한 계좌의 최근 거래 20건을 효율적으로 조회합니다.
Query,Planner,B-tree,Heap
0>1 LIMIT 20|Начни с запроса|Start with the query|쿼리부터 확인
Без подходящего индекса PostgreSQL может прочитать всю таблицу, отфильтровать счёт 42 и выбрать верхние 20 строк после сортировки. LIMIT сам по себе не гарантирует мало чтений.|Without a matching index PostgreSQL may scan the whole table, filter for account 42 and select the top 20 after sorting. LIMIT alone does not ensure few reads.|적합한 인덱스가 없으면 전체 테이블에서 계좌 42를 찾고 정렬해 20개를 고를 수 있습니다. LIMIT만으로 읽기 양이 줄어들지는 않습니다.
1>2 account_id=42|Выбери порядок полей|Order index columns|열 순서 선택
B-tree хранит ключи упорядоченно. Равенство по первому полю ограничивает диапазон. Далее идут время по убыванию и ID, чтобы одинаковое время не делало порядок случайным.|A B-tree keeps keys sorted. Equality on the leading column narrows the range. Descending time and ID follow to break timestamp ties deterministically.|B-tree는 키를 정렬합니다. 선두 열의 동등 조건으로 범위를 좁힙니다. 시간과 ID를 내림차순으로 두면 같은 시간에도 순서가 일정합니다.
2>3 20 rows|Найди строки|Fetch rows|행 조회
Лист индекса указывает на версии строк в основной таблице (heap). При обычном Index Scan сервер читает их и проверяет видимость. Как только найдено 20 подходящих строк, чтение можно остановить.|Index leaves point to row versions in the heap. A regular Index Scan reads them and checks visibility. It can stop after finding 20 qualifying rows.|인덱스 리프는 힙의 행 버전을 가리킵니다. 일반 Index Scan은 행을 읽고 가시성을 확인합니다. 조건에 맞는 20개를 찾으면 멈출 수 있습니다.
3>1 BUFFERS|Проверь план|Verify the plan|계획 검증
EXPLAIN показывает оценку, ANALYZE выполняет запрос. Сравни estimated rows и actual rows, узел Sort и блоки hit/read до и после. Hit означает попадание в буфер PostgreSQL. Read может обслужить кэш ОС.|EXPLAIN estimates. ANALYZE executes the query. Compare estimated and actual rows, Sort and hit/read blocks before and after. Hit means a PostgreSQL buffer hit. Read may still use the OS cache.|EXPLAIN은 추정치를 보여주며 ANALYZE는 실행합니다. 전후의 추정·실제 행 수, Sort, hit/read 블록을 비교합니다. hit는 PostgreSQL 버퍼 적중이며 read도 OS 캐시를 사용할 수 있습니다.
Почему планировщик выбирает Seq Scan при наличии индекса?|Why choose a sequential scan despite an index?|인덱스가 있어도 순차 스캔을 선택하는 이유는 무엇인가요?
Для маленькой таблицы или чтения большей части строк последовательный проход может быть дешевле множества обращений к heap. Проверь статистику и стоимость поддержки индекса при записи.|For small tables or when most rows qualify, sequential reads can cost less than many heap lookups. Check statistics and index maintenance costs on writes.|작은 테이블이거나 대부분의 행을 읽는 경우 순차 스캔이 여러 힙 접근보다 저렴할 수 있습니다. 통계와 쓰기 시 인덱스 유지 비용을 확인하세요.
#Транзакции и блокировки|Transactions and locks|트랜잭션과 잠금
Два покупателя одновременно пытаются забрать последний билет.|Two buyers try to claim the final ticket at once.|두 고객이 마지막 티켓을 동시에 구매합니다.
Buyer A,Stock,Buyer B,Orders
0>1 1 → 0|Атомарное изменение|Atomic change|원자적 변경
Внутри BEGIN покупатель A выполняет UPDATE с условием available > 0. Строка изменена и заблокирована для конкурирующих изменений до конца транзакции. Другие обычные чтения могут видеть прежнюю версию.|Inside BEGIN buyer A runs UPDATE with available > 0. The row changes and is locked against competing changes until transaction end. Ordinary readers can still see the prior version.|BEGIN 후 A가 available > 0 조건으로 UPDATE합니다. 트랜잭션 종료까지 경쟁 변경이 차단됩니다. 일반 조회는 이전 버전을 볼 수 있습니다.
2>1 WAIT|Конкурирующая запись|Competing write|경쟁 쓰기
B выполняет тот же UPDATE на уровне Read Committed. Пока A не закончил, B ждёт. Раздельные SELECT и безусловный UPDATE могли бы продать билет дважды.|B runs the same UPDATE at Read Committed and waits for A to finish. Separate SELECT and unconditional UPDATE could sell the ticket twice.|B도 Read Committed에서 같은 UPDATE를 실행하고 A를 기다립니다. SELECT 후 무조건 UPDATE하면 중복 판매될 수 있습니다.
0>3 COMMIT|Создание заказа|Create the order|주문 생성
A создаёт заказ только при наличии строки в RETURNING. COMMIT фиксирует заказ и остаток вместе. Если вставка упадёт, ROLLBACK отменит и списание остатка. Это атомарность.|A creates an order only if RETURNING yields a row. COMMIT finalizes both changes. If insertion fails, ROLLBACK also undoes the stock decrement. This is atomicity.|RETURNING에 행이 있을 때만 A가 주문을 만듭니다. COMMIT은 둘을 함께 확정합니다. 삽입 실패 시 ROLLBACK으로 재고 감소도 취소합니다. 이것이 원자성입니다.
1>2 0 rows|Повторная проверка|Recheck the condition|조건 재확인
После фиксации A сервер снова проверяет условие B на новой версии. Остаток нулевой. Изменено 0 строк, B получает ответ «распродано». При откате A покупатель B мог бы выиграть.|After A commits the server rechecks B’s condition on the updated row. Stock is zero. Zero rows change and B sees sold out. If A rolled back, B could win.|A 커밋 후 새 행에서 B의 조건을 재검사합니다. 재고가 0이라 변경 행이 없고 B는 매진 응답을 받습니다. A가 롤백했다면 B가 구매할 수 있습니다.
Как два перевода между счетами создают deadlock?|How can two transfers deadlock?|두 이체에서 교착 상태는 어떻게 발생할까요?
Один удерживает X и ждёт Y, другой наоборот. Блокируй счета в порядке ID. При ошибке 40P01 откати и повтори всю транзакцию с ограничением попыток.|One holds X waiting for Y while the other holds Y waiting for X. Lock in ID order. On 40P01 roll back and retry the full transaction with bounded attempts.|한쪽이 X를 잡고 Y를 기다리며 다른 쪽은 반대입니다. ID 순으로 잠그고 40P01 발생 시 롤백 후 전체 트랜잭션을 제한된 횟수만큼 재시도합니다.
#MVCC и VACUUM|MVCC and VACUUM|MVCC와 VACUUM
Почему два чтения одного баланса могут вернуть разные значения.|Why two reads of one balance may disagree.|같은 잔액을 두 번 읽을 때 값이 달라질 수 있는 이유를 살펴봅니다.
Reader,Version 1,Writer,Version 2
0>1 $100|Снимок данных|Snapshot|스냅샷
MVCC управляет несколькими версиями строк. В Repeatable Read первый запрос данных фиксирует снимок транзакции. Читатель видит $100.|MVCC manages multiple row versions. In Repeatable Read the first data query establishes the transaction snapshot. The reader sees $100.|MVCC는 여러 행 버전을 관리합니다. Repeatable Read의 첫 데이터 조회에서 트랜잭션 스냅샷이 정해집니다. 읽는 쪽은 $100을 봅니다.
2>3 $70|Новая версия|New version|새 버전
Писатель меняет баланс и фиксирует $70. Обновление создаёт версию строки. Старый снимок продолжает использовать предыдущую, не удерживая блокировку строки против записи.|A writer commits $70. The update creates a row version. The earlier snapshot continues using the previous version without a row lock blocking the writer.|쓰기 작업이 $70으로 변경하고 커밋합니다. 새 행 버전이 생성됩니다. 이전 스냅샷은 쓰기를 막는 행 잠금 없이 기존 버전을 사용합니다.
0>1 $100|Повторное чтение|Read again|다시 읽기
В той же транзакции Repeatable Read ответ остаётся $100. В Read Committed каждый новый оператор получает новый снимок и после чужого COMMIT увидел бы $70.|Within the same Repeatable Read transaction the answer stays $100. At Read Committed each statement gets a fresh snapshot and a later query would see $70 after commit.|같은 Repeatable Read 트랜잭션은 여전히 $100을 봅니다. Read Committed에서는 문장마다 새 스냅샷을 받아 커밋 이후 조회 시 $70을 봅니다.
0>3 $70|Очистка версий|Reclaim versions|버전 정리
Новая транзакция видит $70. Когда старая версия никому не нужна, VACUUM может освободить место для повторного использования. Долгий снимок задерживает очистку и увеличивает объём таблицы.|A new transaction sees $70. Once no snapshot needs the old version, VACUUM can reclaim space for reuse. Long snapshots delay cleanup and contribute to bloat.|새 트랜잭션은 $70을 봅니다. 이전 버전이 불필요해지면 VACUUM이 공간을 재사용할 수 있게 합니다. 오래된 스냅샷은 정리를 늦춰 테이블이 팽창합니다.
Достаточно ли Repeatable Read для любых бизнес-правил?|Does Repeatable Read protect every business rule?|Repeatable Read로 모든 업무 규칙을 보장할 수 있나요?
Нет. Два дежурных могут одновременно увидеть другого и оба уйти, обновляя разные строки. Это write skew. Защити общее правило блокировкой или Serializable с повтором при 40001.|No. Two doctors can each see the other on call and both leave by updating different rows. This is write skew. Lock a shared guard row or use Serializable with retry on 40001.|아닙니다. 당직자 두 명이 서로를 확인 후 각자 다른 행을 수정해 둘 다 퇴근할 수 있습니다. 쓰기 편향입니다. 공통 행 잠금 또는 Serializable과 40001 재시도를 사용하세요.
#Партиционирование|Partitioning|파티셔닝
Как хранить историю событий и удалять старые периоды.|Keep event history and retire old time ranges.|이벤트 이력을 저장하고 오래된 기간을 정리합니다.
Device,Events,January,February
0>1 500/s|Оцени объём|Size the data|용량 산정
500 событий/с × 86400 = 43,2 млн в сутки. При 200 байтах полезных данных это 8,64 ГБ в сутки до индексов, заголовков, WAL и копий.|500 events/s × 86,400 = 43.2 million/day. At 200 payload bytes each that is 8.64 GB/day before indexes, headers, WAL and copies.|초당 500건이면 하루 4,320만 건입니다. 건당 200바이트면 인덱스, 헤더, WAL, 복제본을 제외하고 하루 8.64GB입니다.
1>2 Jan 31|Маршрутизация записи|Route a write|쓰기 라우팅
RANGE разделяет таблицу на диапазоны. Январь включает 1 января и исключает 1 февраля. Создавай будущие секции заранее. Без подходящей секции и DEFAULT вставка завершится ошибкой.|RANGE partitions by interval. January includes Jan 1 and excludes Feb 1. Create future partitions ahead of time. Without a matching or default partition the insert fails.|RANGE는 구간으로 나눕니다. 1월은 1월 1일을 포함하고 2월 1일은 제외합니다. 미래 파티션을 미리 만드세요. 일치하는 파티션이나 기본 파티션이 없으면 삽입에 실패합니다.
1>3 Feb 12|Отсечение секций|Partition pruning|파티션 가지치기
Запрос с нижней и верхней границей времени позволяет исключить январь. Внутри февраля индекс по устройству и времени помогает найти его точки. Проверь список секций в EXPLAIN.|A time range predicate lets the planner exclude January. Inside February an index on device and time finds the points. Inspect the partitions in EXPLAIN.|시간 범위 조건으로 1월을 제외할 수 있습니다. 2월 안에서는 장치와 시간 인덱스로 찾습니다. EXPLAIN에서 파티션 목록을 확인합니다.
2>1 DETACH|Срок хранения|Retention|보존 기간
После проверки срока хранения можно отсоединить январь и архивировать его. Это избавляет от построчного удаления. Заранее оцени блокировки DDL и проверь восстановление архива.|Once retention allows, detach January and archive it. This avoids row-by-row deletion. Plan for DDL locks and test archive restoration.|보존 기간 확인 후 1월 파티션을 분리해 보관합니다. 행별 삭제를 피할 수 있습니다. DDL 잠금을 고려하고 복구를 시험합니다.
Это уже шардинг?|Is this sharding?|이것도 샤딩인가요?
Здесь все секции на одном сервере. Шардинг распределяет данные между независимыми узлами. Он усложняет межузловые JOIN, перенос ключей и транзакции.|These partitions share one server. Sharding spreads data across independent nodes, complicating cross-node joins, rebalancing and transactions.|여기서는 한 서버에 파티션이 있습니다. 샤딩은 독립 노드로 분산하므로 노드 간 조인, 재분배, 트랜잭션이 복잡해집니다.
#WAL и репликация|WAL and replication|WAL과 복제
Почему сразу после перевода на экране иногда виден старый баланс.|Why a balance may look stale immediately after a transfer.|이체 직후 이전 잔액이 보일 수 있는 이유입니다.
Client,Primary,WAL,Replica
0>1 UPDATE|Основной узел|Primary node|주 노드
Primary принимает запись. Страницы данных меняются в памяти. Реплика поддерживает отдельную копию для чтения и переключения при отказе.|The primary handles writes. Data pages change in memory. A replica maintains a separate copy for reads and failover.|주 노드는 쓰기를 받고 메모리의 데이터 페이지를 바꿉니다. 복제본은 조회와 장애 전환용 사본을 유지합니다.
1>2 FLUSH|Журнал изменений|Write-ahead log|선행 기록 로그
WAL записывает изменения раньше соответствующих страниц на диск. При обычной локальной синхронной фиксации COMMIT ждёт сохранения WAL. После сбоя журнал позволяет повторить изменения.|WAL records changes on disk before the matching data pages. A normal synchronous local commit waits for durable WAL. Recovery can replay changes after a crash.|WAL은 해당 데이터 페이지보다 먼저 디스크에 기록됩니다. 일반적인 로컬 동기 커밋은 WAL 저장을 기다립니다. 장애 복구 시 변경을 재생합니다.
0>3 $100|Задержка реплики|Replica lag|복제 지연
После локального COMMIT на основном узле $70. Асинхронная реплика ещё показывает $100. Критичное чтение после записи направь на primary либо дождись применения нужной позиции журнала.|After local commit the primary has $70. The asynchronous replica still shows $100. Route critical read-after-write to the primary or wait for the required log position to replay.|로컬 커밋 후 주 노드는 $70이지만 비동기 복제본에는 $100이 보입니다. 중요한 후속 조회는 주 노드로 보내거나 필요한 로그 위치까지 적용을 기다립니다.
2>3 REPLAY|Применение изменений|Replay changes|변경 적용
После применения WAL реплика показывает $70 для новых снимков. Синхронное ожидание remote_apply выбранной реплики уменьшает риск устаревшего чтения на ней, но увеличивает задержку записи.|After replay new snapshots see $70. Waiting for remote_apply on the selected synchronous standby reduces stale reads there at the cost of write latency.|적용 후 새 스냅샷은 $70을 봅니다. 지정한 동기 복제본의 remote_apply를 기다리면 해당 노드에서 오래된 조회가 줄지만 쓰기 지연이 늘어납니다.
Зачем резервная копия, если есть реплика?|Why back up a replicated database?|복제본이 있는데 왜 백업이 필요할까요?
Ошибочное удаление тоже реплицируется. Для PITR нужны базовая копия и непрерывная цепочка WAL. RPO ограничивает допустимую потерю данных во времени, RTO — срок восстановления. Проверь оба учениями.|An accidental deletion replicates too. Point-in-time recovery needs a base backup and continuous WAL. RPO bounds acceptable data loss in time. RTO targets recovery duration. Test both in drills.|잘못된 삭제도 복제됩니다. 시점 복구에는 기본 백업과 연속된 WAL이 필요합니다. RPO는 허용 데이터 손실 시간, RTO는 목표 복구 시간입니다. 복구 훈련으로 검증합니다.
#Денежный перевод|Money transfer|계좌 이체
Внутренний перевод $30 между двумя кошельками в одной базе.|Transfer $30 between two wallets in one database.|한 DB 안에서 두 지갑 간 $30을 이체합니다.
Wallet A,Transfer API,Ledger,Wallet B
0>1 $30|Зафиксируй правила|Define invariants|불변 조건 정의
Инвариант — правило, которое сохраняется после каждой операции. Без комиссий сумма двух остатков постоянна. A имеет $100, B имеет $20. Проверь владельца, положительную сумму и единую валюту.|An invariant holds after every operation. Without fees the two balances must have a constant sum. A has $100 and B has $20. Verify ownership, positive amount and matching currency.|불변 조건은 매 작업 후 유지되는 규칙입니다. 수수료가 없다면 두 잔액의 합은 일정합니다. A는 $100, B는 $20입니다. 소유권, 양수 금액, 통화 일치를 확인합니다.
1>2 BEGIN|Заблокируй счета|Lock accounts|계좌 잠금
В транзакции зарезервируй уникальный ID перевода. Заблокируй обе строки SELECT FOR UPDATE по возрастанию ID. Повторно проверь доступный остаток под блокировкой.|Reserve a unique transfer ID inside the transaction. Lock both rows with SELECT FOR UPDATE in ascending ID order. Recheck available funds under lock.|트랜잭션 안에서 고유 이체 ID를 확보합니다. ID 오름차순으로 두 행을 SELECT FOR UPDATE로 잠급니다. 잠금 상태에서 가용 잔액을 재확인합니다.
2>3 +3000|Две проводки|Two ledger entries|두 원장 항목
Ledger — журнал проводок. Внеси −3000 и +3000 центов с одним transfer_id. Сумма нулевая. Обнови остатки до $70 и $50 в той же транзакции. Здесь B — запись в той же БД.|A ledger records entries. Post −3000 and +3000 cents under one transfer_id. Net change is zero. Update balances to $70 and $50 in the same transaction. B represents a row in that DB.|원장에는 같은 transfer_id로 −3000과 +3000센트를 기록합니다. 합은 0입니다. 같은 트랜잭션에서 잔액을 $70과 $50으로 바꿉니다. B는 같은 DB의 행입니다.
2>1>0 COMMIT|Подтверди результат|Confirm the result|결과 확인
Только после COMMIT отвечай об успехе. Сверка сравнивает остатки с начальным балансом и суммой проводок. Возврат оформляй обратной операцией со ссылкой на оригинал, сохраняя историю.|Return success after COMMIT. Reconcile balances against opening balances plus ledger entries. Record a reversal linked to the original operation to preserve history.|커밋 후 성공을 반환합니다. 초기 잔액과 원장 합을 현재 잔액과 대조합니다. 취소는 원본을 참조하는 반대 거래로 남겨 이력을 보존합니다.
Что меняется при переводе через внешний банк?|What changes with an external bank?|외부 은행 이체라면 무엇이 달라질까요?
Локальная транзакция не охватывает банк. Зарезервируй средства, сохрани pending и задание в outbox. Сверь статус с банком по ID, затем заверши или освободи резерв при подтверждённом отказе.|Local transactions cannot cover the bank. Reserve funds and persist pending plus an outbox job. Reconcile by ID with the bank, then settle or release the hold on confirmed failure.|로컬 트랜잭션은 은행까지 포함하지 않습니다. 금액을 보류하고 pending과 아웃박스 작업을 저장합니다. 은행과 ID로 대조해 확정하거나 실패 확인 후 보류를 해제합니다.
#Повтор платежа|Payment retries|결제 재시도
Деньги списаны, ответ потерян. Как не списать сумму второй раз?|The charge succeeded but the response was lost. How do we avoid a second charge?|결제 후 응답이 사라졌습니다. 중복 청구를 어떻게 막을까요?
Client,Payment API,PostgreSQL,Provider
0>1 key=K7|Одна попытка покупки|One purchase intent|하나의 결제 의도
Идемпотентность означает, что повтор той же операции даёт тот же бизнес-эффект. Клиент сохраняет ключ K7 для покупки на $30. Новый осознанный платёж требует нового ключа.|Idempotency means repeating the same operation has the same business effect. The client stores K7 for a $30 purchase. A new intended payment needs a fresh key.|멱등성은 같은 작업을 반복해도 업무 결과가 동일함을 뜻합니다. $30 구매에 K7을 저장합니다. 새 결제에는 새 키를 씁니다.
1>2 PENDING|Защита от гонки|Guard against races|경쟁 방지
UNIQUE по клиенту и ключу разрешает только одну запись. Атомарно сохрани хеш параметров, pending и задание отправки. Конкурирующий запрос с тем же ключом и другой суммой отклони.|A unique customer and key pair allows one record. Persist a parameter hash, pending state and dispatch job atomically. Reject reuse with a different amount.|고객과 키의 조합을 고유하게 둡니다. 매개변수 해시, 대기 상태, 전송 작업을 함께 저장합니다. 같은 키에 금액이 다르면 거절합니다.
1>3 TIMEOUT|Неопределённый исход|Unknown outcome|결과 불명
Обработчик отправляет K7 провайдеру, который поддерживает идемпотентность. Тот списывает $30, но ответ теряется. Тайм-аут доказывает лишь отсутствие ответа в срок. Сохрани неопределённый статус.|A worker passes K7 to a provider supporting idempotency. It charges $30 but the response is lost. A timeout only means no timely response. Preserve an unresolved state.|워커가 멱등성을 지원하는 결제사에 K7을 보냅니다. $30이 청구됐지만 응답이 사라집니다. 시간 초과는 응답 지연만 의미합니다. 미확정 상태를 유지합니다.
0>1>3>1>2 SUCCEEDED|Сверка результата|Reconcile status|결과 대조
Повтор с K7 находит существующий платёж. Сервис запрашивает статус по ссылке операции и сохраняет подтверждённый результат. Пока результат неизвестен, верни 202 и адрес проверки статуса.|Retrying K7 finds the original payment. Query the provider by operation reference and persist the confirmed result. While unresolved return 202 and a status URL.|K7 재시도는 기존 결제를 찾습니다. 거래 참조값으로 결제사 상태를 확인하고 확정 결과를 저장합니다. 미확정이면 202와 상태 조회 URL을 반환합니다.
Почему недостаточно уникального ключа только в своей базе?|Why is a local unique key insufficient?|로컬 고유 키만으로 부족한 이유는 무엇인가요?
Сбой после внешнего списания возможен до локального сохранения. Проверь условия и срок действия ключа у провайдера. Если повтор небезопасен, сначала выполни сверку и направь неразрешённый случай на проверку.|A crash may follow the external charge before local persistence. Check provider key scope and expiry. If retry is unsafe, reconcile first and escalate unresolved cases for review.|외부 청구 후 로컬 저장 전에 장애가 날 수 있습니다. 결제사 키 범위와 만료를 확인합니다. 재시도가 위험하면 먼저 대조하고 미해결 건은 수동 검토합니다.
#Маркетплейс и Saga|Marketplace saga|마켓플레이스 사가
Как освободить резерв товара при отказе платёжного сервиса.|Release reserved inventory after a confirmed payment failure.|결제 실패가 확인되면 예약 재고를 해제합니다.
Order,Stock,Payment,Delivery
0>1 HOLD|Резерв|Reserve|예약
Saga — цепочка локальных транзакций и компенсирующих действий. Заказ O9 резервирует товар на 10 минут. Сервис остатков сам фиксирует резерв и его срок.|A saga combines local transactions with compensating actions. Order O9 holds stock for 10 minutes. Inventory owns the hold and expiry.|사가는 로컬 트랜잭션과 보상 작업을 연결합니다. 주문 O9가 재고를 10분간 예약합니다. 재고 서비스가 예약과 만료를 관리합니다.
0>2 DECLINED|Отказ оплаты|Payment declined|결제 거절
Координатор хранит текущий шаг и вызывает оплату по ID заказа. Здесь отказ подтверждён. При тайм-ауте нужен запрос статуса, иначе можно отменить оплаченный заказ.|The coordinator persists the current step and requests payment by order ID. Here the decline is definitive. A timeout would require a status check to avoid cancelling a paid order.|조정자가 현재 단계를 저장하고 주문 ID로 결제를 요청합니다. 여기서는 거절이 확정됐습니다. 시간 초과라면 결제된 주문을 취소하지 않도록 상태를 조회해야 합니다.
0>1 RELEASE|Компенсация|Compensation|보상 작업
Сними резерв по O9 только из состояния held. Повторный RELEASE не должен прибавлять товар снова. Если сервис недоступен, сохрани задание и повтори позже.|Release O9 only from held state. Repeated RELEASE must not increment stock again. If inventory is unavailable, persist the job and retry later.|held 상태의 O9만 해제합니다. 반복 해제로 재고가 또 늘어나면 안 됩니다. 재고 서비스 장애 시 작업을 저장해 재시도합니다.
1>0 CANCELLED|Завершение|Finish|종료
После снятия резерва заказ отменён. Доставка не вызывается. В успешной ветке сначала подтвердили бы оплату и резерв, затем создали задание доставки с уникальным ID.|The order is cancelled after release. Delivery stays idle. On success confirm payment and reservation first, then create a shipment with a unique ID.|예약 해제 후 주문을 취소합니다. 배송은 호출하지 않습니다. 성공 경로에서는 결제와 예약을 확정한 뒤 고유 ID로 배송을 생성합니다.
Что если оплата прошла после истечения резерва?|What if payment succeeds after expiry?|예약 만료 후 결제가 성공하면 어떻게 하나요?
Попробуй атомарно зарезервировать снова. Если товара нет, запусти возврат, покажи ожидание возврата и сверяй его до подтверждения.|Try to reserve again atomically. If unavailable, start a refund, show refund pending and reconcile until confirmed.|재예약을 원자적으로 시도합니다. 재고가 없으면 환불을 시작하고 대기 상태를 표시하며 확정까지 대조합니다.
#Мессенджер|Messaging|메신저
Как доставить сообщения после отключения телефона.|Deliver messages after a phone disconnects.|휴대폰 연결이 끊긴 뒤 메시지를 전달합니다.
Alice,Chat API,Log,Bob
0>1 WS · m8|Постоянное соединение|Persistent connection|지속 연결
WebSocket позволяет обеим сторонам отправлять данные по открытому соединению. Алиса отправляет сообщение с клиентским ID m8 для безопасного повтора.|WebSocket allows both sides to send data on an open connection. Alice sends client ID m8 to support safe retries.|WebSocket은 열린 연결로 양방향 전송합니다. 앨리스가 재시도용 클라이언트 ID m8을 보냅니다.
1>2 seq=42|Порядок в чате|Conversation order|대화 순서
После проверки членства один владелец раздела назначает следующий номер в чате и сохраняет запись. Уникальность по чату, отправителю и m8 устраняет дубли.|After membership checks a single partition owner assigns a per-chat sequence and persists the message. Uniqueness by chat, sender and m8 removes duplicates.|참여자 확인 후 파티션 담당자가 대화별 순번을 부여하고 저장합니다. 대화, 발신자, m8의 조합으로 중복을 제거합니다.
1>0 SAVED|Подтверждение записи|Storage acknowledgement|저장 확인
Сервер подтверждает сохранение. Боб офлайн. Различай состояния «сохранено», «доставлено на устройство» и «прочитано». Последние два требуют отдельных сигналов.|The server confirms persistence. Bob is offline. Stored, delivered to a device and read are distinct states. The latter two require separate signals.|서버가 저장을 확인합니다. 밥은 오프라인입니다. 저장, 기기 전달, 읽음은 다릅니다. 후자 둘은 별도 신호가 필요합니다.
3>1>2>1>3 seq > 41|Восстановление|Catch up|누락 복구
Боб подключается с последним непрерывным номером 41. Сервер возвращает сообщения начиная с 42. Устройство удаляет повторы по ID при пересечении истории с потоком.|Bob reconnects with last contiguous sequence 41. Return messages from 42 onward. Deduplicate by ID when history overlaps the live stream.|밥이 마지막 연속 번호 41로 재접속합니다. 42부터 반환합니다. 이력과 실시간 스트림이 겹치면 ID로 중복을 제거합니다.
Почему не сортировать по часам телефона?|Why avoid phone timestamps for ordering?|휴대폰 시각으로 정렬하면 왜 위험할까요?
Часы расходятся, сеть задерживает отправку. Серверная последовательность задаёт единый порядок внутри чата. Глобальный порядок всех чатов здесь не нужен.|Clocks drift and networks delay sends. Server sequences define order within a chat. Global ordering across all chats is unnecessary.|시계 오차와 전송 지연이 있습니다. 서버 순번은 대화 안의 순서를 정합니다. 모든 대화의 전역 순서는 필요 없습니다.
#Видео и CDN|Video and CDN|동영상과 CDN
Как доставить одно видео миллиону зрителей.|Serve one video to a million viewers.|시청자 백만 명에게 같은 영상을 전송합니다.
Player,CDN edge,Origin,Storage
0>1 segment 7|Сегменты|Segments|세그먼트
После кодирования видео делят на небольшие части разного качества. Плеер читает список вариантов и выбирает следующий сегмент по скорости сети и запасу буфера.|Encoded video is split into short segments at different qualities. A player reads a manifest and selects the next segment using throughput and buffer level.|인코딩된 영상을 화질별 짧은 구간으로 나눕니다. 플레이어는 목록을 읽고 속도와 버퍼에 따라 다음 구간을 선택합니다.
1>2>3 MISS|Ближайший узел|Edge node|에지 노드
CDN — сеть распределённых узлов доставки. Если сегмента рядом нет, узел запрашивает его у исходного сервера, который читает объект из хранилища.|A CDN is a distributed content delivery network. On a miss the edge asks the origin, which reads the object from storage.|CDN은 분산 콘텐츠 전송망입니다. 에지에 구간이 없으면 원본 서버가 저장소에서 읽어 제공합니다.
3>2>1>0 2 MB|Кэширование|Cache a segment|구간 캐싱
При 4 Мбит/с четыре секунды видео занимают примерно 2 МБ. Сегмент с версией в URL можно кэшировать надолго. Для закрытого контента проверяй доступ и при попадании.|At 4 Mb/s a four-second segment is about 2 MB. Versioned segment URLs allow long caching. Check access even on hits for private content.|4Mbps에서 4초는 약 2MB입니다. 버전이 있는 URL로 오래 캐시할 수 있습니다. 비공개 콘텐츠는 적중 시에도 권한을 확인합니다.
0>1>0 HIT|Повторная доставка|Serve from edge|에지에서 전달
Миллион одновременных зрителей по 4 Мбит/с требуют 4 Тбит/с суммарно. При 98% попаданий по байтам к источнику дойдёт около 80 Гбит/с без учёта накладных расходов.|One million viewers at 4 Mb/s need 4 Tb/s total. A 98% byte hit ratio leaves about 80 Gb/s at origin before overhead.|동시 시청자 백만 명이 4Mbps씩 사용하면 총 4Tbps입니다. 바이트 적중률 98%면 오버헤드 제외 원본은 약 80Gbps입니다.
Как заменить видео без смешивания старых и новых частей?|How can video be replaced without mixing segments?|새 영상과 이전 구간이 섞이지 않게 하려면 어떻게 하나요?
Опубликуй новые сегменты под новой версией, затем переключи список. Оставь прежние части до завершения активных просмотров.|Publish new versioned segments, then switch the manifest. Keep prior segments until ongoing sessions finish.|새 버전 구간을 먼저 배포하고 목록을 전환합니다. 기존 시청이 끝날 때까지 이전 구간을 유지합니다.
#CAP и разделение сети|CAP and partitions|CAP와 네트워크 분할
Что делать, когда два региона перестают обмениваться данными.|Decide what happens when two regions lose contact.|두 리전 간 통신이 끊겼을 때의 선택입니다.
Client A,Seoul,Tokyo,Client B
0>1 v=8|Согласованность|Consistency|일관성
В CAP согласованность означает линеаризуемость. Если запись версии 8 завершилась до начала чтения, оно должно увидеть 8 или более позднюю запись.|CAP consistency means linearizability. If write 8 completes before a read starts, that read must observe 8 or a later write.|CAP의 일관성은 선형화 가능성입니다. 읽기 시작 전에 쓰기 8이 완료됐다면 8 또는 이후 값을 읽어야 합니다.
1>2 TIMEOUT|Сетевое разделение|Network partition|네트워크 분할
Сообщения между регионами не проходят. В Токио осталась версия 7. Узел не может определить, была ли успешная запись в Сеуле.|Messages cannot cross regions. Tokyo still has version 7. It cannot tell whether Seoul accepted a write.|리전 간 메시지가 전달되지 않습니다. 도쿄에는 버전 7만 남고 서울의 쓰기 성공 여부를 알 수 없습니다.
3>2 STOP|Строгое чтение|Strict read|엄격한 읽기
Для операции списания устаревший остаток опасен. Без связи с авторитетным узлом или нужным кворумом Токио блокирует операцию. Так теряется доступность для части клиентов.|Stale balances are risky for debits. Without the leader or required quorum, Tokyo blocks the operation. Availability is lost for some clients.|출금에 오래된 잔액은 위험합니다. 리더나 필요한 정족수에 접근할 수 없으면 도쿄는 작업을 차단합니다. 일부 고객의 가용성을 포기합니다.
2>3 v=7|Доступное чтение|Available read|가용성 우선 읽기
Для описания товара можно вернуть локальную версию 7 и синхронизировать позже. При разделении нельзя гарантировать и линеаризуемость, и успешный ответ каждого исправного узла на каждый запрос.|For product descriptions return local version 7 and sync later. During partition you cannot guarantee both linearizability and successful responses to every request at all non-failing nodes.|상품 설명이라면 로컬 버전 7을 주고 나중에 동기화합니다. 분할 중에는 선형화 가능성과 모든 정상 노드의 모든 요청에 대한 성공 응답을 동시에 보장할 수 없습니다.
Как устроен кворум из трёх узлов?|How does a three-node quorum work?|세 노드의 정족수는 어떻게 구성되나요?
Большинство — два. Любые две такие группы пересекаются. Узел в одиночестве не фиксирует запись в протоколе большинства. Само пересечение без протокола порядка ещё не гарантирует линеаризуемость.|A majority is two. Any two majorities intersect. An isolated node cannot commit alone in a majority protocol. Intersection without an ordering protocol does not ensure linearizability.|과반수는 2입니다. 두 과반 집합은 겹칩니다. 고립된 한 노드는 과반 프로토콜에서 커밋할 수 없습니다. 교집합만으로 선형화 가능성을 보장하지 못합니다.
#Телеметрия и MQTT|Telemetry and MQTT|텔레메트리와 MQTT
Как восстановить маршрут и не откатить текущую позицию запоздалым событием.|Reconstruct a trip without letting late events roll back the current location.|늦은 이벤트로 현재 위치가 되돌아가지 않게 경로를 복원합니다.
Vehicle,Broker,Worker,PostgreSQL
0>1 QoS 1|Публикация|Publish|발행
MQTT направляет сообщения по темам. Устройство отправляет координаты, время события и номер в рамках сессии. QoS 1 допускает повторную доставку.|MQTT routes messages by topic. A device sends coordinates, event time and a session sequence. QoS 1 allows duplicates.|MQTT는 토픽별로 전송합니다. 장치가 좌표, 이벤트 시각, 세션 순번을 보냅니다. QoS 1에서는 중복 전달이 가능합니다.
1>2 50 events|Пакетная обработка|Batching|배치 처리
При 500 событиях/с за 100 мс в среднем набирается 50. Сбрасывай пакет по таймеру или лимиту размера. Большой пакет экономит фиксации, но добавляет ожидание.|At 500 events/s an average of 50 arrive in 100 ms. Flush on timer or size limit. Larger batches save commits but add waiting.|초당 500건이면 100ms에 평균 50건입니다. 시간이나 크기 제한에 도달하면 저장합니다. 큰 배치는 커밋을 줄이지만 대기가 늘어납니다.
2>3 INSERT|История|History|이력
Храни уникальную комбинацию устройства, сессии и номера в таблице дедупликации. В той же транзакции добавь новые точки в историю. Подтверждение брокера само по себе не доказывает запись в БД.|Keep device, session and sequence unique in a deduplication table. Append new points to history in the same transaction. Broker acknowledgement alone does not prove database persistence.|중복 제거 테이블에 장치, 세션, 순번의 조합을 고유하게 저장합니다. 같은 트랜잭션에 새 이력을 추가합니다. 브로커 확인만으로 DB 저장이 보장되지는 않습니다.
2>3 UPSERT|Текущая позиция|Current position|현재 위치
UPSERT вставляет строку или обновляет её при конфликте. Если событие 10:01 пришло после 10:02, сохрани его в истории, но обновляй текущую позицию только при более новом времени.|UPSERT inserts or updates on conflict. If 10:01 arrives after 10:02, keep it in history but only update the latest position for a newer event time.|UPSERT는 삽입하거나 충돌 시 갱신합니다. 10:02 뒤에 10:01이 들어오면 이력에는 저장하되 현재 위치는 더 최신일 때만 바꿉니다.
Что делать, если часы устройства ошибаются?|What if the device clock is wrong?|장치 시계가 잘못됐다면 어떻게 할까요?
Храни время получения отдельно. Контролируй расхождение часов, сравнивай порядковые номера внутри сессии и изолируй события с невозможным временем до проверки.|Keep ingestion time separately. Monitor clock skew, compare sequence numbers within a session and quarantine implausible timestamps for review.|수신 시간을 별도로 기록합니다. 시계 오차를 감시하고 세션 내 순번을 비교하며 비정상 시각은 검토 전까지 분리합니다.
`.trim().split("#").slice(1).map(section=>section.trim().split("\n").map(line=>line.split("|")))
