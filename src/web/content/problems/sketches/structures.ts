import type { Json } from '../../../code/problem.ts'
import { at, graph, grid, list, note, row, sketch, spans, tree, type Block, type Frame, type Place, type Sketch, type Tone } from '../../../code/sketch.ts'

const ANSWER = 'Ответ|Answer|답', QUEUE = 'Очередь|Queue|큐', HEAP = 'Куча|Heap|힙'
type Values = (number | null)[]
interface Node { value: number; left: Node | null; right: Node | null }
function grow(values: Values): Node | null {
  const nodes = values.map(value => (value === null ? null : { value, left: null, right: null } as Node))
  let next = 1
  for (const node of nodes) if (node) { node.left = nodes[next++] ?? null; node.right = nodes[next++] ?? null }
  return nodes[0] ?? null
}
const tones = (entries: [string | number, Tone][]) => Object.fromEntries(entries) as Record<string, Tone>

export const STRUCTURES: Record<string, Sketch> = {
  'reverse-list': sketch((t, head: number[]) => {
    const D = t('Уже развёрнуто|Reversed already|뒤집은 부분'), L = t('Ещё впереди|Still ahead|남은 부분'), walk: Frame[] = [], done: number[] = []
    for (const [i, value] of head.entries()) {
      const next = head[i + 1], before = done[0]
      done.unshift(value)
      walk.push({
        say: t(`Запоминаем следующий узел (${next ?? 'пусто'}). Стрелку узла ${value} поворачиваем назад, на ${before ?? 'пусто'}. Теперь previous = ${value}, node = ${next ?? 'пусто'}.|Remember the next node (${next ?? 'none'}). Turn the arrow of ${value} back to ${before ?? 'none'}. Now previous = ${value} and node = ${next ?? 'none'}.|다음 노드(${next ?? '없음'})를 기억합니다. ${value}의 화살표를 ${before ?? '없음'}으로 돌립니다. 이제 previous = ${value}, node = ${next ?? '없음'}.`),
        blocks: [list(D, done, j => (j === 0 ? 'active' : 'good'), { 0: 'previous' }), list(L, head.slice(i + 1), undefined, { 0: 'node' })],
      })
    }
    return { one: [list('', [1, 2, 3], j => j === 1 && 'active'), note(t('2 → 1. А как теперь найти 3?|2 → 1. How do we find 3 now?|2 → 1. 이제 3을 어떻게 찾을까요?'))], two: [list('', [1, 2, 3, 4], j => (j === 0 ? 'good' : j === 1 && 'active'), { 0: 'previous', 1: 'node', 2: 'next' })], walk, answer: done }
  }),

  'merge-two-lists': sketch((t, a: number[], b: number[]) => {
    const R = t('Результат|Result|결과'), out: (number | string)[] = ['•'], walk: Frame[] = []
    let i = 0, j = 0
    const show = (say: string) => walk.push({ say, blocks: [list('a', a, k => (k === i ? 'active' : k < i && 'muted')), list('b', b, k => (k === j ? 'active' : k < j && 'muted')), list(R, out, k => k > 0 && 'good')] })
    show(t('Начинаем с лишнего узла •. Смотрим на головы обоих списков.|Start with the extra node •. Look at the heads of both lists.|여분의 노드 •로 시작합니다. 두 리스트의 머리를 봅니다.'))
    while (i < a.length && j < b.length) {
      const [x, y] = [a[i]!, b[j]!], first = x <= y
      out.push(first ? x : y)
      if (first) i++; else j++
      show(t(`Сравнили ${x} и ${y}. Цепляем ${first ? `${x} из a` : `${y} из b`} и двигаем этот список.|Compared ${x} and ${y}. Attach ${first ? `${x} from a` : `${y} from b`} and move that list.|${x}와 ${y}를 비교했습니다. ${first ? `a의 ${x}` : `b의 ${y}`}을(를) 붙이고 그 리스트를 옮깁니다.`))
    }
    const rest = [...a.slice(i), ...b.slice(j)]
    out.push(...rest)
    i = a.length; j = b.length
    show(t(`Один список закончился. Остаток второго (${rest.join(', ')}) цепляем целиком. Возвращаем узел после •.|One list is over. Attach the whole rest of the other (${rest.join(', ')}). Return the node after •.|한 리스트가 끝났습니다. 다른 리스트의 나머지(${rest.join(', ')})를 통째로 붙입니다. • 다음 노드를 반환합니다.`))
    return { one: [list('a', a, k => k === 0 && 'active'), list('b', b, k => k === 0 && 'active')], two: [list(R, ['•', 1, 1], k => k > 0 && 'good', { 0: t('лишний|extra|여분') })], walk, answer: out.slice(1) as number[] }
  }),

  'remove-nth': sketch((t, head: number[], n: number) => {
    const all = ['•', ...head], walk: Frame[] = [], show = (first: number, second: number, say: string, tone?: (j: number) => Tone | false) => walk.push({ say, blocks: [list('', all, tone ?? (j => (j === first || j === second) && 'active'), at({ second, ...(first < all.length ? { first } : {}) }))] })
    let first = 0, second = 0
    show(0, 0, t('Оба бегуна стоят на лишнем узле •.|Both runners stand on the extra node •.|두 포인터가 여분의 노드 •에 있습니다.'))
    first = n
    show(first, second, t(`Первый уходит вперёд на ${n}. Теперь между ними всегда ${n}.|The first goes ${n} ahead. From now on the gap is always ${n}.|첫 번째가 ${n}만큼 앞서갑니다. 이제 간격은 항상 ${n}입니다.`))
    while (first < all.length - 1) { first++; second++; show(first, second, t(`Шагают вместе. Первый на ${all[first]}, второй на ${all[second]}.|They walk together. The first is at ${all[first]}, the second at ${all[second]}.|함께 이동합니다. 첫 번째는 ${all[first]}, 두 번째는 ${all[second]}.`)) }
    const gone = second + 1
    show(first, second, t(`Первый в конце, значит второй стоит прямо перед лишним узлом ${all[gone]}. Стрелку ведём мимо него.|The first is at the end, so the second stands right before the node ${all[gone]}. Its arrow goes past that node.|첫 번째가 끝에 있으므로 두 번째는 지울 노드 ${all[gone]} 바로 앞에 있습니다. 화살표를 건너뛰게 합니다.`), j => (j === gone ? 'bad' : j === second && 'active'))
    return { one: [list('', head, j => j === 3 && 'bad', { 3: '2', 4: '1' })], two: [list('', head, j => (j === 1 || j === 3) && 'active', { 1: 'second', 3: 'first' }), note('3 − 1 = 2')], walk, answer: head.filter((_, index) => index + 1 !== gone) }
  }),

  'merge-intervals': sketch((t, intervals: number[][]) => {
    const I = t('По началу|By the start|시작순'), A = t(ANSWER), sorted = intervals.sort((a, b) => a[0]! - b[0]!), out: number[][] = [], walk: Frame[] = [], end = Math.max(...sorted.map(pair => pair[1]!)) + 1
    for (const [i, [from, to]] of (sorted as [number, number][]).entries()) {
      const last = out.at(-1), join = last !== undefined && from <= last[1]!, had = last?.[1]
      if (join) last![1] = Math.max(last![1]!, to); else out.push([from, to])
      walk.push({
        say: join ? t(`[${from}, ${to}] начинается в ${from}, а последний конец ${had}. Пересекаются: растягиваем конец до ${last![1]}.|[${from}, ${to}] starts at ${from}, the last end is ${had}. They overlap: extend the end to ${last![1]}.|[${from}, ${to}]는 ${from}에 시작하고 마지막 끝은 ${had}. 겹치므로 끝을 ${last![1]}까지 늘립니다.`)
          : t(`[${from}, ${to}] ${last ? `начинается в ${from}, это позже конца ${had}` : 'первый'}. Кладём в ответ отдельно.|[${from}, ${to}] ${last ? `starts at ${from}, after the end ${had}` : 'is the first one'}. It goes into the answer on its own.|[${from}, ${to}] ${last ? `는 끝 ${had}보다 늦은 ${from}에 시작합니다` : '는 첫 번째입니다'}. 답에 따로 넣습니다.`),
        blocks: [spans(I, end, sorted, j => (j === i ? 'active' : j < i && 'muted')), spans(A, end, out.map(pair => [...pair]), j => j === out.length - 1 && 'good')],
      })
    }
    return { one: [spans(t('Как дано|As given|주어진 순서'), 19, [[8, 10], [1, 3], [15, 18], [2, 6]]), spans(I, 19, [[1, 3], [2, 6], [8, 10], [15, 18]], () => 'good')], two: [spans('', 19, [[1, 3], [2, 6]], () => 'active', 2), note('2 ≤ 3')], walk, answer: out }
  }),

  'meeting-rooms': sketch((t, meetings: number[][]) => {
    const M = t('Встречи|Meetings|회의'), sorted = meetings.sort((a, b) => a[0]! - b[0]!), ends: number[] = [], walk: Frame[] = [], last = Math.max(...sorted.map(pair => pair[1]!))
    let most = 0
    for (const [i, [from, to]] of (sorted as [number, number][]).entries()) {
      const free = ends.length && ends[0]! <= from ? ends.shift()! : null, earliest = ends[0]
      ends.push(to); ends.sort((a, b) => a - b)
      most = Math.max(most, ends.length)
      walk.push({
        say: free !== null ? t(`В ${from} начинается встреча до ${to}. Комната освободилась в ${free}, занимаем её снова. Комнат занято: ${ends.length}.|At ${from} a meeting until ${to} begins. A room became free at ${free}, so take it again. Rooms in use: ${ends.length}.|${from}에 ${to}까지의 회의가 시작됩니다. ${free}에 비는 방이 있으므로 다시 씁니다. 사용 중인 방: ${ends.length}.`)
          : t(`В ${from} начинается встреча до ${to}. ${earliest === undefined ? 'Комнат ещё нет' : `Раньше всех освободится комната в ${earliest}, это поздно`}. Нужна новая. Комнат занято: ${ends.length}.|At ${from} a meeting until ${to} begins. ${earliest === undefined ? 'There are no rooms yet' : `The first room becomes free at ${earliest}, too late`}. A new one is needed. Rooms in use: ${ends.length}.|${from}에 ${to}까지의 회의가 시작됩니다. ${earliest === undefined ? '아직 방이 없습니다' : `가장 빨리 비는 방은 ${earliest}로 너무 늦습니다`}. 새 방이 필요합니다. 사용 중인 방: ${ends.length}.`),
        blocks: [spans(M, last, sorted, j => (j === i ? 'active' : sorted[j]![0]! < from && sorted[j]![1]! > from ? 'good' : j < i && 'muted'), from), row(t('Когда освободятся|When they become free|비는 시각'), [...ends], j => j === 0 && 'active'), row(t('Больше всего комнат|Most rooms|최대 방 수'), [most], () => 'good')],
      })
    }
    return { one: [spans(M, 30, [[0, 30], [5, 10], [15, 20]], j => j < 2 && 'active', 7)], two: [spans(M, 30, [[0, 30], [5, 10], [15, 20]], j => (j === 1 ? 'good' : j === 2 && 'active'), 15), note('10 ≤ 15')], walk, answer: most }
  }),

  'top-k-frequent': sketch((t, nums: number[], k: number) => {
    const N = t('Числа|Numbers|숫자'), C = t('Число × раз|Number × times|숫자 × 횟수'), counts = new Map<number, number>(), walk: Frame[] = [], answer: number[] = []
    for (const num of nums) counts.set(num, (counts.get(num) ?? 0) + 1)
    const buckets = nums.map(() => [] as number[])
    for (const [num, times] of counts) buckets[times - 1]!.push(num)
    const top = Math.max(...counts.values()), rows = (now?: number) => Array.from({ length: top }, (_, index) => top - index).map(times => row(t(`Корзина ${times}|Bucket ${times}|버킷 ${times}`), buckets[times - 1]!, () => (times === now ? 'active' : now !== undefined && times > now && 'good')))
    walk.push({ say: t('Считаем, сколько раз встретилось каждое число.|Count how often every number occurs.|각 숫자가 몇 번 나오는지 셉니다.'), blocks: [row(N, nums), row(C, [...counts].map(pair => pair.join(' × ')), () => 'active')] })
    walk.push({ say: t('Кладём число в корзину с номером «сколько раз». Чаще, чем длина массива, число встретиться не может, поэтому корзин хватает.|Put each number into the bucket of its count. No number occurs more often than the array is long, so there are enough buckets.|숫자를 횟수에 해당하는 버킷에 넣습니다. 배열 길이보다 많이 나올 수 없으므로 버킷은 충분합니다.'), blocks: rows() })
    for (let times = top; times > 0 && answer.length < k; times--) {
      const taken = buckets[times - 1]!.slice(0, k - answer.length)
      if (!taken.length) continue
      answer.push(...taken)
      walk.push({ say: t(`Идём с самой большой корзины. Из корзины ${times} берём ${taken.join(', ')}. Набрано ${answer.length} из ${k}.|Go from the largest bucket down. Take ${taken.join(', ')} from bucket ${times}. We have ${answer.length} of ${k}.|가장 큰 버킷부터 내려옵니다. 버킷 ${times}에서 ${taken.join(', ')}. ${k}개 중 ${answer.length}개.`), blocks: [...rows(times), row(t(ANSWER), [...answer], () => 'good')] })
    }
    return { one: [row(N, nums), row(C, ['1 × 3', '2 × 2', '3 × 1'], () => 'active')], two: [row(C, ['1 × 3', '2 × 2', '3 × 1'], j => (j < 2 ? 'good' : 'muted')), note('k = 2')], walk, answer }
  }),

  'k-closest': sketch((t, points: number[][], k: number) => {
    const name = (point: number[]) => `${point[0]}, ${point[1]}`, far = (point: number[]) => point[0]! ** 2 + point[1]! ** 2, squares = (point: number[]) => point.map(value => `${value < 0 ? `(${value})` : value}²`).join(' + '), walk: Frame[] = [], heap: number[][] = []
    const places: Place[] = [['0, 0', 34, 78], ...points.map(point => [name(point), 34 + point[0]! * 11, 78 - point[1]! * 17] as Place)]
    const map = (tone: Record<string, Tone>, upTo = points.length) => graph(places, points.slice(0, upTo).map(point => ['0, 0', name(point), far(point), tone[name(point)]] as const), { '0, 0': 'muted', ...tone }, {}, false)
    for (const [i, point] of points.entries()) {
      heap.push(point); heap.sort((a, b) => far(b) - far(a))
      const out = heap.length > k ? heap.shift()! : null
      walk.push({
        say: t(`Точка (${name(point)}): ${squares(point)} = ${far(point)}. ${out ? `Точек стало ${k + 1}, самая дальняя (${name(out)}) уходит` : `В куче есть место, их там ${heap.length} из ${k}`}.|Point (${name(point)}): ${squares(point)} = ${far(point)}. ${out ? `There are ${k + 1} points now, so the farthest (${name(out)}) leaves` : `There is room in the heap: ${heap.length} of ${k}`}.|점 (${name(point)}): ${squares(point)} = ${far(point)}. ${out ? `${k + 1}개가 되었으므로 가장 먼 (${name(out)})가 나갑니다` : `힙에 자리가 있습니다: ${k}개 중 ${heap.length}개`}.`),
        blocks: [map({ ...tones(heap.map(entry => [name(entry), 'good'])), ...(out ? { [name(out)]: 'bad' as const } : {}) }, i + 1), row(t(HEAP), heap.map(entry => `${name(entry)} → ${far(entry)}`), j => j === 0 && 'active', { 0: t('дальняя|farthest|가장 먼') })],
      })
    }
    return { one: [map({}), note('18 < 20 < 26')], two: [row(t('По расстоянию|By distance|거리순'), [...points].sort((a, b) => far(a) - far(b)).map(point => `${name(point)} → ${far(point)}`), j => (j < k ? 'good' : 'muted'))], walk, answer: heap }
  }, 1),

  'tree-diameter': sketch((t, values: Values) => {
    const depth: Record<string, string> = {}, walk: Frame[] = [], name = t('глубина|depth|깊이')
    let best = 0
    const visit = (node: Node | null): number => {
      if (!node) return 0
      const left = visit(node.left), right = visit(node.right)
      best = Math.max(best, left + right)
      depth[node.value] = `${name} ${Math.max(left, right) + 1}`
      walk.push({ say: t(`Узел ${node.value}: слева глубина ${left}, справа ${right}. Путь через него: ${left} + ${right} = ${left + right}. Лучший ${best}. Наверх отдаём глубину ${Math.max(left, right) + 1}.|Node ${node.value}: depth ${left} on the left, ${right} on the right. The path through it: ${left} + ${right} = ${left + right}. The best is ${best}. It returns depth ${Math.max(left, right) + 1}.|노드 ${node.value}: 왼쪽 깊이 ${left}, 오른쪽 깊이 ${right}. 이 노드를 지나는 경로: ${left} + ${right} = ${left + right}. 최댓값 ${best}. 위로 깊이 ${Math.max(left, right) + 1}을 반환합니다.`), blocks: [tree(values, { ...tones(Object.keys(depth).map(key => [key, 'good'])), [node.value]: 'active' }, { ...depth })] })
      return Math.max(left, right) + 1
    }
    visit(grow(values))
    return { one: [tree(values, { 4: 'good', 2: 'active', 5: 'good' }), note('1 + 1 = 2')], two: [tree(values, { 1: 'active' }, { 2: `${name} 2`, 3: `${name} 1` }), note('2 + 1 = 3')], walk, answer: best }
  }),

  'level-order': sketch((t, values: Values) => {
    const Q = t(QUEUE), walk: Frame[] = [], answer: number[][] = [], levels: Record<string, Tone> = {}
    let queue = [grow(values)].filter(node => node !== null)
    while (queue.length) {
      const now = queue.map(node => node.value), next = queue.flatMap(node => [node.left, node.right]).filter(node => node !== null)
      answer.push(now)
      walk.push({
        say: t(`В очереди узлов: ${now.length}. Это ровно один уровень: ${now.join(', ')}. Берём их и ставим в очередь детей: ${next.map(node => node.value).join(', ') || 'никого'}.|Nodes in the queue: ${now.length}. That is exactly one level: ${now.join(', ')}. Take them and queue their children: ${next.map(node => node.value).join(', ') || 'none'}.|큐에 노드 ${now.length}개, 정확히 한 레벨입니다: ${now.join(', ')}. 꺼내고 자식을 넣습니다: ${next.map(node => node.value).join(', ') || '없음'}.`),
        blocks: [tree(values, { ...levels, ...tones(now.map(value => [value, 'active'])) }), row(Q, next.map(node => node.value)), row(t(ANSWER), answer.map(level => level.join(', ')), j => j === answer.length - 1 && 'good')],
      })
      for (const value of now) levels[value] = 'muted'
      queue = next
    }
    return { one: [tree(values, { 3: 'active', 9: 'good', 20: 'good' }, { 3: '0', 9: '1', 20: '1', 15: '2', 7: '2' })], two: [tree(values, { 3: 'muted', 9: 'active', 20: 'active' }), row(Q, [9, 20], () => 'active')], walk, answer }
  }),

  'validate-bst': sketch((t, values: Values) => {
    const walk: Frame[] = [], good: [number, Tone][] = [], limits: Record<string, string> = {}, words = (low: number, high: number) => `${low === -Infinity ? '−∞' : low} … ${high === Infinity ? '+∞' : high}`
    const visit = (node: Node | null, low: number, high: number): boolean => {
      if (!node) return true
      const ok = low < node.value && node.value < high
      limits[node.value] = words(low, high)
      walk.push({
        say: ok ? t(`${node.value} должно лежать между ${words(low, high)}. Верно. Влево передаём верхнюю границу ${node.value}, вправо нижнюю.|${node.value} has to lie between ${words(low, high)}. It does. To the left ${node.value} becomes the upper limit, to the right the lower one.|${node.value}은 ${words(low, high)} 사이여야 합니다. 맞습니다. 왼쪽에는 상한으로, 오른쪽에는 하한으로 ${node.value}을 넘깁니다.`)
          : t(`${node.value} должно лежать между ${words(low, high)}, а это не так. Дерево не поисковое, ответ «нет».|${node.value} has to lie between ${words(low, high)}, and it does not. This is no search tree: the answer is “no.”|${node.value}은 ${words(low, high)} 사이여야 하는데 아닙니다. 탐색 트리가 아니므로 답은 “아니요”.`),
        blocks: [tree(values, { ...tones(good), [node.value]: ok ? 'active' : 'bad' }, { ...limits })],
      })
      good.push([node.value, 'good'])
      return ok && visit(node.left, low, node.value) && visit(node.right, node.value, high)
    }
    const answer = visit(grow(values), -Infinity, Infinity)
    return { one: [tree(values, { 3: 'bad', 5: 'active' }), note(t('3 < 5, но стоит справа от 5|3 < 5, but it is to the right of 5|3 < 5인데 5의 오른쪽에 있음'))], two: [tree(values, { 5: 'active', 6: 'good', 3: 'bad' }, { 6: '> 5', 3: '> 5, < 6' })], walk, answer }
  }, 2),

  'lowest-common-ancestor': sketch((t, values: Values, p: number, q: number) => {
    const walk: Frame[] = [], state: Record<string, Tone> = {}, under: Record<string, string> = {}
    const visit = (node: Node | null): number | null => {
      if (!node) return null
      const isOne = node.value === p || node.value === q, left = isOne ? null : visit(node.left), right = isOne ? null : visit(node.right), both = left !== null && right !== null
      const result = isOne || both ? node.value : left ?? right
      under[node.value] = result === null ? '–' : `↑ ${result}`
      walk.push({
        say: isOne ? t(`${node.value}: это одно из искомых. Отдаём его наверх, глубже не идём.|${node.value} is one of the two. Return it; there is no need to go deeper.|${node.value}은 찾는 값 중 하나입니다. 위로 반환하고 더 내려가지 않습니다.`)
          : both ? t(`${node.value}: слева пришло ${left}, справа ${right}. Оба нашлись по разные стороны, значит этот узел и есть ответ.|${node.value}: ${left} came from the left and ${right} from the right. They are on different sides, so this node is the answer.|${node.value}: 왼쪽에서 ${left}, 오른쪽에서 ${right}이 왔습니다. 양쪽에서 하나씩 찾았으므로 이 노드가 답입니다.`)
            : result === null ? t(`${node.value}: ни слева, ни справа ничего. Отдаём «пусто».|${node.value}: nothing on the left, nothing on the right. Return “nothing.”|${node.value}: 왼쪽에도 오른쪽에도 없습니다. “없음”을 반환합니다.`)
              : t(`${node.value}: нашлось только с одной стороны. Передаём находку (${result}) выше.|${node.value}: only one side found something. Pass it up (${result}).|${node.value}: 한쪽에서만 찾았습니다. 찾은 값(${result})을 위로 넘깁니다.`),
        blocks: [tree(values, { ...state, [p]: 'good', [q]: 'good', [node.value]: 'active' }, { ...under })],
      })
      state[node.value] = result === null ? 'muted' : 'good'
      return result
    }
    const answer = visit(grow(values))
    return { one: [tree(values, { 5: 'active', 6: 'good', 7: 'good' }), note('p = 7, q = 6')], two: [tree(values, { 5: 'active', 6: 'good', 2: 'good', 7: 'good' }, { 6: '↑ 6', 2: '↑ 7' })], walk, answer: answer! }
  }, 2),

  'number-of-islands': sketch((t, map: number[][]) => {
    const cells = map.map(line => [...line]), owner = map.map(line => line.map(() => 0)), walk: Frame[] = []
    let islands = 0
    const show = (say: string, r: number, c: number, whole: boolean) => { const marks = owner.map(line => [...line]), now = islands; walk.push({ say, blocks: [grid(map, (y, x) => (y === r && x === c ? 'active' : marks[y]![x] === now && whole ? 'good' : marks[y]![x] ? 'muted' : false)), row(t('Островов|Islands|섬'), [islands], () => 'good')] }) }
    for (const [r, line] of cells.entries()) for (const [c, value] of line.entries()) {
      if (!value) continue
      islands++
      show(t(`Клетка (${r}, ${c}): новая суша. Это остров номер ${islands}.|Cell (${r}, ${c}): new land. This is island number ${islands}.|칸 (${r}, ${c}): 새로운 땅입니다. ${islands}번째 섬입니다.`), r, c, false)
      const stack: [number, number][] = [[r, c]]
      let size = 0
      cells[r]![c] = 0
      while (stack.length) {
        const [y, x] = stack.pop()!
        owner[y]![x] = islands; size++
        for (const [a, b] of [[y + 1, x], [y - 1, x], [y, x + 1], [y, x - 1]] as [number, number][]) if (cells[a]?.[b]) { cells[a][b] = 0; stack.push([a, b]) }
      }
      show(t(`Обходим весь остров по соседям и помечаем его клетки: ${size}. Больше они сушей не считаются.|Walk the whole island through the neighbours and mark its cells: ${size}. They no longer count as land.|이웃을 따라 섬 전체를 돌며 칸 ${size}개를 표시합니다. 이제 땅으로 세지 않습니다.`), r, c, true)
    }
    return { one: [grid(map, (r, c) => (r === 2 && c === 2 ? 'active' : r < 2 && c < 2 && 'good'))], two: [grid(map, (r, c) => (r === 0 && c === 0 ? 'active' : r < 2 && c < 2 && 'good')), note(t('4 клетки, 1 остров|4 cells, 1 island|칸 4개, 섬 1개'))], walk, answer: islands }
  }),

  'rotting-oranges': sketch((t, start: number[][]) => {
    const cells = start.map(line => [...line]), walk: Frame[] = [], F = t('Свежих|Fresh|신선한 것')
    let rotten: [number, number][] = [], fresh = 0, minutes = 0
    for (const [r, line] of cells.entries()) for (const [c, value] of line.entries()) { if (value === 2) rotten.push([r, c]); if (value === 1) fresh++ }
    const tone = (now: [number, number][]) => { const copy = cells.map(line => [...line]); return grid(copy, (r, c) => (now.some(([y, x]) => y === r && x === c) ? 'active' : copy[r]![c] === 2 ? 'bad' : copy[r]![c] === 1 ? 'good' : 'muted')) }
    walk.push({ say: t(`Ставим в очередь все гнилые сразу, их ${rotten.length}. Свежих ${fresh}.|Queue all rotten ones at once: ${rotten.length}. Fresh ones: ${fresh}.|썩은 것을 모두 한꺼번에 큐에 넣습니다: ${rotten.length}개. 신선한 것: ${fresh}개.`), blocks: [tone(rotten), row(F, [fresh])] })
    while (rotten.length && fresh) {
      const next: [number, number][] = []
      for (const [r, c] of rotten) for (const [y, x] of [[r + 1, c], [r - 1, c], [r, c + 1], [r, c - 1]] as [number, number][]) if (cells[y]?.[x] === 1) { cells[y][x] = 2; fresh--; next.push([y, x]) }
      minutes++
      walk.push({ say: t(`Минута ${minutes}: портятся соседи, новых ${next.length}. Свежих осталось ${fresh}.|Minute ${minutes}: the neighbours rot, ${next.length} new. ${fresh} fresh left.|${minutes}분: 이웃이 썩습니다. 새로 ${next.length}개. 남은 신선한 것 ${fresh}개.`), blocks: [tone(next), row(F, [fresh])] })
      rotten = next
    }
    return { one: [grid([[2, 1, 1], [1, 1, 0], [0, 1, 2]], (r, c) => ((r === 0 && c === 0) || (r === 2 && c === 2) ? 'bad' : (r === 0 && c === 1) || (r === 1 && c === 0) || (r === 2 && c === 1) ? 'active' : false))], two: [row(t(QUEUE), ['0, 0', '2, 2'], () => 'bad'), note(t('один круг = одна минута|one round = one minute|한 라운드 = 1분'))], walk, answer: fresh ? -1 : minutes }
  }),

  'course-schedule': sketch((t, courses: number, needs: number[][]) => {
    const places: Place[] = [['0', 4, 50], ['1', 50, 6], ['2', 50, 94], ['3', 96, 50]], edges = needs.map(([to, from]) => [from!, to!] as const), left = Array.from({ length: courses }, () => 0), walk: Frame[] = [], order: number[] = []
    for (const [to] of needs) left[to!]!++
    const waits = () => Object.fromEntries(left.map((count, course) => [course, t(`ждёт ${count}|needs ${count}|선수 ${count}`)]))
    const queue = left.flatMap((count, course) => (count ? [] : [course]))
    const first = waits()
    while (queue.length) {
      const course = queue.shift()!, opened: number[] = []
      order.push(course)
      for (const [from, to] of edges) if (from === course && --left[to]! === 0) { queue.push(to); opened.push(to) }
      walk.push({
        say: t(`Проходим курс ${course}. У зависящих от него счётчик падает на 1. ${opened.length ? `Теперь ничего не ждут: ${opened.join(', ')}, ставим в очередь` : 'Новых свободных курсов нет'}.|Take course ${course}. The counters of those that depend on it drop by 1. ${opened.length ? `Nothing is missing any more for ${opened.join(', ')}: queue them` : 'No new course is free'}.|과목 ${course}을 듣습니다. 의존하는 과목의 카운터가 1 줄어듭니다. ${opened.length ? `이제 들을 수 있는 과목: ${opened.join(', ')}. 큐에 넣습니다` : '새로 열린 과목은 없습니다'}.`),
        blocks: [graph(places, edges.map(([from, to]) => [from, to, '', from === course ? 'active' : order.includes(from) && 'muted'] as const), { ...tones(order.map(done => [done, 'good'])), ...tones(queue.map(open => [open, 'idle'])), [course]: 'active' }, waits()), row(t('Пройдено|Taken|이수'), [...order], () => 'good')],
      })
    }
    return { one: [graph([['A', 25, 0], ['B', 75, 0]], [['A', 'B', '', 'bad'], ['B', 'A', '', 'bad']], { A: 'bad', B: 'bad' })], two: [graph(places, edges, { 0: 'good' }, first)], walk, answer: order.length === courses }
  }, 2),

  'network-delay': sketch((t, times: number[][], n: number, start: number) => {
    const places: Place[] = [['1', 4, 60], ['3', 50, 0], ['2', 96, 60]], done = new Map<number, number>(), known: Record<string, string> = { [start]: '0' }, walk: Frame[] = [], heap: [number, number][] = [[0, start]]
    const edges = (from?: number) => times.map(([a, b, ms]) => [a!, b!, ms!, a === from ? 'active' as const : false] as const)
    while (heap.length) {
      heap.sort((a, b) => a[0] - b[0])
      const [time, server] = heap.shift()!, again = done.has(server)
      if (!again) { done.set(server, time); known[server] = `${time}`; for (const [a, b, ms] of times) if (a === server && !done.has(b!)) heap.push([time + ms!, b!]) }
      heap.sort((a, b) => a[0] - b[0])
      walk.push({
        say: again ? t(`Из кучи вышло (${time}, сервер ${server}), но он уже получил сигнал за ${done.get(server)}. Пропускаем.|(${time}, server ${server}) leaves the heap, but that server got the signal at ${done.get(server)} already. Skip it.|힙에서 (${time}, 서버 ${server})가 나왔지만 이미 ${done.get(server)}에 신호를 받았습니다. 건너뜁니다.`)
          : t(`Самое раннее в куче: сервер ${server}, время ${time}. Раньше уже не будет, фиксируем. Соседей кладём в кучу.|The earliest in the heap: server ${server} at ${time}. It cannot get better, so it is final. Its neighbours go into the heap.|힙에서 가장 이른 것: 서버 ${server}, 시간 ${time}. 더 빨라질 수 없으므로 확정합니다. 이웃을 힙에 넣습니다.`),
        blocks: [graph(places, edges(again ? undefined : server), { ...tones([...done.keys()].map(id => [id, 'good'])), [server]: again ? 'muted' : 'active' }, Object.fromEntries([...done].map(([id, ms]) => [id, String(ms)]))), row(t('Куча: время, сервер|Heap: time, server|힙: 시간, 서버'), heap.map(pair => pair.join(', ')), j => j === 0 && 'active')],
      })
    }
    return { one: [graph(places, times.map(([a, b, ms]) => [a!, b!, ms!, ms === 5 ? 'bad' : 'good'] as const)), note('1 + 1 < 5')], two: [graph(places, edges(1), { 1: 'good', 3: 'active' }, { 1: '0', 3: '1', 2: '5?' })], walk, answer: done.size === n ? Math.max(...done.values()) : -1 }
  }, 3),

  'word-ladder': sketch((t, begin: string, end: string, words: string[]) => {
    const places: Place[] = [['hit', 3, 50], ['hot', 26, 50], ['dot', 50, 6], ['lot', 50, 94], ['dog', 75, 6], ['log', 75, 94], ['cog', 97, 50]], all = places.map(([word]) => word), near = (a: string, b: string) => [...a].filter((letter, i) => letter !== b[i]).length === 1
    const edges = all.flatMap((a, i) => all.slice(i + 1).filter(b => near(a, b)).map(b => [a, b] as const)), left = new Set(words), seen: string[] = [], walk: Frame[] = []
    const map = (now: string[]) => graph(places, edges, { ...tones(seen.map(word => [word, 'good'])), ...tones(now.map(word => [word, 'active'])) }, {}, false)
    let round = [begin], length = 1
    walk.push({ say: t(`Начинаем со слова ${begin}. Длина цепочки 1.|Start with ${begin}. The chain has length 1.|${begin}에서 시작합니다. 사슬의 길이는 1.`), blocks: [map(round)] })
    while (round.length && !round.includes(end)) {
      seen.push(...round)
      const next = [...left].filter(word => round.some(from => near(from, word)))
      for (const word of next) left.delete(word)
      round = next; length++
      walk.push({ say: t(`Круг ${length}: в одну букву отсюда можно попасть в ${round.join(', ') || 'никуда'}. ${round.includes(end) ? `Дошли до ${end}, в цепочке слов: ${length}` : 'Вычёркиваем их из списка, чтобы не вернуться'}.|Round ${length}: one letter away we find ${round.join(', ') || 'nothing'}. ${round.includes(end) ? `We have reached ${end}; the chain has ${length} words` : 'Remove them from the list so that we do not come back'}.|라운드 ${length}: 한 글자 차이로 갈 수 있는 단어 ${round.join(', ') || '없음'}. ${round.includes(end) ? `${end}에 도착했습니다. 단어 수: ${length}` : '다시 돌아오지 않도록 목록에서 지웁니다'}.`), blocks: [map(round)] })
    }
    return { one: [graph(places, edges, { hit: 'active', cog: 'good' }, {}, false)], two: [row('hit', ['?it', 'h?t', 'hi?'], j => j === 1 && 'active'), row('h?t', ['hat', 'hbt', '…', 'hot', '…'], j => j === 3 && 'good')], walk, answer: round.includes(end) ? length : 0 }
  }),

  'lru-cache': sketch((t, ...calls: Json[][]) => {
    const O = t('От старой к новой|From oldest to newest|오래된 것 → 최근'), capacity = calls[0]![1] as number, store = new Map<number, number>(), walk: Frame[] = [], answer: Json[] = [null], show = (say: string, tone: (key: number) => Tone | false | undefined) => { const pairs = [...store]; walk.push({ say, blocks: [list(O, pairs.map(([key, value]) => `${key}: ${value}`), j => tone(pairs[j]![0]))] }) }
    for (const [name, key, value] of calls.slice(1) as [string, number, number][]) {
      if (name === 'get') {
        const had = store.get(key)
        if (had !== undefined) { store.delete(key); store.set(key, had) }
        answer.push(had ?? -1)
        show(had === undefined ? t(`get(${key}): такой записи нет, ответ −1.|get(${key}): there is no such record, the answer is −1.|get(${key}): 없는 항목이므로 답은 −1.`) : t(`get(${key}) = ${had}. Записью воспользовались, она переезжает в конец как самая свежая.|get(${key}) = ${had}. The record was used, so it moves to the end as the newest.|get(${key}) = ${had}. 사용했으므로 가장 최근 항목으로 끝에 옮깁니다.`), k => k === key && 'active')
        continue
      }
      store.delete(key)
      const oldest = store.size >= capacity ? [...store.keys()][0]! : null
      if (oldest !== null) store.delete(oldest)
      store.set(key, value); answer.push(null)
      show(oldest === null ? t(`put(${key}, ${value}): место есть, кладём в конец.|put(${key}, ${value}): there is room, it goes to the end.|put(${key}, ${value}): 자리가 있으므로 끝에 넣습니다.`) : t(`put(${key}, ${value}): кэш полон. Выбрасываем первую, самую старую запись (${oldest}), новую кладём в конец.|put(${key}, ${value}): the cache is full. The first, oldest record (${oldest}) goes; the new one is added at the end.|put(${key}, ${value}): 캐시가 가득 찼습니다. 맨 앞의 가장 오래된 항목(${oldest})을 버리고 새 항목을 끝에 넣습니다.`), k => k === key && 'good')
    }
    return { one: [row(t('Хеш-таблица|Hash map|해시 맵'), ['1 → 1', '2 → 2', '3 → 3']), note(t('Кто самый старый? Неизвестно|Which is the oldest? Unknown|가장 오래된 것은? 알 수 없음'))], two: [list(O, ['1: 1', '2: 2', '3: 3'], j => j === 1 && 'active'), list(t('После get(2)|After get(2)|get(2) 이후'), ['1: 1', '3: 3', '2: 2'], j => j === 2 && 'good')], walk, answer }
  }),

  'rate-limiter': sketch((t, ...calls: Json[][]) => {
    const [, limit, window] = calls[0] as [string, number, number], times = new Map<string, number[]>(), walk: Frame[] = [], answer: Json[] = [null], end = Math.max(...calls.slice(1).map(call => call[2] as number)) + 1
    for (const [, user, now] of calls.slice(1) as [string, string, number][]) {
      const queue = times.get(user) ?? [], old = queue.filter(time => time <= now - window), kept = queue.filter(time => time > now - window), ok = kept.length < limit
      if (ok) kept.push(now)
      times.set(user, kept); answer.push(ok)
      walk.push({
        say: t(`${user}, секунда ${now}. ${old.length ? `Из окна вышло: ${old.join(', ')}. ` : ''}${ok ? `В окне ${kept.length - 1} из ${limit}, пропускаем и записываем ${now}` : `В окне уже ${limit}, отказ. Отказ не записываем`}.|${user}, second ${now}. ${old.length ? `Left the window: ${old.join(', ')}. ` : ''}${ok ? `${kept.length - 1} of ${limit} in the window: allow it and store ${now}` : `There are ${limit} in the window already: reject. A rejection is not stored`}.|${user}, ${now}초. ${old.length ? `창에서 나간 것: ${old.join(', ')}. ` : ''}${ok ? `창 안에 ${limit}개 중 ${kept.length - 1}개: 허용하고 ${now}를 저장합니다` : `창 안에 이미 ${limit}개이므로 거절합니다. 거절은 저장하지 않습니다`}.`),
        blocks: [spans(t('Окно|Window|창'), end, [[Math.max(0, now - window), now]], () => (ok ? 'good' : 'bad')), ...[...times].map(([name, list]) => row(name, [...list], j => name === user && ok && j === list.length - 1 && 'active'))],
      })
    }
    return { one: [spans(t('Окно 10 с|Window of 10 s|10초 창'), 13, [[1, 11]], () => 'active', 11), row('ann', [1, 2], () => 'good')], two: [row('ann', [1, 2, 11], j => (j === 0 ? 'muted' : j === 2 && 'active'), { 0: t('уходит|leaves|나감'), 2: t('приходит|arrives|들어옴') })], walk, answer }
  }),

  'min-stack': sketch((t, ...calls: Json[][]) => {
    const V = t('Значение|Value|값'), M = t('Минимум на тот момент|Minimum at that moment|그때의 최솟값'), stack: [number, number][] = [], walk: Frame[] = [], answer: Json[] = [null]
    const rows = (tone: Tone, which: 'value' | 'min' | 'both'): Block[] => [row(V, stack.map(([value]) => value), j => j === stack.length - 1 && which !== 'min' && tone), row(M, stack.map(([, min]) => min), j => j === stack.length - 1 && which !== 'value' && tone)]
    for (const [name, value] of calls.slice(1) as [string, number][]) {
      if (name === 'push') {
        const min = Math.min(value, stack.at(-1)?.[1] ?? Infinity)
        stack.push([value, min]); answer.push(null)
        walk.push({ say: t(`push(${value}): рядом со значением кладём минимум на этот момент, ${min}.|push(${value}): next to the value store the minimum at this moment, ${min}.|push(${value}): 값 옆에 이 순간의 최솟값 ${min}을 함께 넣습니다.`), blocks: rows('active', 'both') })
      } else if (name === 'pop') {
        const [gone] = stack.pop()!
        answer.push(null)
        walk.push({ say: t(`pop: ушло ${gone} вместе со своим минимумом. Прежний минимум ${stack.at(-1)?.[1]} уже лежит сверху, искать его не надо.|pop: ${gone} is gone together with its minimum. The old minimum ${stack.at(-1)?.[1]} is on top already, no search needed.|pop: ${gone}이 자신의 최솟값과 함께 나갔습니다. 이전 최솟값 ${stack.at(-1)?.[1]}이 이미 맨 위에 있어 찾을 필요가 없습니다.`), blocks: rows('good', 'min') })
      } else {
        const got = stack.at(-1)![name === 'top' ? 0 : 1]
        answer.push(got)
        walk.push({ say: t(`${name}: смотрим на верхнюю пару, ответ ${got}.|${name}: look at the top pair, the answer is ${got}.|${name}: 맨 위의 쌍을 봅니다. 답은 ${got}.`), blocks: rows('good', name === 'top' ? 'value' : 'min') })
      }
    }
    return { one: [row(V, [-2, 0, -3], j => j === 2 && 'bad'), note(t('Минимум −3 ушёл. Какой теперь?|The minimum −3 is gone. Which is it now?|최솟값 −3이 나갔습니다. 이제는?'))], two: [row(V, [-2, 0, -3]), row(M, [-2, -2, -3], () => 'good')], walk, answer }
  }),

  trie: sketch((t, ...calls: Json[][]) => {
    const T = t('Дерево букв|Tree of letters|글자 트리'), ends = t('слово|word|단어'), words = new Set<string>(), walk: Frame[] = [], answer: Json[] = [null], chain = 'apple'
    const show = (say: string, upTo: number, tone: Tone) => { const longest = Math.max(0, ...[...words].map(word => word.length)); walk.push({ say, blocks: [list(T, chain.slice(0, longest), j => j < upTo && tone, Object.fromEntries([...words].map(word => [word.length - 1, ends])))] }) }
    for (const [name, word] of calls.slice(1) as [string, string][]) {
      const longest = Math.max(0, ...[...words].map(entry => entry.length)), path = chain.slice(0, longest).startsWith(word)
      if (name === 'insert') {
        words.add(word); answer.push(null)
        show(path ? t(`insert ${word}: буквы уже есть. Новых узлов нет, только метка «слово» на последней букве.|insert ${word}: the letters are there already. No new nodes, only the mark “word” on the last letter.|insert ${word}: 글자가 이미 있습니다. 새 노드 없이 마지막 글자에 “단어” 표시만 합니다.`) : t(`insert ${word}: идём по буквам, каждой создаём узел. На последней ставим метку «слово».|insert ${word}: walk the letters and create a node for each. The last one gets the mark “word”.|insert ${word}: 글자를 따라가며 노드를 만듭니다. 마지막에 “단어” 표시를 합니다.`), word.length, 'active')
        continue
      }
      const ok = name === 'search' ? words.has(word) : path
      answer.push(ok)
      show(!path ? t(`${name} ${word}: из корня нет узла «${word[0]}», ответ «нет».|${name} ${word}: the root has no node “${word[0]}”, the answer is no.|${name} ${word}: 루트에 “${word[0]}” 노드가 없으므로 답은 아니요.`)
        : name === 'search' ? (ok ? t(`search ${word}: дошли до конца, метка «слово» стоит. Ответ «да».|search ${word}: we got to the end and the mark “word” is there. The answer is yes.|search ${word}: 끝까지 갔고 “단어” 표시가 있습니다. 답은 예.`) : t(`search ${word}: буквы есть, но метки «слово» на последней нет. Это только начало другого слова, ответ «нет».|search ${word}: the letters are there, but the last one has no mark. It is only the beginning of another word: no.|search ${word}: 글자는 있지만 마지막에 표시가 없습니다. 다른 단어의 앞부분일 뿐이므로 아니요.`))
          : t(`startsWith ${word}: дошли до конца букв, метка не важна. Ответ «да».|startsWith ${word}: we got through all letters; the mark does not matter. The answer is yes.|startsWith ${word}: 글자를 모두 따라갔습니다. 표시는 상관없습니다. 답은 예.`), path ? word.length : 0, ok ? 'good' : 'bad')
    }
    return { one: [row('app', 'app', () => 'good'), row('apple', 'apple', j => j < 3 && 'good')], two: [list(T, 'apple', j => (j === 2 || j === 4) && 'good', { 2: ends, 4: ends })], walk, answer }
  }),

  'randomized-set': sketch((t, ...calls: Json[][]) => {
    const A = t('Массив|Array|배열'), M = t('Число → место|Number → place|숫자 → 위치'), items: number[] = [], places = new Map<number, number>(), walk: Frame[] = [], answer: Json[] = [null]
    const show = (say: string, tone: (value: number) => Tone | false) => { const now = [...items]; walk.push({ say, blocks: [row(A, now, j => tone(now[j]!), Object.fromEntries(now.map((_, j) => [j, String(j)]))), row(M, [...places].map(pair => pair.join(' → ')), j => tone([...places.keys()][j]!))] }) }
    for (const [name, value] of calls.slice(1) as [string, number][]) {
      if (name === 'getRandom') { answer.push(items[0]!); show(t(`getRandom: случайный номер от 0 до ${items.length - 1}, и сразу элемент массива. Например, ${items[0]}.|getRandom: a random place from 0 to ${items.length - 1}, and the element is there at once. For example ${items[0]}.|getRandom: 0부터 ${items.length - 1} 사이의 임의 위치의 원소를 바로 얻습니다. 예: ${items[0]}.`), () => 'good'); continue }
      const place = places.get(value)
      if (name === 'insert') {
        answer.push(place === undefined)
        if (place === undefined) { places.set(value, items.length); items.push(value) }
        show(place === undefined ? t(`insert(${value}): числа нет. Дописываем в конец массива и запоминаем место ${items.length - 1}. Ответ true.|insert(${value}): it is not there. Append it to the array and remember place ${items.length - 1}. Returns true.|insert(${value}): 없는 숫자입니다. 배열 끝에 붙이고 위치 ${items.length - 1}을 기억합니다. true.`) : t(`insert(${value}): уже есть, ответ false.|insert(${value}): it is there already, returns false.|insert(${value}): 이미 있으므로 false.`), entry => entry === value && 'active')
        continue
      }
      answer.push(place !== undefined)
      if (place === undefined) { show(t(`remove(${value}): в таблице его нет, ответ false.|remove(${value}): it is not in the map, returns false.|remove(${value}): 맵에 없으므로 false.`), () => false); continue }
      const last = items.at(-1)!
      items[place] = last; places.set(last, place); items.pop(); places.delete(value)
      show(t(`remove(${value}): на его место ${place} ставим последнее число ${last}, правим место в таблице и отрезаем конец. Ничего не сдвигали.|remove(${value}): the last number ${last} takes its place ${place}, the map is corrected and the end is cut off. Nothing was shifted.|remove(${value}): 마지막 숫자 ${last}을 위치 ${place}에 놓고 맵을 고친 뒤 끝을 잘라냅니다. 아무것도 밀지 않았습니다.`), entry => entry === last && 'active')
    }
    return { one: [row(A, [5, 8, 3], undefined, { 0: '0', 1: '1', 2: '2' }), row(M, ['5 → 0', '8 → 1', '3 → 2'])], two: [row(t('Медленно|Slow|느림'), [5, 8, 3, 9], j => (j === 1 ? 'bad' : j > 1 && 'active')), row(t('Быстро|Fast|빠름'), [5, 8, 3, 9], j => j === 3 && 'good')], walk, answer }
  }),
}
