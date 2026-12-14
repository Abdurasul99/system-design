const sources=["https://www.postgresql.org/docs/17/transaction-iso.html","https://www.postgresql.org/docs/17/explicit-locking.html","https://www.postgresql.org/docs/17/indexes-multicolumn.html","https://www.postgresql.org/docs/17/using-explain.html","https://docs.stripe.com/api/idempotent_requests","https://www.postgresql.org/docs/17/ddl-partitioning.html","https://www.postgresql.org/docs/17/warm-standby.html","https://www.postgresql.org/docs/17/routine-vacuuming.html","https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/","https://docs.aws.amazon.com/prescriptive-guidance/latest/cloud-design-patterns/transactional-outbox.html"]
const references=[[],[8],[],[9],[],[2,3],[1,0],[0,7],[5],[6],[1],[4,8],[9],[],[],[],[5]]
const terms=`
Latency · Throughput|Задержка — время одного запроса. Пропускная способность — сколько запросов завершается в секунду. Разбей трассировку по этапам. Если пул занят, SQL может быть быстрым, а ответ медленным.|Latency is time per request. Throughput measures completions per second. Trace individual stages. Pool waits can make responses slow even when SQL is fast.|지연 시간은 요청 한 건의 시간이고 처리량은 초당 완료 건수입니다. 단계별로 추적하세요. 풀 대기 때문에 SQL이 빨라도 응답이 늦을 수 있습니다.
Scaling · SLO|Вертикальное масштабирование усиливает узел, горизонтальное добавляет узлы. SLO — измеримая цель, например 99% чтений быстрее 200 мс за 30 дней. Сравнивай её с реальной долей таких чтений, включая ошибки в знаменатель.|Vertical scaling enlarges one node. Horizontal scaling adds nodes. An SLO is a measurable target such as 99% of reads succeeding within 200 ms over 30 days. Count failures in the denominator.|수직 확장은 한 노드 성능을 높이고 수평 확장은 노드를 추가합니다. SLO는 30일간 조회의 99%가 200ms 내 성공하는 등의 목표입니다. 분모에 실패 요청도 포함합니다.
Cache invalidation|Инвалидация удаляет устаревшую копию. После COMMIT удали ключ. Гонка остаётся, если параллельное чтение запишет старую версию позднее. Ограничь TTL и сравнивай версии при заполнении.|Invalidation removes stale copies. Delete the key after commit. A concurrent reader could still repopulate an older value later. Bound TTL and compare versions when filling.|무효화는 낡은 사본을 제거합니다. 커밋 후 키를 삭제해도 동시 조회가 이전 값을 다시 쓸 수 있습니다. TTL을 제한하고 저장 시 버전을 비교합니다.
Backpressure · Retry|Обратное давление замедляет источник при перегрузке. Ограничь размер очереди и число параллельных задач. Для временных ошибок увеличивай интервал повторов и добавляй случайный разброс, чтобы клиенты не повторяли синхронно.|Backpressure slows producers under load. Bound queue size and concurrency. For transient errors increase retry intervals and add random jitter so clients do not retry together.|배압은 과부하 시 생산 속도를 낮춥니다. 큐 크기와 동시 작업 수를 제한합니다. 일시적 오류는 재시도 간격을 늘리고 무작위 지연을 더해 동시 재시도를 피합니다.
JOIN · Cardinality|Кардинальность связи описывает, сколько строк соответствует одной записи. INNER JOIN исключает заказы без позиций. LEFT JOIN сохраняет их. После соединения считай уникальные заказы, чтобы не завысить их число.|Relationship cardinality describes how many rows match one record. INNER JOIN excludes orders with no lines. LEFT JOIN retains them. Count distinct orders after joining to avoid overcounting.|관계의 카디널리티는 한 레코드와 연결되는 행 수입니다. INNER JOIN은 항목 없는 주문을 제외하고 LEFT JOIN은 유지합니다. 조인 후 고유 주문을 세어 중복 집계를 막습니다.
Keyset pagination|Для следующей страницы передавай последнюю пару времени и ID. Условие (created_at, id) < (last_time, last_id) продолжит убывающий порядок без пропуска большого OFFSET. Оба поля должны быть NOT NULL и порядок стабилен.|Pass the last timestamp and ID to fetch the next page. A tuple comparison below the last pair continues descending order without a large OFFSET. Require non-null keys and stable ordering.|마지막 시각과 ID를 다음 페이지에 전달합니다. 해당 쌍보다 작은 값을 찾으면 큰 OFFSET 없이 내림차순으로 이어집니다. 두 열은 NULL이 아니어야 하며 정렬이 안정적이어야 합니다.
ACID|Атомарность — всё или ничего. Согласованность — соблюдение заданных ограничений. Изоляция определяет влияние конкурентных операций. Долговечность сохраняет подтверждённые изменения при предусмотренных сбоях. Правило «баланс неотрицателен» нужно задать явно.|Atomicity means all or nothing. Consistency preserves declared invariants. Isolation governs concurrent interactions. Durability preserves committed changes under assumed failures. Define nonnegative balances explicitly.|원자성은 전부 또는 전무입니다. 일관성은 정의된 규칙을 지킵니다. 격리성은 동시 작업 간 영향을 제어합니다. 지속성은 가정한 장애에서 커밋 결과를 보존합니다. 음수 잔액 금지는 명시해야 합니다.
Isolation levels|Read Committed подходит для независимых чтений. Repeatable Read даёт единый снимок для отчёта. Serializable требует результата, эквивалентного последовательному выполнению, и может отменить конфликтующую транзакцию.|Read Committed suits independent reads. Repeatable Read gives a report a stable snapshot. Serializable requires an outcome equivalent to serial execution and may abort a conflicting transaction.|Read Committed는 독립 조회에 적합합니다. Repeatable Read는 보고서에 고정 스냅샷을 줍니다. Serializable은 순차 실행과 같은 결과를 요구하며 충돌 트랜잭션을 중단할 수 있습니다.
Partition key|Ключ секционирования выбирай под фильтр и удаление данных. В PostgreSQL 17 первичный или уникальный ключ родительской таблицы с RANGE по времени должен включать поле времени. Для глобальной уникальности ID продумай отдельный реестр.|Choose the partition key for filtering and retention. In PostgreSQL 17 a parent primary or unique key for time-range partitions must include the time column. Consider a separate registry for globally unique IDs.|필터와 보존 정책에 맞춰 분할 키를 선택합니다. PostgreSQL 17에서 시간 범위 파티션 부모의 기본 키나 고유 키는 시간 열을 포함해야 합니다. 전역 ID는 별도 레지스트리를 고려합니다.
Failover|Переключение делает реплику новым primary. До разрешения записи изолируй прежний primary, иначе два узла могут принимать расходящиеся записи. Проверь отставание и перенаправь соединения приложения.|Failover promotes a replica. Fence the former primary before allowing writes or two nodes might accept divergent updates. Check lag and redirect application connections.|장애 전환은 복제본을 주 노드로 승격합니다. 두 노드가 다른 쓰기를 받지 않도록 이전 주 노드를 격리합니다. 지연을 확인하고 연결을 전환합니다.
Ledger · Reconciliation|Сверка ищет пропуски и расхождения по ID, сумме, валюте и статусу. Сумма проводок по каждой валюте должна быть нулевой. Это необходимая проверка, но даже сбалансированная пара может ссылаться на неверного получателя.|Reconciliation compares IDs, amounts, currencies and states. Entries should sum to zero per currency. This is necessary but even balanced entries can name the wrong recipient.|대사는 ID, 금액, 통화, 상태를 비교합니다. 통화별 원장 합은 0이어야 합니다. 합이 맞아도 수취인이 잘못될 수 있습니다.
Timeout · Webhook|Webhook — входящее уведомление провайдера. Проверь подпись, сохрани уникальный ID события и переход состояния вместе. Позднее событие pending не должно перезаписать succeeded. При противоречии запроси статус у источника.|A webhook is a provider notification. Verify its signature and persist event ID and state transition together. A late pending event must not overwrite succeeded. On conflict query the authoritative state.|웹훅은 결제사의 알림입니다. 서명을 확인하고 고유 이벤트 ID와 상태 전환을 함께 저장합니다. 늦은 pending이 succeeded를 덮어쓰지 않게 하고 충돌 시 원본을 조회합니다.
Orchestration · Choreography|При оркестрации координатор решает, что делать дальше. При хореографии сервисы реагируют на события друг друга. Для сложного возврата с таймерами единый журнал координатора облегчает поиск незавершённых шагов.|In orchestration a coordinator decides the next action. In choreography services react to events. For complex timed refunds a coordinator log helps locate unfinished work.|오케스트레이션은 조정자가 다음 작업을 결정합니다. 코레오그래피는 서비스가 이벤트에 반응합니다. 시간 제한이 있는 복잡한 환불에서는 조정자 로그가 미완료 작업 추적에 유리합니다.
Fan-out|Fan-out распределяет сообщение получателям. Для малого чата можно записать ссылку каждому при отправке. Для канала с миллионом читателей дешевле хранить общий журнал и читать с позиции подписчика.|Fan-out distributes a message to recipients. Small chats can write a pointer per member on send. Large channels can keep a shared log and read from each subscriber’s cursor.|팬아웃은 메시지를 수신자에게 분배합니다. 작은 대화는 전송 시 각자에게 포인터를 기록합니다. 대형 채널은 공통 로그와 구독자별 커서를 활용합니다.
Bandwidth|Пропускная способность канала измеряется в битах в секунду. Чтобы перевести в байты, дели на восемь. Буфер сглаживает краткие просадки скорости, но увеличивает время старта.|Bandwidth is measured in bits per second. Divide by eight for bytes per second. Buffering absorbs short slowdowns but increases startup time.|대역폭은 초당 비트로 측정합니다. 8로 나누면 초당 바이트입니다. 버퍼는 일시적 저하를 흡수하지만 시작 시간을 늘립니다.
Eventual consistency|Если новые записи прекращаются и связь восстановлена, реплики со временем сходятся. Разрешение конфликтов зависит от данных. Последняя запись по времени может потерять изменение корзины. Для корзины используй идентификаторы операций и правила слияния.|If updates stop and communication recovers, replicas eventually converge. Conflict rules depend on data. Last-write-wins may lose a cart edit. Use operation IDs and merge rules for carts.|변경이 멈추고 통신이 복구되면 복제본은 결국 수렴합니다. 최종 쓰기 우선 방식은 장바구니 수정을 잃을 수 있어 작업 ID와 병합 규칙을 사용합니다.
Event time · Processing time|Время события задаёт место на маршруте. Время обработки показывает, когда система его увидела. Их разность включает задержку и ошибку часов. Измеряй также возраст самой старой записи очереди.|Event time places a point on the route. Processing time marks when it was handled. Their difference includes delay and clock error. Also measure the oldest queued record’s age.|이벤트 시각은 경로상의 위치를 정하고 처리 시각은 시스템이 처리한 때입니다. 차이에는 지연과 시계 오류가 포함됩니다. 큐에서 가장 오래된 항목의 나이도 측정합니다.
`.trim().split('\n').map(line=>line.split('|'))
const examples={
0:`GET /accounts/42/balance HTTP/1.1
Accept: application/json

HTTP/1.1 200 OK
Cache-Control: no-store
Content-Type: application/json

{"amount_minor":12500,"currency":"USD"}`,
2:`SET item:7 8000 EX 60
GET item:7
DEL item:7`,
3:`BEGIN;
INSERT INTO orders (id, status) VALUES (81, 'created');
INSERT INTO outbox (event_id, event_type, order_id)
VALUES (910, 'OrderCreated', 81);
COMMIT;`,
4:`CREATE TABLE order_items (
    order_id bigint REFERENCES orders(id),
    line_no integer,
    product_id bigint NOT NULL REFERENCES products(id),
    quantity integer NOT NULL CHECK (quantity > 0),
    unit_cents bigint NOT NULL CHECK (unit_cents >= 0),
    PRIMARY KEY (order_id, line_no)
);

SELECT order_id, SUM(quantity * unit_cents) AS total_cents
FROM order_items
GROUP BY order_id;`,
5:`CREATE INDEX payments_by_account_time
ON payments (account_id, created_at DESC, id DESC);

EXPLAIN (ANALYZE, BUFFERS)
SELECT id, created_at, amount_cents
FROM payments
WHERE account_id = 42
ORDER BY created_at DESC, id DESC
LIMIT 20;`,
6:`BEGIN;
WITH reserved AS (
    UPDATE stock
    SET available = available - 1
    WHERE ticket_id = 42 AND available > 0
    RETURNING ticket_id
)
INSERT INTO orders (ticket_id, buyer_id)
SELECT ticket_id, 701 FROM reserved
RETURNING ticket_id;
COMMIT;`,
7:`BEGIN ISOLATION LEVEL REPEATABLE READ;
SELECT balance_cents FROM accounts WHERE id = 42;
SELECT balance_cents FROM accounts WHERE id = 42;
COMMIT;`,
8:`CREATE TABLE events (
    device_id bigint NOT NULL,
    recorded_at timestamptz NOT NULL,
    payload jsonb NOT NULL
) PARTITION BY RANGE (recorded_at);

CREATE TABLE events_january PARTITION OF events
FOR VALUES FROM ('2026-01-01 00:00:00+00')
TO ('2026-02-01 00:00:00+00');

CREATE INDEX events_lookup ON events(device_id, recorded_at);`,
9:`SELECT application_name, state, sync_state,
       pg_wal_lsn_diff(pg_current_wal_lsn(), replay_lsn)
       AS replay_gap_bytes
FROM pg_stat_replication;`,
10:`SELECT transfer_id, currency, SUM(amount_minor) AS difference
FROM ledger_entries
GROUP BY transfer_id, currency
HAVING SUM(amount_minor) <> 0;`,
11:`CREATE TABLE payment_requests (
    customer_id bigint NOT NULL,
    request_key text NOT NULL,
    payload_hash text NOT NULL,
    status text NOT NULL,
    PRIMARY KEY (customer_id, request_key)
);`,
12:`UPDATE reservations
SET status = 'released'
WHERE order_id = 9 AND status = 'held'
RETURNING product_id, quantity;`,
13:`SELECT sequence_number, body
FROM messages
WHERE chat_id = 7 AND sequence_number > 41
ORDER BY sequence_number
LIMIT 100;`,
16:`INSERT INTO latest_position (device_id, recorded_at, latitude)
VALUES (42, '2026-01-01 10:01:00+00', 37.28)
ON CONFLICT (device_id) DO UPDATE
SET recorded_at = EXCLUDED.recorded_at,
    latitude = EXCLUDED.latitude
WHERE EXCLUDED.recorded_at > latest_position.recorded_at;`
}
const tests=`
120 мс всего, SQL ускорили с 12 до 3 мс. Новый итог?|120 ms total, SQL drops from 12 to 3 ms. New total?|총 120ms에서 SQL이 12에서 3ms로 줄면 총 시간은?
108 ms;111 ms;30 ms;1
Сэкономлено 9 мс при прочих равных.|All else equal, 9 ms are saved.|다른 조건이 같다면 9ms가 절약됩니다.
Пик 900 RPS, предел узла 600. Сколько узлов нужно с запасом на один отказ?|Peak 900 RPS, 600 per node. How many to survive one failure?|피크 900 RPS, 노드당 600일 때 한 대 장애에 필요한 총 대수는?
1;2;3;2
После отказа нужны ещё два работающих узла.|Two working nodes must remain.|장애 후에도 두 대가 남아야 합니다.
Из 2000 чтений 90% попали в кэш. Сколько дошло до базы?|Of 2,000 reads 90% hit cache. How many reach the DB?|2천 건 중 적중률이 90%면 DB 조회는 몇 건인가요?
200;1800;20;0
Доля промахов равна 10%.|The miss ratio is 10%.|미스 비율은 10%입니다.
В очереди 6000 событий, вход 500/с, выход 700/с. Когда очередь опустеет?|6,000 queued, 500/s in and 700/s out. Time to drain?|6천 건 대기, 초당 500건 유입, 700건 처리 시 해소 시간은?
12 s;30 s;60 s;1
Чистая скорость уменьшения равна 200/с.|Net drain rate is 200/s.|초당 순감소는 200건입니다.
Где хранить цену на дату покупки?|Where should the price paid be stored?|결제 당시 가격은 어디에 보관하나요?
products.current_price;customers.id;order_items.unit_cents;2
Каталог меняется, а сумма покупки должна сохраняться.|Catalog prices change while paid prices must remain.|카탈로그 가격이 변해도 구매가는 유지되어야 합니다.
Какая команда действительно выполняет запрос?|Which command actually executes the query?|어떤 명령이 실제로 쿼리를 실행하나요?
EXPLAIN ANALYZE;EXPLAIN;CREATE VIEW;0
Параметр ANALYZE запускает оператор, включая его побочные эффекты.|ANALYZE runs the statement including side effects.|ANALYZE는 부수 효과를 포함해 문장을 실행합니다.
После продажи последнего билета сколько строк обновит второй покупатель в описанной схеме?|After the last ticket sells, how many rows does the second update affect here?|마지막 티켓 판매 후 두 번째 구매자의 변경 행 수는?
1;0;2;1
Повторная проверка available > 0 не проходит.|The available > 0 recheck fails.|available > 0 재검사에서 조건을 만족하지 않습니다.
Какой уровень PostgreSQL даёт новый снимок каждому обычному SELECT?|Which PostgreSQL level takes a fresh snapshot per ordinary SELECT?|일반 SELECT마다 새 스냅샷을 얻는 수준은?
Repeatable Read;Serializable;Read Committed;2
Транзакции с фиксированным снимком сохраняют его между чтениями.|Fixed-snapshot transactions keep it across reads.|고정 스냅샷은 조회 사이에도 유지됩니다.
500 событий/с по 200 байт. Сколько ГБ в сутки без накладных расходов?|500 events/s at 200 bytes. Daily GB before overhead?|초당 500건, 건당 200바이트일 때 하루 GB는?
8.64;86.4;0.1;0
Умножь на 86 400 секунд и раздели на миллиард.|Multiply by 86,400 seconds and divide by a billion.|86,400초를 곱하고 10억으로 나눕니다.
Что нужно для восстановления на момент до удаления?|What enables recovery to just before deletion?|삭제 직전 시점 복구에 필요한 것은?
Redis;Backup + WAL;Index;1
Нужны исходная копия до удаления и журнал до целевой точки.|Use an earlier base backup and logs through the target time.|삭제 전 백업과 목표 시점까지의 로그가 필요합니다.
После перевода $30 от A ($100) к B ($20) какова сумма остатков без комиссии?|A ($100) sends B ($20) $30. Combined balance without fees?|A($100)가 B($20)에게 $30 이체 후 수수료가 없다면 잔액 합계는?
$90;$150;$120;2
Изменения на двух счетах взаимно компенсируются.|The two balance changes cancel out.|두 잔액 변화가 상쇄됩니다.
Какой ключ использовать при безопасном повторе исходного K7 в пределах срока действия?|Which key for a safe retry of K7 before expiry?|유효 기간 내 K7의 안전한 재시도 키는?
K7;K8;K9;0
Ключ обозначает логическую операцию и требует тех же параметров.|The key identifies one logical operation with unchanged parameters.|키는 매개변수가 같은 하나의 논리적 작업을 나타냅니다.
Какой шаг нужен при подтверждённом отказе оплаты после резерва?|Which step follows confirmed decline after reservation?|예약 후 결제 거절이 확정되면 다음 단계는?
SHIP;RELEASE;CAPTURE;1
Освободи резерв ровно один раз.|Release the hold only once.|예약을 한 번만 해제합니다.
Получены 41 и 43, но нет 42. Какой последний непрерывный номер, если всё до 41 получено?|41 and 43 arrived, 42 is missing. Last contiguous number if all through 41 arrived?|41까지 모두 받고 43을 받았지만 42가 없다면 마지막 연속 번호는?
43;42;41;2
При продолжении с 43 потеряется пропуск.|Resuming after 43 would skip the gap.|43 다음부터 받으면 누락분을 놓칩니다.
Сколько мегабайт займут 8 секунд при 4 Мбит/с?|How many MB for 8 seconds at 4 Mb/s?|4Mbps에서 8초는 몇 MB인가요?
4 MB;32 MB;8 MB;0
В одном байте восемь бит.|There are eight bits per byte.|1바이트는 8비트입니다.
Какое минимальное большинство для пяти узлов?|Smallest majority among five nodes?|노드 5개의 최소 과반수는?
2;3;4;1
Большинство строго больше половины.|A majority exceeds half.|과반수는 절반을 초과합니다.
Событие 10:01 пришло после 10:02. Какое время останется текущим при исправных часах?|10:01 arrives after 10:02. Which time stays current with valid clocks?|10:02 뒤에 10:01이 오면 정상 시계에서 최신 시각은?
10:01;10:00;10:02;2
Сравниваем время события, а не его доставки.|Compare event timestamps independently of arrival order.|도착 순서와 관계없이 이벤트 시각을 비교합니다.
`.trim().match(/[^\n]+\n[^\n]+\n[^\n]+/g).map(block=>{let [question,choices,answer]=block.split('\n');let options=choices.split(';');return [question,options.slice(0,3),Number(options[3]),answer]})
