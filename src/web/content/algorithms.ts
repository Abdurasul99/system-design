import type { Guide } from '../../shared/types.ts'
import type { T } from '../i18n.tsx'

type Frames = Guide['frames']
type Tone = Frames[number]['rows'][number]['cells'][number]['tone']
type Row = Frames[number]['rows'][number]

// Every animation is recorded while the real algorithm runs, so the pictures cannot disagree with the code.
export interface Pattern { id: string; topics: string[]; name: string; when: string; cost: string; code: string; frames: (t: T) => Frames }

const row = (label: string, values: (string | number)[], tone: (index: number) => Tone = () => 'idle'): Row =>
  ({ label, cells: values.map((value, index) => ({ value: String(value), tone: tone(index) })) })

const slidingWindow: Pattern = {
  id: 'sliding-window', topics: ['sliding-window', 'two-pointers', 'rate-limiting', 'prefix-sum'], cost: 'O(n) · O(k)',
  name: 'Скользящее окно|Sliding window|슬라이딩 윈도우',
  when: 'Нужен лучший непрерывный кусок массива или строки. Правый край расширяет окно, левый сжимает, когда условие нарушено.|You need the best contiguous part of an array or string. The right edge grows the window; the left edge shrinks it when the rule breaks.|배열이나 문자열에서 가장 좋은 연속 구간을 찾을 때 씁니다. 오른쪽 끝은 창을 넓히고, 조건이 깨지면 왼쪽 끝이 줄입니다.',
  code: `def longest_unique(s):
    last = {}            # letter -> its latest position
    left = best = 0
    for right, ch in enumerate(s):
        if last.get(ch, -1) >= left:
            left = last[ch] + 1
        last[ch] = right
        best = max(best, right - left + 1)
    return best`,
  frames(t) {
    const text = [...'abcabd']
    const last = new Map<string, number>()
    let left = 0
    let best = 0
    return text.map((letter, right) => {
      const seen = last.get(letter) ?? -1
      const jump = seen >= left
      if (jump) left = seen + 1
      last.set(letter, right)
      best = Math.max(best, right - left + 1)
      return {
        caption: jump
          ? t(`Буква «${letter}» уже есть в окне, поэтому левый край прыгает сразу за её прошлое место, на позицию ${left}. Лучший результат: ${best}.|“${letter}” is already inside, so the left edge jumps past its old place to position ${left}. Best so far: ${best}.|"${letter}"가 이미 창 안에 있어 왼쪽 끝이 ${left}번으로 이동합니다. 최댓값: ${best}.`)
          : t(`Буквы «${letter}» в окне нет: расширяем вправо. Длина ${right - left + 1}, лучший результат: ${best}.|“${letter}” is new: grow to the right. Length ${right - left + 1}, best so far: ${best}.|"${letter}"는 새 글자라 오른쪽으로 넓힙니다. 길이 ${right - left + 1}, 최댓값 ${best}.`),
        rows: [
          row(t('Строка|String|문자열'), text, index => (index === right ? 'active' : index >= left && index < right ? 'good' : 'muted')),
          row(t('Последняя позиция|Last seen|마지막 위치'), [...last].map(([key, value]) => `${key}:${value}`)),
          row(t('Лучшее|Best|최댓값'), [best], () => 'good'),
        ],
      }
    })
  },
}

const binarySearch: Pattern = {
  id: 'binary-search', topics: ['binary-search', 'sorting'], cost: 'O(log n) · O(1)',
  name: 'Бинарный поиск|Binary search|이진 탐색',
  when: 'Данные отсортированы, или ответ устроен так: до границы «нет», после неё «да». Каждый шаг выбрасывает половину.|The data is sorted, or the answer flips from “no” to “yes” at one border. Every step throws away half.|데이터가 정렬되어 있거나 답이 한 경계에서 "아니오"에서 "예"로 바뀔 때 씁니다. 매번 절반을 버립니다.',
  code: `def search(nums, target):
    low, high = 0, len(nums) - 1
    while low <= high:
        mid = (low + high) // 2
        if nums[mid] == target:
            return mid
        if nums[mid] < target:
            low = mid + 1
        else:
            high = mid - 1
    return -1`,
  frames(t) {
    const nums = [2, 5, 8, 12, 16, 23, 38, 56, 72]
    const target = 23
    const frames: Frames = []
    let low = 0
    let high = nums.length - 1
    while (low <= high) {
      const mid = Math.floor((low + high) / 2)
      const value = nums[mid]!
      const [from, to] = [low, high]
      const found = value === target
      frames.push({
        caption: found
          ? t(`${value} и есть искомое число. Понадобилось ${frames.length + 1} шага вместо просмотра всех ${nums.length}.|${value} is the target. It took ${frames.length + 1} steps instead of scanning all ${nums.length}.|${value}이(가) 찾는 값입니다. ${nums.length}개를 모두 보지 않고 ${frames.length + 1}번 만에 찾았습니다.`)
          : t(`Ищем ${target}. В середине ${value}: это ${value < target ? 'меньше, левая половина не нужна' : 'больше, правая половина не нужна'}.|Looking for ${target}. The middle is ${value}: ${value < target ? 'smaller, so drop the left half' : 'larger, so drop the right half'}.|${target}을 찾습니다. 가운데는 ${value}이므로 ${value < target ? '왼쪽' : '오른쪽'} 절반을 버립니다.`),
        rows: [row(t('Массив|Array|배열'), nums, index => (index === mid ? (found ? 'good' : 'active') : index < from || index > to ? 'muted' : 'idle')), row('low · mid · high', [from, mid, to])],
      })
      if (found) break
      if (value < target) low = mid + 1
      else high = mid - 1
    }
    return frames
  },
}

const bfs: Pattern = {
  id: 'bfs', topics: ['bfs', 'graphs', 'dfs', 'dijkstra', 'trees'], cost: 'O(R·C) · O(R·C)',
  name: 'Обход в ширину (BFS)|Breadth-first search|너비 우선 탐색(BFS)',
  when: 'Нужно кратчайшее число шагов или распространение волнами. Представь круги на воде: сначала все соседи, потом соседи соседей.|You need the fewest steps or something spreads in waves. Think of ripples: first all neighbors, then their neighbors.|최소 단계 수나 물결처럼 퍼지는 과정을 구할 때 씁니다. 먼저 이웃, 그다음 이웃의 이웃입니다.',
  code: `def rotting_oranges(grid):
    queue = deque(cell for cell in cells(grid) if rotten(cell))
    minutes = 0
    while queue and fresh_left(grid):
        for _ in range(len(queue)):       # one wave = one minute
            for near in neighbors(queue.popleft()):
                if is_fresh(near):
                    rot(near)
                    queue.append(near)
        minutes += 1
    return minutes if not fresh_left(grid) else -1`,
  frames(t) {
    const grid = [['R', 'o', 'o', '·'], ['o', 'o', '·', 'o'], ['·', 'o', 'o', 'o']]
    const show = (caption: string, wave: string[]): Frames[number] => ({
      caption,
      rows: grid.map((line, y) => row(`${t('Ряд|Row|행')} ${y}`, [...line], x => (wave.includes(`${y},${x}`) ? 'bad' : line[x] === 'R' ? 'active' : line[x] === 'o' ? 'good' : 'muted'))),
    })
    let queue = [[0, 0]]
    const frames = [show(t('R гнилой, o свежий, точка пустая клетка. В очереди один гнилой апельсин.|R is rotten, o is fresh, a dot is empty. The queue holds one rotten orange.|R은 썩은 오렌지, o는 신선한 오렌지, 점은 빈칸입니다. 큐에는 하나가 있습니다.'), ['0,0'])]
    for (let minute = 1; queue.length; minute++) {
      const next: number[][] = []
      for (const [y, x] of queue) {
        for (const [dy, dx] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
          const [ny, nx] = [y! + dy!, x! + dx!]
          if (grid[ny]?.[nx] === 'o') { grid[ny]![nx] = 'R'; next.push([ny, nx]) }
        }
      }
      if (!next.length) break
      frames.push(show(t(`Минута ${minute}: волна дошла до ${next.length} соседних клеток. Они встают в очередь и заразят своих соседей на следующем шаге.|Minute ${minute}: the wave reached ${next.length} neighboring cells. They join the queue and spread next.|${minute}분: 이웃 ${next.length}칸으로 퍼졌습니다. 이 칸들이 큐에 들어가 다음에 퍼집니다.`), next.map(cell => cell.join())))
      queue = next
    }
    return frames
  },
}

const topological: Pattern = {
  id: 'topological-sort', topics: ['topological-sort'], cost: 'O(V+E) · O(V)',
  name: 'Топологическая сортировка|Topological sort|위상 정렬',
  when: 'Есть зависимости «сначала A, потом B»: курсы, сборка, задачи. Берём то, что уже ничего не ждёт.|There are “A before B” dependencies: courses, builds, tasks. Take whatever no longer waits for anything.|"A 다음 B" 같은 의존 관계가 있을 때 씁니다. 더 기다릴 것이 없는 항목부터 처리합니다.',
  code: `def order(count, edges):
    waits = [0] * count
    after = defaultdict(list)
    for a, b in edges:           # a must come before b
        after[a].append(b)
        waits[b] += 1
    ready = deque(i for i in range(count) if waits[i] == 0)
    result = []
    while ready:
        node = ready.popleft()
        result.append(node)
        for nxt in after[node]:
            waits[nxt] -= 1
            if waits[nxt] == 0:
                ready.append(nxt)
    return result if len(result) == count else []   # [] = cycle`,
  frames(t) {
    const names = ['Git', 'SQL', 'API', 'Cache', 'Deploy']
    const edges = [[0, 2], [1, 2], [2, 3], [2, 4], [3, 4]]
    const waits = names.map((_, node) => edges.filter(edge => edge[1] === node).length)
    let ready = names.map((_, node) => node).filter(node => waits[node] === 0)
    const result: number[] = []
    const frame = (caption: string, active = -1): Frames[number] => ({
      caption,
      rows: [
        row(t('Тема: сколько ждёт|Topic: waits for|주제: 대기 수'), names.map((name, node) => `${name}: ${waits[node]}`), node => (node === active ? 'active' : result.includes(node) ? 'good' : ready.includes(node) ? 'idle' : 'muted')),
        row(t('Готовы|Ready|준비됨'), ready.map(node => names[node]!)),
        row(t('Порядок|Order|순서'), result.map(node => names[node]!), () => 'good'),
      ],
    })
    const frames = [frame(t('Число показывает, скольких тем ждёт эта. Git и SQL никого не ждут, с них и начнём.|The number says how many topics must come first. Git and SQL depend on nothing, so start there.|숫자는 먼저 끝나야 하는 주제 수입니다. Git과 SQL은 기다리지 않으므로 먼저 시작합니다.'))]
    while (ready.length) {
      const [node, ...rest] = ready as [number, ...number[]]
      ready = rest
      result.push(node)
      const opened: string[] = []
      for (const [from, to] of edges) if (from === node && --waits[to!]! === 0) { ready.push(to!); opened.push(names[to!]!) }
      frames.push(frame(t(`Проходим ${names[node]}: у зависимых тем счётчик меньше на 1. ${opened.length ? `Открылось: ${opened.join(', ')}.` : 'Новых готовых тем нет.'}|Take ${names[node]}: topics that depend on it now wait for one fewer. ${opened.length ? `Unlocked: ${opened.join(', ')}.` : 'Nothing new is ready.'}|${names[node]} 완료: 의존 주제의 대기 수가 1 줄어듭니다. ${opened.length ? `열림: ${opened.join(', ')}.` : '새로 준비된 주제는 없습니다.'}`), node))
    }
    return frames
  },
}

const unionFind: Pattern = {
  id: 'union-find', topics: ['union-find'], cost: 'O(α(n)) · O(n)',
  name: 'Система множеств (DSU)|Union-Find (DSU)|유니온 파인드(DSU)',
  when: 'Нужно объединять группы и быстро спрашивать, в одной ли они группе. У каждой группы есть староста.|You merge groups and quickly ask whether two items belong together. Every group has one leader.|그룹을 합치고 두 항목이 같은 그룹인지 빠르게 확인할 때 씁니다. 그룹마다 대표가 하나 있습니다.',
  code: `def find(x):
    while parent[x] != x:
        parent[x] = parent[parent[x]]   # shorten the path
        x = parent[x]
    return x

def union(a, b):
    a, b = find(a), find(b)
    if a == b:
        return False                    # already together
    if size[a] < size[b]:
        a, b = b, a
    parent[b] = a
    size[a] += size[b]
    return True`,
  frames(t) {
    const parent = [0, 1, 2, 3, 4, 5]
    const size = parent.map(() => 1)
    const find = (x: number): number => (parent[x] === x ? x : find(parent[x]!))
    const frame = (caption: string, active: number[]): Frames[number] => ({
      caption,
      rows: [
        row(t('Участник|Member|구성원'), parent.map((_, index) => index), index => (active.includes(index) ? 'active' : 'idle')),
        row(t('Староста|Leader|대표'), parent.map((_, index) => find(index)), index => (find(index) === index ? 'good' : 'idle')),
        row(t('Групп|Groups|그룹 수'), [new Set(parent.map((_, index) => find(index))).size], () => 'good'),
      ],
    })
    const frames = [frame(t('Сначала каждый сам себе староста, поэтому групп шесть.|At first everyone leads their own group, so there are six groups.|처음에는 각자 자신의 대표라서 그룹이 6개입니다.'), [])]
    for (const [first, second] of [[0, 1], [2, 3], [1, 3], [0, 2]] as const) {
      let [a, b] = [find(first), find(second)]
      if (a === b) {
        frames.push(frame(t(`Соединяем ${first} и ${second}: староста общий (${a}), значит они уже вместе. Так находят лишнее ребро и цикл.|Join ${first} and ${second}: they share leader ${a}, so they are already together. This is how a cycle is detected.|${first}와 ${second}: 대표가 ${a}로 같아 이미 한 그룹입니다. 이렇게 사이클을 찾습니다.`), [first, second]))
        continue
      }
      if (size[a]! < size[b]!) [a, b] = [b, a]
      parent[b] = a
      size[a]! += size[b]!
      frames.push(frame(t(`Соединяем ${first} и ${second}: староста ${b} теперь подчиняется ${a}.|Join ${first} and ${second}: leader ${b} now follows ${a}.|${first}와 ${second} 연결: 대표 ${b}가 이제 ${a}를 따릅니다.`), [first, second]))
    }
    return frames
  },
}

const heapTopK: Pattern = {
  id: 'top-k', topics: ['heap', 'greedy', 'intervals', 'external-sort'], cost: 'O(n·log k) · O(k)',
  name: 'Куча и top-K|Heap and top-K|힙과 top-K',
  when: 'Нужны k лучших из потока, а хранить всё нельзя. Держим k лучших, и новичок соревнуется только с самым слабым.|You need the k best from a stream without storing it all. Keep k winners; a newcomer only fights the weakest one.|전체를 저장하지 않고 스트림에서 상위 k개를 구할 때 씁니다. 새 값은 가장 약한 값과만 비교합니다.',
  code: `def top_k(stream, k):
    heap = []                      # the smallest winner is on top
    for value in stream:
        if len(heap) < k:
            heappush(heap, value)
        elif value > heap[0]:
            heapreplace(heap, value)
    return sorted(heap, reverse=True)`,
  frames(t) {
    const stream = [5, 1, 9, 3, 7, 2, 8]
    const heap: number[] = []
    return stream.map((value, position) => {
      const weakest = heap[0]
      let caption: string
      if (heap.length < 3) {
        heap.push(value)
        caption = t(`Место есть, берём ${value}.|There is room, so keep ${value}.|자리가 있으므로 ${value}을(를) 넣습니다.`)
      } else if (value > weakest!) {
        heap[0] = value
        caption = t(`${value} больше самого слабого победителя ${weakest}, поэтому занимает его место.|${value} beats the weakest winner ${weakest} and takes its place.|${value}이(가) 가장 약한 ${weakest}보다 커서 자리를 차지합니다.`)
      } else {
        caption = t(`${value} не больше ${weakest}, пропускаем. Проверка заняла одно сравнение.|${value} does not beat ${weakest}, skip it. One comparison was enough.|${value}은(는) ${weakest}보다 크지 않아 건너뜁니다. 비교 한 번이면 충분합니다.`)
      }
      heap.sort((a, b) => a - b)
      return { caption, rows: [row(t('Поток|Stream|스트림'), stream, index => (index === position ? 'active' : index < position ? 'muted' : 'idle')), row('top 3', [...heap], index => (heap[index] === value ? 'good' : 'idle'))] }
    })
  },
}

const lru: Pattern = {
  id: 'lru', topics: ['lru', 'linked-list', 'design-data-structure'], cost: 'O(1) · O(k)',
  name: 'LRU-кэш|LRU cache|LRU 캐시',
  when: 'Память ограничена, и надо выбросить то, чем дольше всех не пользовались. Как стопка книг: взял книгу и положил наверх.|Memory is limited and the least recently used item must go. Like a pile of books: whatever you use goes back on top.|메모리가 제한되어 가장 오래 쓰지 않은 항목을 버릴 때 씁니다. 사용한 책을 맨 위에 올려두는 것과 같습니다.',
  code: `class LRU:
    def __init__(self, capacity):
        self.capacity = capacity
        self.items = OrderedDict()

    def get(self, key):
        if key not in self.items:
            return -1
        self.items.move_to_end(key)          # just used
        return self.items[key]

    def put(self, key, value):
        self.items[key] = value
        self.items.move_to_end(key)
        if len(self.items) > self.capacity:
            self.items.popitem(last=False)   # oldest leaves`,
  frames(t) {
    const cache = new Map<string, number>()
    const actions: [string, string, number?][] = [['put', 'A', 1], ['put', 'B', 2], ['put', 'C', 3], ['get', 'A'], ['put', 'D', 4], ['get', 'B']]
    return actions.map(([action, key, value]) => {
      let caption: string
      if (action === 'get') {
        const found = cache.get(key)
        if (found === undefined) {
          caption = t(`${key} уже вытеснен: промах, придётся идти в базу.|${key} was evicted: a miss, so go to the database.|${key}은(는) 이미 밀려났습니다. 미스이므로 DB로 가야 합니다.`)
        } else {
          cache.delete(key)
          cache.set(key, found)
          caption = t(`Читаем ${key}: попадание. Он снова самый свежий и уходит в конец.|Read ${key}: a hit. It becomes the freshest and moves to the end.|${key} 조회: 히트. 가장 최근 항목이 되어 끝으로 이동합니다.`)
        }
      } else {
        cache.delete(key)
        cache.set(key, value!)
        const oldest = cache.keys().next().value!
        if (cache.size > 3) {
          cache.delete(oldest)
          caption = t(`Кладём ${key}, но места только три. Уходит ${oldest}: им не пользовались дольше всех.|Store ${key}, but there is room for three. ${oldest} leaves: it was unused the longest.|${key}을(를) 넣지만 자리는 셋입니다. 가장 오래 쓰지 않은 ${oldest}이(가) 나갑니다.`)
        } else {
          caption = t(`Кладём ${key}. Место ещё есть.|Store ${key}. There is still room.|${key} 저장. 아직 자리가 있습니다.`)
        }
      }
      return { caption, rows: [row(t('Команда|Call|호출'), [action === 'get' ? `get(${key})` : `put(${key}, ${value})`], () => 'active'), row(t('Старые → свежие|Old → fresh|오래됨 → 최신'), [...cache].map(([name, stored]) => `${name}=${stored}`), index => ([...cache.keys()][index] === key ? 'good' : 'idle'))] }
    })
  },
}

const bracketStack: Pattern = {
  id: 'stack', topics: ['stack'], cost: 'O(n) · O(n)',
  name: 'Стек|Stack|스택',
  when: 'Последний открытый элемент закрывается первым: скобки, отмена действий, соседние дубликаты. Как стопка тарелок.|The last opened item closes first: brackets, undo, adjacent duplicates. Like a stack of plates.|마지막에 연 것이 먼저 닫힐 때 씁니다. 괄호, 실행 취소, 인접 중복이 예입니다. 접시 더미와 같습니다.',
  code: `def valid(s):
    pairs = {")": "(", "]": "[", "}": "{"}
    stack = []
    for ch in s:
        if ch in pairs:
            if not stack or stack.pop() != pairs[ch]:
                return False
        else:
            stack.append(ch)
    return not stack`,
  frames(t) {
    const text = [...'{[()]}']
    const pairs: Record<string, string> = { ')': '(', ']': '[', '}': '{' }
    const stack: string[] = []
    return text.map((char, position) => {
      const opening = pairs[char]
      const top = opening ? stack.pop() : (stack.push(char), undefined)
      return {
        caption: opening
          ? t(`Закрывающая ${char} подходит к верхней ${top}: снимаем её. ${stack.length ? '' : 'Стек пуст, скобки верны.'}|${char} matches ${top} on top, so remove it. ${stack.length ? '' : 'The stack is empty: valid.'}|${char}은(는) 맨 위 ${top}과(와) 짝이므로 꺼냅니다. ${stack.length ? '' : '스택이 비어 올바릅니다.'}`)
          : t(`Открывающую ${char} кладём наверх.|Put the opening ${char} on top.|여는 괄호 ${char}을(를) 위에 올립니다.`),
        rows: [row(t('Вход|Input|입력'), text, index => (index === position ? 'active' : index < position ? 'muted' : 'idle')), row(t('Стек|Stack|스택'), [...stack], index => (index === stack.length - 1 ? 'good' : 'idle'))],
      }
    })
  },
}

const dynamic: Pattern = {
  id: 'dp', topics: ['dynamic-programming', 'recursion', 'backtracking'], cost: 'O(S·n) · O(S)',
  name: 'Динамическое программирование|Dynamic programming|동적 계획법',
  when: 'Большая задача собирается из ответов на маленькие, и они повторяются. Решаем каждую один раз и записываем в таблицу.|A big problem is built from smaller ones that repeat. Solve each once and write it in a table.|큰 문제가 반복되는 작은 문제로 이루어질 때 씁니다. 한 번씩만 풀어 표에 적어 둡니다.',
  code: `def fewest_coins(coins, amount):
    best = [0] + [inf] * amount
    for total in range(1, amount + 1):
        for coin in coins:
            if coin <= total:
                best[total] = min(best[total], best[total - coin] + 1)
    return best[amount] if best[amount] < inf else -1`,
  frames(t) {
    const coins = [1, 3, 4]
    const best = [0, ...Array<number>(6).fill(Infinity)]
    const frames: Frames = []
    for (let total = 1; total <= 6; total++) {
      const options = coins.filter(coin => coin <= total)
      const chosen = options.reduce((a, b) => (best[total - b]! < best[total - a]! ? b : a))
      best[total] = best[total - chosen]! + 1
      frames.push({
        caption: t(`Сумма ${total}: берём монету ${chosen}, остаётся ${total - chosen}, а ответ для неё уже в таблице (${best[total - chosen]}). Итого ${best[total]}.|Total ${total}: take coin ${chosen}, leaving ${total - chosen}, already solved in the table (${best[total - chosen]}). Answer: ${best[total]}.|금액 ${total}: 동전 ${chosen}을(를) 쓰면 ${total - chosen}이(가) 남고 답은 이미 표에 있습니다(${best[total - chosen]}). 결과 ${best[total]}.`),
        rows: [
          row(t('Монеты|Coins|동전'), coins, index => (coins[index] === chosen ? 'active' : 'idle')),
          row(t('Сумма|Total|금액'), best.map((_, index) => index), index => (index === total ? 'active' : 'idle')),
          row(t('Меньше всего монет|Fewest coins|최소 동전 수'), best.map(value => (value === Infinity ? '?' : value)), index => (index === total ? 'good' : index === total - chosen ? 'active' : best[index] === Infinity ? 'muted' : 'idle')),
        ],
      })
    }
    return frames
  },
}

const hashing: Pattern = {
  id: 'hashing', topics: ['hashing', 'strings', 'trie', 'parsing'], cost: 'O(n) · O(n)',
  name: 'Хеш-таблица|Hash map|해시 맵',
  when: 'Нужно мгновенно узнать, встречалось ли это раньше, или сложить похожее в одну корзину.|You need to know instantly whether something was seen before, or to put similar things into one bucket.|이전에 나온 적이 있는지 바로 확인하거나 비슷한 것을 한곳에 모을 때 씁니다.',
  code: `def two_sum(nums, target):
    seen = {}                       # value -> position
    for i, value in enumerate(nums):
        if target - value in seen:
            return [seen[target - value], i]
        seen[value] = i
    return []`,
  frames(t) {
    const nums = [8, 3, 11, 5, 6]
    const target = 11
    const seen = new Map<number, number>()
    const frames: Frames = []
    for (const [position, value] of nums.entries()) {
      const need = target - value
      const partner = seen.get(need)
      const found = partner !== undefined
      if (!found) seen.set(value, position)
      frames.push({
        caption: found
          ? t(`Для ${value} нужна пара ${need}. Она уже в таблице, на позиции ${partner}. Готово за один проход.|${value} needs ${need}. It is already in the map at position ${partner}. Done in one pass.|${value}에는 ${need}이(가) 필요합니다. 이미 표의 ${partner}번에 있어 한 번에 끝납니다.`)
          : t(`Для ${value} до ${target} не хватает ${need}. В таблице его нет, поэтому запоминаем ${value}.|${value} needs ${need} to reach ${target}. It is not in the map, so remember ${value}.|${value}은(는) ${target}까지 ${need}이(가) 필요합니다. 표에 없으므로 ${value}을(를) 기억합니다.`),
        rows: [row(t('Числа|Numbers|숫자'), nums, index => (index === partner || (found && index === position) ? 'good' : index === position ? 'active' : index < position ? 'muted' : 'idle')), row(t('Таблица|Map|표'), [...seen].map(([key, at]) => `${key} → ${at}`), index => ([...seen.keys()][index] === need && found ? 'good' : 'idle'))],
      })
      if (found) break
    }
    return frames
  },
}

export const PATTERNS = [slidingWindow, binarySearch, bfs, topological, unionFind, heapTopK, lru, bracketStack, dynamic, hashing]

/** The most specific topic wins: "union-find" beats the generic "graphs". */
export const patternFor = (topics: string[]) =>
  PATTERNS.find(pattern => topics.includes(pattern.topics[0]!)) ?? PATTERNS.find(pattern => topics.some(topic => pattern.topics.includes(topic)))
