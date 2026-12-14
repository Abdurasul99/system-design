const dictionary=`
API|Контракт обмена данными. Например, GET /balance запрашивает баланс.|A data exchange contract. GET /balance requests the balance.|데이터 교환 규약입니다. GET /balance로 잔액을 요청합니다.
DNS|Переводит доменное имя в сетевой адрес, чтобы клиент нашёл сервер.|Resolves a domain to a network address so clients can locate a server.|도메인을 네트워크 주소로 바꿔 서버를 찾습니다.
HTTPS|HTTP поверх защищённого соединения TLS. Защищает запрос и ответ в пути.|HTTP over TLS protects requests and responses in transit.|TLS 위의 HTTP로 전송 중 요청과 응답을 보호합니다.
JSON|Текстовая запись данных в виде пар ключа и значения, массивов и простых значений.|A text format for key-value objects, arrays and primitive values.|키와 값, 배열, 기본값을 표현하는 텍스트 형식입니다.
SQL|Язык работы с реляционными данными. SELECT читает строки, UPDATE меняет их.|A language for relational data. SELECT reads rows and UPDATE modifies them.|관계형 데이터를 다루는 언어입니다. SELECT는 행을 읽고 UPDATE는 수정합니다.
ID|Идентификатор отличает одну запись от другой, например заказ 42 от заказа 43.|An identifier distinguishes records, such as order 42 from 43.|식별자는 주문 42와 43처럼 레코드를 구분합니다.
RPS|Запросы в секунду. 600 запросов за минуту дают в среднем 10 RPS.|Requests per second. 600 requests a minute average 10 RPS.|초당 요청 수입니다. 분당 600건이면 평균 10 RPS입니다.
p95 / p99|Время, за которое завершились примерно 95% или 99% запросов. Следи за медленными запросами отдельно от среднего.|Latency at or below which roughly 95% or 99% of requests finish. Track slow requests separately from the average.|약 95% 또는 99%의 요청이 완료되는 시간입니다. 평균과 별도로 느린 요청을 살핍니다.
Redis|Быстрое хранилище данных в памяти. Например, по ключу товара можно получить сохранённую цену.|An in-memory data store. Look up a cached price by product key.|메모리 기반 저장소입니다. 상품 키로 저장된 가격을 조회합니다.
Broker|Посредник принимает сообщения от отправителя и передаёт обработчикам.|A broker accepts messages from producers and routes them to consumers.|발행자의 메시지를 받아 소비자에게 전달하는 중개자입니다.
Worker|Фоновый процесс, например для отправки чека после завершения заказа.|A background processor, for example one sending a receipt after checkout.|주문 후 영수증 발송처럼 백그라운드에서 일하는 프로세스입니다.
B-tree|Сбалансированное дерево. Для поиска ключа 42 выбираются подходящие ветви от корня до листа.|A balanced tree. A lookup for 42 follows matching branches from root to leaf.|균형 트리입니다. 키 42를 찾을 때 루트부터 리프까지 해당 분기를 따릅니다.
WAL|Журнал изменений до записи страниц данных. Помогает восстановить базу после сбоя.|Write-ahead log. Records changes before data pages reach disk and enables recovery.|데이터 페이지보다 먼저 기록해 장애 복구를 돕는 로그입니다.
GPU|Процессор для параллельных вычислений. Объединение запросов в пакет может увеличить загрузку устройства.|A processor for parallel computation. Batching requests can improve utilization.|병렬 연산 프로세서입니다. 배치 처리로 활용률을 높일 수 있습니다.
LLM|Большая языковая модель генерирует текст по частям, которые называют токенами.|A large language model generates text in units called tokens.|대규모 언어 모델은 토큰 단위로 텍스트를 생성합니다.
RAG|Поиск дополняет запрос к модели подходящими документами. Ссылки на них нужно проверять.|Retrieval augments a model prompt with relevant documents. Verify cited evidence.|관련 문서를 검색해 모델 입력에 추가합니다. 인용 근거를 검증해야 합니다.
SSE|Долгий HTTP-ответ, в котором сервер отправляет клиенту последовательность событий.|A long-lived HTTP response streaming events from server to client.|서버가 클라이언트에 이벤트를 연속으로 전송하는 장기 HTTP 응답입니다.
TTL|Время до истечения записи. При TTL 60 секунд кэш потребует обновления после минуты.|Time to live. With a 60-second TTL a cache entry expires after a minute.|유효 시간입니다. TTL이 60초면 1분 후 캐시가 만료됩니다.
`.trim().split('\n').map(line=>line.split('|'))
function glossary(){
let body=(element('content').innerText||'')+' '+(document.querySelector('h1').textContent||'')
let entries=dictionary.filter(entry=>entry[0].split(' / ').some(term=>body.toLowerCase().includes(term.toLowerCase())))
entries=entries.concat(dictionary.filter(entry=>!entries.includes(entry)))
element('content').insertAdjacentHTML('beforeend','<details id="glossaryPanel"><summary>'+translate('Словарь терминов|Glossary|용어 사전')+'</summary>'+entries.map(entry=>'<p><b>'+entry[0]+'</b> — '+translate(entry.slice(1))+'</p>').join('')+'</details>')
}
