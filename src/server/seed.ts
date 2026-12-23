import type { Category, Evidence } from '../shared/types.ts'
import type { QuestionStore } from './questions.ts'

// Starter set collected on 2026-12-22. Every entry was read on the linked page and paraphrased.
// `date` is the interview date when the page gives one, otherwise the report date.
type Entry = [category: Category, round: string, title: string, ru: string, en: string, topics: string]
interface Account { company: string; role: string; level: string; date: string | null; url: string; site: string; evidence?: Evidence; questions: Entry[] }

const FASTPREP = 'https://www.fastprep.io/experience/'
const amazon = { company: 'Amazon', url: `${FASTPREP}amazon-interviews-2026-5mncogz0kx`, site: 'FastPrep · Amazon interviews 2026' }
const capitalOne = { company: 'Capital One', url: `${FASTPREP}capital-one-interviews-2026-62ntdyeqrj`, site: 'FastPrep · Capital One interviews 2026' }
const whatnot = { company: 'Whatnot', role: 'Software Engineer', level: 'Experienced', url: `${FASTPREP}whatnot-interviews-june-2026-65cpyrobu5`, site: 'FastPrep · Whatnot interviews June 2026' }
const stripe = { company: 'Stripe', role: 'Software Engineer', url: `${FASTPREP}stripe-interviews-2026-3f0en5j46o`, site: 'FastPrep · Stripe interviews 2026' }

export const ACCOUNTS: Account[] = [
  { ...amazon, role: 'Software Development Engineer', level: 'SDE II', date: '2026-12-06', questions: [
    ['coding', 'Phone screen', 'N-Queens II', 'Посчитай, сколькими способами можно поставить n ферзей на доску n×n, чтобы они не били друг друга.', 'Count the ways to place n non-attacking queens on an n×n board.', 'backtracking,recursion'],
    ['low_level_design', 'Phone screen', 'Design an expense-splitting service (Splitwise)', 'Спроектируй сервис разделения расходов. Отдельно спросили алгоритм упрощения долгов и какие паттерны ты применил.', 'Design an expense-splitting service, including the algorithm that simplifies debts and the design patterns used.', 'object-design,payments'],
    ['system_design', 'Onsite', 'Design an event-driven notification system', 'Спроектируй систему уведомлений на событиях: API, сущности, общая схема и подробный разговор о надёжности доставки.', 'Design an event-driven notification system: APIs, entities, high-level design and a deep dive on reliability.', 'queues,notifications,reliability'],
    ['coding', 'Bar raiser', 'Delete duplicate folders in a file system', 'Удали папки, у которых непустые поддеревья полностью совпадают, вместе со всем содержимым.', 'Delete folders whose non-empty subtrees match exactly, along with everything under them.', 'trees,hashing,serialization'],
  ] },
  { ...amazon, role: 'Software Development Engineer', level: 'SDE II (L5)', date: '2026-12-04', questions: [
    ['coding', 'Onsite', 'Add course batches with prerequisites', 'Добавляй курсы пачками по принципу «всё или ничего»: пачка принимается, только если выполнены зависимости между курсами.', 'Add course batches all-or-nothing, given existing courses and prerequisites.', 'graphs,topological-sort'],
    ['system_design', 'Onsite', 'Design a cloud price estimation tool', 'Спроектируй инструмент оценки стоимости облака для продавцов и аналитиков.', 'Design a cloud price estimation tool for sales staff and analysts.', 'pricing,caching,data-modeling'],
    ['coding', 'Bar raiser', 'Priority ad rotation with show limits', 'Показывай рекламу по приоритету: у каждой есть лимит показов, и нельзя показать одну и ту же два раза подряд. Дополнение: после показа реклама скрывается на несколько вызовов.', 'Rotate ads by priority with per-ad show limits and no repeats on consecutive calls. Follow-up: hide an ad for a set number of calls after it is shown.', 'heap,design-data-structure'],
    ['low_level_design', 'Hiring manager', 'Design a Unix find-like file search API', 'Спроектируй API поиска файлов, как команда find, безопасно обрабатывая символические ссылки. Дополнение: фильтры по размеру и типу, которые можно соединять через И/ИЛИ.', 'Design a find-like file search API that handles symlinks safely. Follow-up: filter by size and type, and combine filters with AND/OR.', 'object-design,trees,composite-pattern'],
  ] },
  { ...amazon, role: 'Software Development Engineer', level: 'SDE I', date: '2026-11-22', questions: [
    ['coding', 'Onsite', 'Minimum platforms for a train schedule', 'Распредели поезда по платформам, используя как можно меньше платформ.', 'Schedule trains onto platforms with the fewest platforms needed.', 'intervals,heap'],
    ['low_level_design', 'Onsite', 'Design an order system with discounts', 'Спроектируй систему заказов с разными видами скидок.', 'Design an order system that supports several kinds of discounts.', 'object-design,strategy-pattern'],
    ['coding', 'Hiring manager', 'K closest points to a reference point', 'Отсортируй точки по расстоянию до заданной. Дополнение: что изменится при 3 миллиардах точек (переполнение, типы данных, обработка частями)?', 'Sort points by distance from a reference point. Follow-up: how would you handle 3 billion points, covering overflow, data types and batching?', 'sorting,heap,external-sort'],
    ['behavioral', 'Bar raiser', 'Lost your manager’s trust and won it back', 'Расскажи, как ты потерял доверие руководителя и как вернул его.', 'Tell me about a time you lost your manager’s trust and how you won it back.', 'leadership-principles,trust'],
    ['behavioral', 'Bar raiser', 'Learned something entirely new mid-project', 'Расскажи, как пришлось освоить совершенно новое посреди проекта.', 'Tell me about a time you had to learn something entirely new mid-project.', 'leadership-principles,learning'],
  ] },
  { ...amazon, role: 'Software Development Engineer', level: 'SDE I', date: '2026-11-09', questions: [
    ['coding', 'Onsite', 'Rotting Oranges', 'Сколько минут понадобится, чтобы испортились все апельсины на сетке, если гниль переходит на соседей?', 'Find how many minutes it takes for oranges to rot across a grid.', 'graphs,bfs'],
    ['coding', 'Onsite', 'Concatenated Words', 'Найди слова, которые можно собрать из других слов этого же списка.', 'Find the words that can be built by concatenating other words in the list.', 'dynamic-programming,trie'],
    ['technical', 'GenAI round', 'How do you verify AI-generated output?', 'Как ты используешь ИИ в работе, как проверяешь, что его ответ верный, и что делаешь, если он ошибся?', 'How do you use AI at work, how do you verify that its output is correct, and what do you do when it is wrong?', 'ai-usage,testing'],
  ] },
  { ...amazon, role: 'Software Development Engineer', level: 'SDE I', date: '2026-11-06', questions: [
    ['coding', 'Onsite', 'Word Search', 'Есть ли слово в сетке букв? Дополнение: как искать сразу много слов за один проход?', 'Decide whether a word exists in a letter grid. Follow-up: how would you search for many words in one pass?', 'backtracking,trie'],
    ['low_level_design', 'Onsite', 'Design a parking lot', 'Спроектируй парковку, которая всегда даёт машине самое маленькое подходящее место, включая места для электромобилей. Дополнение: что делать, когда места нужного типа закончились?', 'Design a parking lot that always gives a vehicle the smallest spot it fits, including EV spots. Follow-up: how do vehicles fall back when their first choice is full?', 'object-design,concurrency'],
    ['low_level_design', 'Onsite', 'Design a ticket reservation system with holds', 'Спроектируй бронь билетов: удержание, покупка и проверка наличия, удержание истекает. Дополнение: не больше 4 удержаний на пользователя.', 'Design a ticket reservation system with hold, buy and availability, where holds expire. Follow-up: limit one user to 4 held tickets.', 'transactions,concurrency,booking'],
  ] },
  { ...amazon, role: 'Software Development Engineer', level: 'SDE I', date: '2026-10-03', questions: [
    ['coding', 'Onsite', 'Group Anagrams', 'Сгруппируй анаграммы, не сортируя буквы в каждом слове.', 'Group anagrams without sorting each word.', 'hashing,strings'],
    ['coding', 'Onsite', 'Number of Islands', 'Посчитай острова на сетке из 0 и 1, затем найди самый большой. Дополнение: что если строки сетки приходят по одной?', 'Count islands in a 0/1 grid, then find the largest one. Follow-up: what if the grid arrives one row at a time?', 'graphs,bfs,union-find'],
    ['low_level_design', 'Onsite', 'Design an in-memory cache with TTL and eviction', 'Спроектируй кэш в памяти со сроком жизни записей и вытеснением. Дополнение: чем заменить фоновую задачу, которая просматривает всю таблицу в поисках просроченных ключей?', 'Design an in-memory cache with TTL and eviction. Follow-up: how would you replace a scheduled job that scans the whole table for expired keys?', 'caching,ttl,lru'],
    ['coding', 'Onsite', 'Top K Frequent Elements', 'Найди k самых частых значений в массиве.', 'Find the k most frequent values in an array.', 'heap,hashing'],
    ['behavioral', 'Bar raiser', 'Influenced someone without authority', 'Расскажи, как ты повлиял на решение человека, который тебе не подчиняется.', 'Tell me about a time you influenced someone without authority.', 'leadership-principles,influence'],
    ['behavioral', 'Onsite', 'Something you owned broke in production', 'Расскажи, как сломалось в проде то, за что отвечал ты.', 'Tell me about a time something you owned broke in production.', 'leadership-principles,ownership'],
  ] },
  { ...amazon, role: 'Software Development Engineer', level: 'SDE I (AWS)', date: '2026-09-04', questions: [
    ['coding', 'Onsite', 'Longest Substring Without Repeating Characters', 'Найди самую длинную подстроку без повторяющихся символов.', 'Find the longest substring without repeating characters.', 'sliding-window,strings'],
    ['coding', 'Onsite', 'Word Search II', 'Найди на сетке букв все слова из словаря.', 'Find every dictionary word that appears in a letter grid.', 'trie,backtracking'],
    ['coding', 'Hiring manager', 'Implement a sliding window rate limiter', 'Напиши ограничитель запросов со скользящим окном. Дополнение: чем можно заменить очередь deque в решении?', 'Implement a sliding window rate limiter. Follow-up: what could replace the deque in your design?', 'rate-limiting,sliding-window'],
    ['behavioral', 'Bar raiser', 'Critical feedback you received', 'Расскажи о неприятной критике, которую ты получил.', 'Tell me about critical feedback you received.', 'leadership-principles,feedback'],
  ] },
  { ...amazon, role: 'Software Development Engineer', level: 'SDE I', date: '2026-09-04', questions: [
    ['coding', 'Onsite', 'LRU cache for query results', 'Сделай LRU-кэш для результатов запросов.', 'Design an LRU cache for query results.', 'lru,caching,linked-list'],
    ['coding', 'Onsite', 'Best Time to Buy and Sell Stock with Cooldown', 'Найди максимальную прибыль от сделок с акцией, если после продажи нужно пропустить день.', 'Maximise stock trading profit when you must wait a day after selling.', 'dynamic-programming'],
  ] },
  { ...amazon, role: 'Software Development Engineer', level: 'SDE I', date: '2026-08-18', questions: [
    ['system_design', 'Phone screen', 'Design the architecture of an AI chatbot', 'Опиши архитектуру чат-бота на базе ИИ.', 'Lay out the architecture of an AI chatbot.', 'llm,streaming,api'],
    ['coding', 'Phone screen', 'Valid Parentheses', 'Проверь, что скобки расставлены правильно.', 'Check whether brackets are valid.', 'stack'],
  ] },
  { company: 'Amazon', role: 'Software Development Engineer', level: 'SDE II', date: '2026-09', url: 'https://takeuforward.org/blogs/interview-experience/amazon-sde-2-interview-experience-7-yoe-september-2026', site: 'takeUforward · Amazon SDE 2, September 2026', questions: [
    ['low_level_design', 'Onsite', 'Design a delivery slot booking system (Amazon Fresh)', 'Спроектируй бронь слотов доставки Amazon Fresh: свободные слоты, бронирование, защита от двойной брони и случай, когда слот пропадает прямо во время оформления.', 'Design delivery slot booking for Amazon Fresh: availability, bookings, preventing double-booking and a slot disappearing mid-booking.', 'transactions,booking,concurrency'],
    ['system_design', 'Hiring manager', 'Design CoWIN, a vaccine appointment platform', 'Спроектируй CoWIN, платформу записи на вакцинацию.', 'Design CoWIN, the vaccine appointment booking platform.', 'booking,transactions,load-balancing'],
    ['coding', 'Screening', 'Top View of a Binary Tree', 'Выведи узлы бинарного дерева, видимые сверху.', 'Find the top view of a binary tree.', 'trees,bfs'],
    ['coding', 'Onsite', 'Jump Game', 'Можно ли дойти до последней клетки массива, если число в клетке задаёт длину прыжка?', 'Determine whether the last index can be reached when each value is a maximum jump length.', 'greedy'],
    ['coding', 'Bar raiser', 'Lowest common ancestor in an N-ary tree', 'Найди ближайшего общего предка в дереве, где у узла сколько угодно детей.', 'Find the lowest common ancestor in an N-ary tree (a variation).', 'trees,dfs'],
    ['behavioral', 'Hiring manager', 'Conflict with a product manager', 'Расскажи о конфликте с продакт-менеджером или коллегой.', 'Tell me about a conflict with a product manager or teammate.', 'leadership-principles,conflict'],
  ] },
  { company: 'Uber', role: 'Backend Engineer', level: 'SDE-2 (L4)', date: '2026-03-28', url: 'https://interviewexperiences.in/experience/uber/uber-l4-sde-2-backend-interview-experience-offer-received', site: 'Interview Experiences · Uber L4 backend, offer', questions: [
    ['coding', 'Coding round 1', 'Number of Islands', 'Посчитай острова на двумерной сетке, затем на трёхмерной.', 'Count islands in a 2D grid, then in a 3D grid.', 'graphs,union-find,dfs'],
    ['coding', 'Coding round 1', 'Disjoint Set Union on a 2D grid', 'Реализуй систему непересекающихся множеств (DSU) для сетки. Обсуждали и сложность через функцию Аккермана.', 'Implement a 2D Disjoint Set Union. The complexity via the Ackermann function was discussed as well.', 'union-find'],
    ['low_level_design', 'Machine coding', 'Design a circuit breaker', 'Напиши «предохранитель» с состояниями OPEN, CLOSED и HALF_OPEN, который срабатывает по числу запросов, а не ошибок. Нужны тесты и потокобезопасность.', 'Write a circuit breaker with OPEN, CLOSED and HALF_OPEN states that opens on request count rather than error count, with tests and concurrency handling.', 'reliability,concurrency,state-machine'],
    ['system_design', 'Bar raiser', 'Design a stock price tracking and alert system', 'Спроектируй слежение за ценой акций: пользователь подписывается на тикер и получает уведомление, когда цена сдвинулась больше заданного порога. Поток данных в реальном времени и top-K по скользящему окну.', 'Design a stock ticker tracker: users subscribe to tickers and are notified when a price moves beyond a set delta. Covers real-time streams and top-K over sliding windows.', 'streaming,notifications,telemetry'],
  ] },
  { company: 'Uber', role: 'Backend Engineer', level: 'SDE-2 (L4)', date: '2026-03-11', url: 'https://interviewexperiences.in/experience/uber/uber-sde-2-l4-interview-2026-pending-results', site: 'Interview Experiences · Uber SDE-2 (L4) 2026', questions: [
    ['coding', 'Phone screen', 'Alien Dictionary', 'По отсортированному списку слов восстанови порядок букв незнакомого языка.', 'Recover the letter order of an alien language from a sorted word list.', 'graphs,topological-sort'],
    ['low_level_design', 'Machine coding', 'Design an in-memory Twitter', 'Напиши Twitter в памяти: createUser, postTweet, getNewsFeed, follow, unfollow.', 'Build an in-memory Twitter with createUser, postTweet, getNewsFeed, follow and unfollow.', 'object-design,heap,feed'],
    ['coding', 'Coding', 'Currency exchange rate conversion', 'Найди курс между валютами через цепочку известных курсов. Дополнения: как отвечать без обхода графа, если чтений много, а курсы меняются раз в день; как найти самый выгодный путь.', 'Convert between currencies through known rates (similar to Evaluate Division). Follow-ups: avoid graph traversal when reads are heavy and updates daily; find the best rate across paths.', 'graphs,caching,union-find'],
    ['system_design', 'High-level design', 'Design a stock price notification system', 'Спроектируй уведомления о ценах на бирже. Обсуждали Kafka против RabbitMQ, push против pull, удаление дублей и наплыв запросов при открытии торгов.', 'Design notifications for a stock exchange. Covered Kafka vs. RabbitMQ, push vs. pull, deduplication and thundering herds at market open.', 'queues,notifications,streaming'],
  ] },
  { company: 'Google', role: 'Software Engineer', level: 'L4', date: '2026-05', url: 'https://www.aced.io/experiences/google-software-engineer-interview-597223', site: 'Aced · Google L4, offer (approximate date)', questions: [
    ['coding', 'Phone screen', 'Sort data that does not fit in memory', 'Данные не помещаются в память одной машины, но есть несколько исполнителей. Как их отсортировать?', 'The data set does not fit in one machine’s memory and you have several workers. How would you sort it?', 'external-sort,sorting,partitioning'],
    ['coding', 'Phone screen', 'Convert snake_case to camelCase', 'Уточни требования и напиши перевод snake_case в camelCase. Главное здесь: формат входа и крайние случаи.', 'Define the scope and write a snake_case to camelCase converter, including input format and edge cases.', 'strings,requirements'],
    ['coding', 'Onsite', 'Transform one string into another', 'Можно ли превратить одну строку в другую, если разрешено менять буквы местами и заменять все вхождения одной буквы на другую?', 'Can the first string become the second if you may swap positions and convert all occurrences of one character to another?', 'strings,hashing'],
    ['coding', 'Onsite', 'Earliest arrival by train schedule', 'По расписанию поездов найди последовательность, которая раньше всех доставит из A в B.', 'Given a train schedule, find the sequence of trains that arrives at the destination earliest.', 'graphs,dijkstra'],
    ['behavioral', 'Final round', 'Dealing with ambiguity', 'Расскажи, как ты работал в условиях неопределённости.', 'Tell me about a time when you had to deal with ambiguity.', 'googleyness,ambiguity'],
    ['behavioral', 'Final round', 'Disagreement with a co-worker', 'Расскажи о разногласии с коллегой.', 'Tell me about a time you had a disagreement with a co-worker.', 'googleyness,conflict'],
  ] },
  { company: 'Google', role: 'Software Engineer (PhD Intern)', level: 'Intern', date: '2026-10-13', url: `${FASTPREP}google-swe-interview-experiences-question-tracker-part-6-3gk4wmz9gd`, site: 'FastPrep · Google SWE tracker, part 6', questions: [
    ['coding', 'Onsite', 'Merge hierarchical trees by name', 'Объедини два дерева по именам: у узла есть имя, значение и упорядоченные дети, которых нужно сопоставить.', 'Merge hierarchical trees by name, where nodes have names, values and ordered children that must be matched.', 'trees,hashing'],
    ['coding', 'Onsite', 'Unit-weight knapsack', 'Рюкзак, в котором каждый предмет весит единицу, а количество предметов разное.', 'Knapsack where every item has weight one but the available quantities vary.', 'greedy,dynamic-programming'],
  ] },
  { company: 'Google', role: 'Security Engineer', level: 'L5', date: '2026-11-21', url: `${FASTPREP}google-interviews-2026-2pqxm7cgkm`, site: 'FastPrep · Google interviews 2026', questions: [
    ['technical', 'Phone screen', 'Security of moving a LAMP monolith to the cloud', 'О каких угрозах подумать при переносе монолита на LAMP из своего дата-центра в облако?', 'What security issues should you consider when moving a monolithic LAMP app from on-premises to the cloud?', 'security,cloud'],
  ] },
  { company: 'Google', role: 'Not reported', level: '', date: '2026-12-05', url: `${FASTPREP}google-interviews-2026-2pqxm7cgkm`, site: 'FastPrep · Google interviews 2026', questions: [
    ['coding', 'Not reported', 'Super Prime Cuts', 'Проверь, является ли число до 10⁹ «Super Prime Cut». Дополнение: перечисли все такие числа до 10¹⁸, не проверяя каждое отдельно. Определение термина в источнике смотри по ссылке.', 'Determine whether a number up to 10^9 is a Super Prime Cut. Follow-up: list all of them up to 10^18 without testing each number. See the source for the definition.', 'math,recursion'],
  ] },
  { company: 'OpenAI', role: 'Software Engineer', level: '', date: '2026-07', url: 'https://prachub.com/interview-experiences/openai-software-engineer-interview-experience-two-onsite-rounds-same-day-coding-and-system-design', site: 'PracHub · OpenAI onsite', questions: [
    ['system_design', 'Onsite', 'Design an online chess platform', 'Спроектируй онлайн-шахматы. Интервьюер спрашивал про подбор соперников, состояние партии, маршрутизацию игроков и тайм-ауты.', 'Design an online chess platform. The interviewer focused on matchmaking, game state, routing and timeouts.', 'websocket,matchmaking,consistency'],
    ['coding', 'Onsite', 'Social graph with snapshots', 'Реализуй граф подписок со снимками состояния: getFollowers, getFollowees, а в последней части рекомендации.', 'Build a multipart social graph with snapshots: getFollowers, getFollowees and finally recommendations.', 'graphs,design-data-structure'],
  ] },
  { company: 'OpenAI', role: 'Software Engineer', level: '', date: '2026-11', url: 'https://www.aced.io/experiences/openai-software-engineer-interview-02a44e', site: 'Aced · OpenAI SWE (approximate date)', questions: [
    ['system_design', 'Technical interview', 'Design ChatGPT', 'Спроектируй ChatGPT. Дополнение: как хранить версии, чтобы продолжить чат с выбранного места прошлого разговора?', 'Design ChatGPT. Follow-up: how would you handle versioning so a chat can continue from a chosen point in an earlier chat?', 'llm,streaming,data-modeling'],
  ] },
  { company: 'Anthropic', role: 'Software Engineer', level: '', date: '2026-08-24', url: 'https://prachub.com/interview-experiences/anthropic-software-engineer-interview-experience-a-community-compiled-guide-to-the-oa-technical-and-values-rounds', site: 'PracHub · Anthropic community guide', evidence: 'compiled', questions: [
    ['coding', 'Online assessment', 'In-memory database with TTL and time travel', 'Построй базу в памяти поэтапно: get/set/delete, затем поиск, срок жизни записей и запросы к прошлому состоянию.', 'Build an in-memory database in stages: get/set/delete, search, TTL expiration and time-travel queries.', 'design-data-structure,ttl,hashing'],
    ['coding', 'Online assessment', 'Banking system in stages', 'Построй банк: счета и переводы, рейтинг по тратам, отложенные платежи с кэшбэком, слияние счетов с историей баланса.', 'Build a banking system: accounts and transfers, ranking by spending, scheduled payments with cashback, account merging with historical balances.', 'design-data-structure,payments'],
    ['coding', 'Technical screen', 'Longest-match tokenizer', 'Реализуй токенизатор, который берёт самое длинное совпадение из словаря и объединяет подряд идущие неизвестные токены.', 'Implement a longest-match tokenizer with unknown-token handling and merging of consecutive unknown tokens.', 'strings,trie'],
    ['coding', 'Technical screen', 'Most frequent value across 10 workers', 'Найди самое частое значение в данных на 10 машинах, когда сеть не позволяет собрать всё в одном месте.', 'Find the most frequent value across 10 workers when bandwidth prevents sending all data to one machine.', 'distributed-computing,hashing,partitioning'],
    ['system_design', 'Technical screen', 'Deploy a 500 GB model to 1000 GPU workers', 'Как раздать модель весом 500 ГБ на 100–1000 машин с GPU, переживая сбои, и затем вырасти до 10 тысяч?', 'Deploy a 500 GB model to 100–1000 GPU workers, handle failures and scale toward 10k workers.', 'cdn,replication,reliability'],
    ['system_design', 'Technical screen', 'Design a batching LLM inference API', 'Спроектируй API, которое принимает запросы по одному, а на GPU отправляет пачками, укладываясь в долю секунды.', 'Design a high-concurrency inference API that takes single requests and batches them for the GPU under a sub-second latency target.', 'queues,llm,load-balancing'],
    ['behavioral', 'Values', 'Painful feedback you received', 'Расскажи о болезненной обратной связи и о том, что ты с ней сделал.', 'Tell me about a time you received painful feedback and how you handled it.', 'values,feedback'],
  ] },
  { ...stripe, level: '', date: '2026-11-06', questions: [
    ['coding', 'Integration', 'Draw a bike ride on a map from JSON (Bikemap)', 'Разберись в чужом коде и библиотеке: прочитай JSON с поездкой и нарисуй маршрут на карте.', 'Work with an unfamiliar codebase and library: read a ride from JSON and draw it on a map.', 'api,integration'],
    ['coding', 'Bug squash', 'Fix POST requests that hang after a 307 redirect', 'Найди и исправь ошибку в библиотеке requests: POST зависает после перенаправления 307.', 'Find and fix a bug in the requests library: POST requests hang after a 307 redirect.', 'debugging,http'],
  ] },
  { ...stripe, level: '', date: '2026-11-13', questions: [
    ['coding', 'Integration', 'Replay recorded requests with a new session', 'Воспроизведи записанные HTTP-запросы, подставив новый идентификатор сессии.', 'Replay recorded requests with a new session ID.', 'api,integration,http'],
  ] },
  { ...stripe, level: 'New Grad', date: '2026-10-27', questions: [
    ['coding', 'Team screen', 'Process a CSV table with conversion rules', 'Обработай таблицу или CSV по множеству правил и преобразований.', 'Process a table or CSV input by applying many rules and conversions.', 'parsing,payments'],
    ['coding', 'Bug squash', 'Fix open issues in the Colander library', 'Исправь три открытые ошибки в библиотеке Colander.', 'Fix three open issues in the Colander library.', 'debugging'],
  ] },
  { ...capitalOne, role: 'Full Stack Engineer', level: 'Level 4', date: '2026-11-30', questions: [
    ['system_design', 'Onsite', 'Design an online banking system', 'Спроектируй интернет-банк со счетами, переводами и Zelle.', 'Design an online banking system with accounts, transfers and Zelle.', 'payments,transactions,idempotency'],
    ['technical', 'Case', 'Detect Visa or Mastercard by prefix and length', 'Как по длине и первым цифрам номера понять, Visa это или Mastercard?', 'How can you tell whether a card is Visa or Mastercard from its length and prefix?', 'payments,parsing'],
  ] },
  { ...capitalOne, role: 'Senior Lead AI Engineer', level: 'Senior', date: '2026-10-03', questions: [
    ['system_design', 'Onsite', 'Design an enterprise AI agent platform', 'Спроектируй корпоративную платформу ИИ-агентов и объясни компромиссы.', 'Design an enterprise agent platform, including AI, agent and platform trade-offs.', 'llm,security,queues'],
    ['coding', 'Onsite', 'Sort Colors', 'Отсортируй массив из трёх цветов на месте.', 'Sort an array of three colors in place.', 'two-pointers,sorting'],
  ] },
  { ...capitalOne, role: 'Software Engineer', level: '', date: '2026-10-02', questions: [
    ['system_design', 'Onsite', 'Payment authorization latency', 'Какая задержка разумна для авторизации платежа и как её достичь? Где хранить чувствительные данные пользователя?', 'What latency target is reasonable for payment authorization, and how would you reach it? Where should sensitive data be stored?', 'payments,caching,security'],
  ] },
  { ...capitalOne, role: 'Software Engineer', level: '', date: '2026-07-21', questions: [
    ['system_design', 'Onsite', 'Design an online banking system', 'Спроектируй банковскую систему.', 'Design a banking system.', 'payments,transactions'],
  ] },
  { ...capitalOne, role: 'Software Engineer', level: 'Master’s', date: '2026-03-23', questions: [
    ['system_design', 'Onsite', 'Design a credit card application with fraud detection', 'Спроектируй кредитную карту, где антифрод принимает или отклоняет каждую покупку.', 'Design a credit card application where fraud detection accepts or declines each purchase.', 'payments,streaming,idempotency'],
    ['low_level_design', 'Onsite', 'Design a money transfer system (OOP)', 'Напиши систему денежных переводов в объектном стиле.', 'Design a money transfer system using object-oriented design.', 'object-design,transactions,payments'],
  ] },
  { ...whatnot, date: '2026-06-26', questions: [
    ['coding', 'Onsite', 'Dot product of sparse vectors', 'Посчитай скалярное произведение векторов, затем для векторов, где почти все нули.', 'Compute the dot product of two vectors, then handle sparse vectors.', 'hashing,two-pointers'],
    ['coding', 'Onsite', 'Knight Dialer', 'Сколько номеров может набрать шахматный конь на клавиатуре телефона за n ходов?', 'Count the digit sequences a chess knight can dial on a phone keypad in a set number of moves.', 'dynamic-programming'],
    ['system_design', 'Onsite', 'Design a buyer-seller chat', 'Спроектируй личный чат покупателя и продавца: доставка в реальном времени, уведомления офлайн и синхронизация между устройствами.', 'Design private buyer-seller chat with real-time delivery, offline notifications and sync across devices.', 'messaging,websocket,notifications'],
  ] },
  { ...whatnot, date: '2026-06-23', questions: [
    ['coding', 'Onsite', 'Remove All Adjacent Duplicates In String', 'Удаляй пары одинаковых соседних букв, пока они есть.', 'Repeatedly remove adjacent equal letter pairs until none remain.', 'stack,strings'],
    ['coding', 'Onsite', 'Filter unsafe chat messages', 'Отсей сообщения чата с запрещённым словом. Дополнение: запрещённые фразы из нескольких слов.', 'Filter out chat messages that contain an unsafe word. Follow-up: unsafe multi-word phrases.', 'strings,trie'],
  ] },
  { ...whatnot, date: '2026-06-11', questions: [
    ['system_design', 'Onsite', 'Design an online coding practice platform', 'Спроектируй площадку, где решают задачи, а код проверяется автоматически.', 'Design an online platform where users practice coding problems and get their code judged.', 'queues,security,sandbox'],
  ] },
  { ...whatnot, date: '2026-06-06', questions: [
    ['coding', 'Onsite', 'Remove All Adjacent Duplicates In String', 'Удаляй пары одинаковых соседних букв, пока они есть.', 'Repeatedly remove adjacent equal letter pairs until none remain.', 'stack,strings'],
    ['coding', 'Onsite', 'Squares of a Sorted Array', 'Возведи в квадрат числа отсортированного массива и верни их отсортированными.', 'Square every number in a sorted array and return the results in sorted order.', 'two-pointers'],
    ['system_design', 'Onsite', 'Design an online coding practice platform', 'Спроектируй площадку для практики кодинга.', 'Design an online coding practice platform.', 'queues,sandbox'],
  ] },
  { ...whatnot, date: '2026-06', questions: [
    ['system_design', 'Onsite', 'Design a WhatsApp-style messaging system', 'Спроектируй мессенджер в стиле WhatsApp.', 'Design a WhatsApp-style messaging system.', 'messaging,websocket,partitioning'],
    ['coding', 'Onsite', 'Build a tree of user action paths', 'По логам (пользователь, время, действие) построй дерево путей со счётчиками. Дополнение: логи приходят потоком.', 'From activity logs, build a tree of user action paths with counts. Follow-up: the logs arrive as a stream.', 'trees,streaming'],
  ] },
  { company: 'Meta', role: 'Software Engineer', level: 'E5', date: null, url: 'https://blog.bugfree.ai/meta-e5-onsite-coding-system-design-behavioral-what-worked', site: 'Bugfree · Meta E5 onsite recap (no date)', evidence: 'compiled', questions: [
    ['system_design', 'Onsite', 'Design a real-time leaderboard', 'Спроектируй почти мгновенную таблицу лидеров в стиле LeetCode: обновление очков, top-K и место конкретного пользователя.', 'Design a near real-time LeetCode-style leaderboard with score updates, top-k and per-user rank.', 'caching,streaming,heap'],
    ['system_design', 'Onsite', 'Design top-K trending songs', 'Спроектируй самые популярные песни в стиле Spotify по скользящим окнам.', 'Design Spotify-style top-K trending songs over sliding windows with streaming ingestion.', 'streaming,partitioning,heap'],
    ['coding', 'Onsite', 'Valid Palindrome II', 'Станет ли строка палиндромом, если удалить не больше одного символа?', 'Check for a palindrome allowing at most one deletion.', 'two-pointers,strings'],
    ['coding', 'Onsite', 'Subarray Sum Equals K', 'Найди подмассивы неотрицательных чисел с суммой K.', 'Subarray sum equal to K for an array of non-negative numbers.', 'sliding-window,prefix-sum'],
    ['coding', 'Onsite', 'Minimum-length substring with K distinct characters', 'Найди самую короткую подстроку ровно с K разными символами.', 'Find the minimum-length substring containing exactly K distinct characters.', 'sliding-window,strings'],
  ] },
]

const SEED_VERSION = 1

export async function seed(store: QuestionStore) {
  if (await store.setting<number>('seedVersion') === SEED_VERSION) return
  // Companies are independent, so they load side by side. Entries of one company keep their order.
  await Promise.all([...Map.groupBy(ACCOUNTS, account => account.company).values()].map(async accounts => {
    for (const account of accounts) {
      for (const [category, round, title, ru, en, topics] of account.questions) {
        await store.save({
          company: account.company, category, title, prompts: { ru, en }, topics: topics.split(','),
          report: {
            url: account.url, siteTitle: account.site, reportedAt: account.date, evidence: account.evidence ?? 'report',
            role: account.role, level: account.level, round,
          },
        })
      }
    }
  }))
  await store.saveSetting('seedVersion', SEED_VERSION)
}
