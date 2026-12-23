import type { Question } from './types.ts'

interface Pattern { id: string; label: string; topics: string[]; /** Where the technique is explained: a path under #/learn */ learn?: string }

/** Topics from the reports, grouped into what a candidate actually has to train. */
export const PATTERNS: Pattern[] = [
  { id: 'graphs', label: 'Графы|Graphs|그래프', topics: ['graphs', 'bfs', 'dfs', 'dijkstra', 'topological-sort', 'union-find'], learn: 'algorithms/bfs' },
  { id: 'trees', label: 'Деревья|Trees|트리', topics: ['trees', 'trie', 'serialization'], learn: 'algorithms/bfs' },
  { id: 'strings', label: 'Строки и хеш-таблицы|Strings and hash maps|문자열과 해시', topics: ['strings', 'hashing', 'prefix-sum', 'parsing'], learn: 'algorithms/hashing' },
  { id: 'window', label: 'Окно и два указателя|Window and two pointers|윈도우와 투 포인터', topics: ['sliding-window', 'two-pointers'], learn: 'algorithms/sliding-window' },
  { id: 'heap', label: 'Куча, сортировка, интервалы|Heap, sorting, intervals|힙·정렬·구간', topics: ['heap', 'sorting', 'external-sort', 'intervals'], learn: 'algorithms/top-k' },
  { id: 'dp', label: 'Динамика, перебор, жадные|DP, backtracking, greedy|DP·백트래킹·그리디', topics: ['dynamic-programming', 'backtracking', 'recursion', 'greedy', 'math'], learn: 'algorithms/dp' },
  { id: 'structures', label: 'Своя структура данных|Design a data structure|자료구조 설계', topics: ['design-data-structure', 'lru', 'linked-list', 'stack'], learn: 'algorithms/lru' },
  { id: 'payments', label: 'Платежи и бронирование|Payments and booking|결제와 예약', topics: ['payments', 'idempotency', 'transactions', 'booking', 'pricing'] },
  { id: 'realtime', label: 'Чаты, очереди, потоки|Chats, queues, streams|채팅·큐·스트림', topics: ['messaging', 'websocket', 'notifications', 'queues', 'streaming', 'feed', 'telemetry', 'matchmaking'] },
  { id: 'scale', label: 'Кэш и нагрузка|Caching and scale|캐시와 확장', topics: ['caching', 'ttl', 'cdn', 'load-balancing', 'partitioning', 'replication', 'rate-limiting', 'distributed-computing', 'consistency', 'reliability'] },
  { id: 'ai', label: 'ИИ-системы|AI systems|AI 시스템', topics: ['llm', 'ai-usage'] },
  { id: 'objects', label: 'Классы и многопоточность|Classes and concurrency|클래스와 동시성', topics: ['object-design', 'strategy-pattern', 'composite-pattern', 'state-machine', 'concurrency'], learn: 'stages/low-level-design' },
  { id: 'practical', label: 'Отладка и работа с API|Debugging and APIs|디버깅과 API', topics: ['debugging', 'integration', 'http', 'testing'] },
  { id: 'security', label: 'Безопасность|Security|보안', topics: ['security', 'cloud', 'sandbox'] },
  { id: 'stories', label: 'Истории о себе|Stories about you|나의 경험', topics: ['leadership-principles', 'googleyness', 'values'], learn: 'stages/behavioral' },
]

type Tagged = Pick<Question, 'topics'>
export const hasPattern = (question: Tagged, id: string) => Boolean(PATTERNS.find(pattern => pattern.id === id)?.topics.some(topic => question.topics.includes(topic)))

/** The most asked first. */
export const countPatterns = (questions: Tagged[]) => PATTERNS
  .map(pattern => ({ ...pattern, count: questions.filter(question => hasPattern(question, pattern.id)).length }))
  .filter(pattern => pattern.count > 0)
  .sort((a, b) => b.count - a.count)
