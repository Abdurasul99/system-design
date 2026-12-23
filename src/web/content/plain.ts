/** Everyday explanations. `match` finds the word in any language; texts are "ru|en|ko". */
export const PLAIN: { id: string; match: RegExp; text: string }[] = [
  { id: 'cache', match: /(?<!\p{L})(?:кэш\p{L}*|cach(?:e[ds]?|ing)|캐시)/iu, text: 'Кэш: быстрая копия рядом. Как записка на холодильнике, чтобы не искать номер в телефоне каждый раз.|Cache: a quick copy kept nearby. Like a note on the fridge instead of looking the number up every time.|캐시: 가까이에 둔 빠른 복사본. 전화번호를 매번 찾지 않고 냉장고에 붙여둔 메모와 같습니다.' },
  { id: 'queue', match: /(?<!\p{L})(?:очеред\p{L}*|queues?|큐)/iu, text: 'Очередь: задачи ждут по порядку. Как заказы на кухне: официант отдал чек и пошёл дальше, повар готовит по одному.|Queue: jobs wait in line. Like orders in a kitchen: the waiter drops the ticket and moves on while the cook works one by one.|큐: 작업이 순서대로 기다립니다. 주방 주문서처럼 직원은 주문만 넣고 가고 요리사가 하나씩 처리합니다.' },
  { id: 'replica', match: /(?<!\p{L})(?:реплик\p{L}*|replicas?|replication|복제본?)/iu, text: 'Реплика: живая копия базы на другом сервере. С неё читают, а если главный упал, она его заменит.|Replica: a live copy of the database on another server. It serves reads and takes over if the main one dies.|복제본: 다른 서버에 있는 DB의 실시간 사본. 읽기를 맡고 주 서버가 죽으면 대신합니다.' },
  { id: 'shard', match: /(?<!\p{L})(?:шард\p{L}*|shards?|sharding|샤드|샤딩)/iu, text: 'Шард: часть данных на своём сервере. Как телефонная книга в двух томах: А–М и Н–Я.|Shard: one slice of the data on its own server. Like a phone book in two volumes, A–M and N–Z.|샤드: 별도 서버에 둔 데이터 일부. 두 권으로 나눈 전화번호부와 같습니다.' },
  { id: 'idempotent', match: /(?<!\p{L})(?:идемпотент\p{L}*|idempoten\p{L}*|멱등\p{L}*)/iu, text: 'Идемпотентность: повтор ничего не портит. Кнопка вызова лифта: нажми хоть пять раз, приедет один лифт.|Idempotent: repeating it does no harm. Like a elevator button: press it five times and one elevator still comes.|멱등성: 반복해도 결과가 같습니다. 엘리베이터 버튼은 다섯 번 눌러도 한 대만 옵니다.' },
  { id: 'transaction', match: /(?<!\p{L})(?:транзакци\p{L}*|transactions?(?!\p{L})|트랜잭션)/iu, text: 'Транзакция: всё или ничего. При переводе деньги либо ушли и пришли, либо остались на месте.|Transaction: all or nothing. In a transfer the money both leaves and arrives, or stays where it was.|트랜잭션: 전부 아니면 전무. 송금은 빠지고 들어오거나, 아예 그대로입니다.' },
  { id: 'index', match: /(?<!\p{L})(?:индекс\p{L}*|index(?:es)?|인덱스)(?!\p{L})/iu, text: 'Индекс: указатель в конце книги. Находит нужную строку, не листая всю таблицу, но его надо обновлять при записи.|Index: like the one at the back of a book. It finds a row without scanning the table, but every write must update it.|인덱스: 책 뒤의 찾아보기. 표 전체를 훑지 않고 행을 찾지만 쓸 때마다 갱신해야 합니다.' },
  { id: 'broker', match: /(?<!\p{L})(?:брокер\p{L}*|brokers?|kafka|rabbitmq|브로커)/iu, text: 'Брокер (Kafka, RabbitMQ): почта между сервисами. Хранит сообщения, пока получатель их не заберёт.|Broker (Kafka, RabbitMQ): the post office between services. It keeps messages until the receiver picks them up.|브로커(Kafka, RabbitMQ): 서비스 사이의 우체국. 받을 때까지 메시지를 보관합니다.' },
  { id: 'balancer', match: /(?<!\p{L})(?:балансировщик\p{L}*|load balancers?|로드 밸런서)/iu, text: 'Балансировщик: администратор у входа. Отправляет каждого гостя к свободному столику, то есть запрос к свободному серверу.|Load balancer: the host at the door who seats each guest at a free table, i.e. sends each request to a free server.|로드 밸런서: 손님을 빈 테이블로 안내하는 직원처럼 요청을 여유 있는 서버로 보냅니다.' },
  { id: 'websocket', match: /websocket|웹소켓/iu, text: 'WebSocket: открытая телефонная линия. Сервер может сказать что-то сам, не дожидаясь вопроса.|WebSocket: an open phone line. The server can speak first instead of waiting to be asked.|WebSocket: 연결된 전화선. 서버가 질문을 기다리지 않고 먼저 말할 수 있습니다.' },
  { id: 'latency', match: /(?<!\p{L})(?:задержк\p{L}*|latency|지연 시간)/iu, text: 'Задержка: сколько ждёт один человек. Не путай с пропускной способностью, то есть сколько людей обслужили за минуту.|Latency: how long one person waits. Not the same as throughput, which is how many people are served per minute.|지연 시간: 한 사람이 기다리는 시간. 분당 처리 인원인 처리량과는 다릅니다.' },
  { id: 'cdn', match: /(?<!\p{L})CDN(?!\p{L})/u, text: 'CDN: склады рядом с покупателями. Картинка едет из соседнего города, а не через океан.|CDN: warehouses near the customers. A picture comes from the next town, not across an ocean.|CDN: 고객 근처의 창고. 이미지가 바다 건너가 아니라 이웃 도시에서 옵니다.' },
  { id: 'race', match: /(?<!\p{L})(?:гонк\p{L}* данных|гонк[аиу]|race conditions?|경합)/iu, text: 'Гонка: двое одновременно увидели последнее место и оба его взяли. Проверка и запись должны быть одним действием.|Race condition: two people see the last seat at once and both take it. Checking and writing must be one action.|경합: 두 사람이 마지막 자리를 동시에 보고 둘 다 차지하는 상황. 확인과 기록은 한 동작이어야 합니다.' },
  { id: 'ttl', match: /(?<!\p{L})TTL(?!\p{L})/u, text: 'TTL: срок годности. Прошло время, и запись выбрасывается сама.|TTL: a use-by date. When the time is up, the record is thrown away.|TTL: 유통기한. 시간이 지나면 기록이 저절로 사라집니다.' },
]

export interface Piece { text: string; term: (typeof PLAIN)[number] | null }

/** Splits a text so that the first mention of each known term can be explained on click. */
export function explainPieces(text: string): Piece[] {
  const hits = PLAIN
    .flatMap(term => { const found = term.match.exec(text); return found ? [{ term, start: found.index, end: found.index + found[0].length }] : [] })
    .sort((a, b) => a.start - b.start)
  const pieces: Piece[] = []
  let position = 0
  for (const { term, start, end } of hits) {
    if (start < position) continue
    pieces.push({ text: text.slice(position, start), term: null }, { text: text.slice(start, end), term })
    position = end
  }
  pieces.push({ text: text.slice(position), term: null })
  return pieces.filter(piece => piece.text)
}
