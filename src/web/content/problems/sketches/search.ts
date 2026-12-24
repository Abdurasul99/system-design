import { at, bars, grid, note, row, sketch, spans, tree, type Frame, type Sketch } from '../../../code/sketch.ts'

const ANSWER = 'Ответ|Answer|답', BEST = 'Лучшее|Best|최댓값', LEFT = 'Осталось|Left|남은 값'

export const CHOICES: Record<string, Sketch> = {
  subsets: sketch((t, nums: number[]) => {
    const N = t('Числа|Numbers|숫자'), C = t('Сейчас в руках|In hand now|현재 부분집합'), now: number[] = [], answer: number[][] = [], walk: Frame[] = [], name = (list: number[]) => (list.length ? list.join(', ') : '∅')
    const visit = (from: number) => {
      answer.push([...now])
      walk.push({
        say: now.length ? t(`Добавили ${now.at(-1)}, в руках ${name(now)}. Записываем копию. Дальше можно брать ${nums.slice(from).join(', ') || 'уже нечего, возвращаемся и убираем последнее'}.|Added ${now.at(-1)}; in hand: ${name(now)}. Store a copy. Next we may take ${nums.slice(from).join(', ') || 'nothing more, so go back and remove the last one'}.|${now.at(-1)}을 추가해 ${name(now)}입니다. 복사본을 저장합니다. 다음에 고를 수 있는 것: ${nums.slice(from).join(', ') || '없음, 돌아가서 마지막을 뺍니다'}.`)
          : t('Начинаем с пустого набора. Он тоже ответ, записываем.|Start with the empty subset. It is an answer too, store it.|빈 집합에서 시작합니다. 이것도 답이므로 저장합니다.'),
        blocks: [row(N, nums, j => (now.includes(nums[j]!) ? 'active' : j >= from ? 'idle' : 'muted')), row(C, [...now], () => 'active'), row(t(ANSWER), answer.map(name), j => j === answer.length - 1 && 'good')],
      })
      for (let i = from; i < nums.length; i++) { now.push(nums[i]!); visit(i + 1); now.pop() }
    }
    visit(0)
    const choices = ['∅', '1', '–', '1 2', '1 –', '– 2', '– –']
    return { one: [tree(choices, { '1': 'active', '–': 'active' }, { '1': t('взял 1|took 1|1 선택'), '–': t('без 1|no 1|1 제외') })], two: [tree(choices, { '1 2': 'good', '1 –': 'good', '– 2': 'good', '– –': 'good' }), note('2 × 2 × 2 = 8')], walk, answer }
  }),

  'combination-sum': sketch((t, numbers: number[], target: number) => {
    const N = t('Можно брать|May be taken|고를 수 있는 수'), C = t('Набрано|Picked|고른 수'), now: number[] = [], answer: number[][] = [], walk: Frame[] = []
    const visit = (from: number, left: number) => {
      const fits = numbers.filter((num, i) => i >= from && num <= left)
      if (!left) answer.push([...now])
      walk.push({
        say: !left ? t(`${now.join(' + ')} = ${target}. Записываем копию и возвращаемся.|${now.join(' + ')} = ${target}. Store a copy and go back.|${now.join(' + ')} = ${target}. 복사본을 저장하고 돌아갑니다.`)
          : fits.length ? t(`Набрано ${now.join(' + ') || 0}, осталось ${left}. Подходят: ${fits.join(', ')}. Меньшие, чем последнее взятое, не берём, чтобы не повторяться.|Picked ${now.join(' + ') || 0}, ${left} left. These fit: ${fits.join(', ')}. Nothing smaller than the last pick, so nothing repeats.|고른 합 ${now.join(' + ') || 0}, 남은 값 ${left}. 가능한 수: ${fits.join(', ')}. 중복을 막기 위해 마지막보다 작은 수는 고르지 않습니다.`)
            : t(`Набрано ${now.join(' + ')}, осталось ${left}. Ничего не подходит, возвращаемся.|Picked ${now.join(' + ')}, ${left} left. Nothing fits, go back.|고른 합 ${now.join(' + ')}, 남은 값 ${left}. 맞는 수가 없으므로 돌아갑니다.`),
        blocks: [row(N, numbers, j => (j < from || numbers[j]! > left ? 'muted' : 'idle')), row(C, [...now], () => (left ? (fits.length ? 'active' : 'bad') : 'good')), row(t(LEFT), [left]), row(t(ANSWER), answer.map(list => list.join(' + ')), () => 'good')],
      })
      for (let i = from; i < numbers.length; i++) if (numbers[i]! <= left) { now.push(numbers[i]!); visit(i, left - numbers[i]!); now.pop() }
    }
    visit(0, target)
    return { one: [row(t('Взяли|Took|고름'), [2], () => 'active'), note('7 − 2 = 5')], two: [row('', [2, 2, 3], () => 'good', { 1: '2 ≤ 2', 2: '2 ≤ 3' }), row('', [3, 2, 2], j => j === 1 && 'bad', { 1: '3 > 2' })], walk, answer }
  }),

  'word-search': sketch((t, board: string[][], word: string) => {
    const W = t('Слово|Word|단어'), walk: Frame[] = [], path: [number, number][] = [], inPath = (r: number, c: number) => path.some(([y, x]) => y === r && x === c)
    const show = (say: string, bad?: [number, number]) => { const copy = path.map(([r, c]) => `${r},${c}`); walk.push({ say, blocks: [grid(board, (r, c) => (bad && bad[0] === r && bad[1] === c ? 'bad' : copy.at(-1) === `${r},${c}` ? 'active' : copy.includes(`${r},${c}`) && 'good')), row(W, word, j => (j < copy.length - 1 ? 'good' : j === copy.length - 1 && 'active'))] }) }
    const visit = (r: number, c: number, at: number): boolean => {
      path.push([r, c])
      if (at === word.length - 1) { show(t(`${word[at]} в клетке (${r}, ${c}). Слово собрано, ответ «да».|${word[at]} in cell (${r}, ${c}). The word is complete: yes.|칸 (${r}, ${c})의 ${word[at]}. 단어가 완성되었습니다: 예.`)); return true }
      const next = ([[r + 1, c], [r - 1, c], [r, c + 1], [r, c - 1]] as [number, number][]).filter(([y, x]) => board[y]?.[x] === word[at + 1] && !inPath(y, x))
      show(t(`${word[at]} в клетке (${r}, ${c}), она занята. Рядом ищем ${word[at + 1]}: ${next.length ? next.map(([y, x]) => `(${y}, ${x})`).join(', ') : 'нет, возвращаемся'}.|${word[at]} in cell (${r}, ${c}), which is taken now. Look for ${word[at + 1]} next to it: ${next.length ? next.map(([y, x]) => `(${y}, ${x})`).join(', ') : 'none, go back'}.|칸 (${r}, ${c})의 ${word[at]}, 사용 중으로 표시합니다. 옆에서 ${word[at + 1]} 찾기: ${next.length ? next.map(([y, x]) => `(${y}, ${x})`).join(', ') : '없음, 돌아갑니다'}.`))
      for (const [y, x] of next) if (visit(y, x, at + 1)) return true
      path.pop()
      return false
    }
    const answer = board.some((line, r) => line.some((letter, c) => letter === word[0] && visit(r, c, 0)))
    return { one: [grid(board, (r, c) => (r === 0 && c === 0 ? 'active' : r + c === 1 && 'good')), note(t('A найдена, дальше B|A is found, B comes next|A를 찾음, 다음은 B'))], two: [grid([['#', '#', 'C', 'E'], ['S', 'F', 'C', 'S'], ['A', 'D', 'E', 'E']], (r, c) => (r === 0 && c < 2 ? 'muted' : r === 0 && c === 2 && 'active'))], walk, answer }
  }),

  'best-time-stock': sketch((t, prices: number[]) => {
    const walk: Frame[] = []
    let low = 0, best = 0
    for (const [day, price] of prices.entries()) {
      if (price < prices[low]!) low = day
      const gain = price - prices[low]!, better = gain > best, cheapest = low
      best = Math.max(best, gain)
      walk.push({
        say: day === cheapest ? t(`Цена ${price}: ниже ещё не было. Запоминаем её как лучшую покупку. Лучшая прибыль ${best}.|Price ${price}: the lowest so far. Remember it as the best day to buy. Best profit ${best}.|가격 ${price}: 지금까지 최저가입니다. 살 날로 기억합니다. 최대 이익 ${best}.`)
          : t(`Продаём за ${price}, покупали за ${prices[cheapest]}: прибыль ${gain}. ${better ? 'Это новый лучший результат' : `Лучший остаётся ${best}`}.|Sell at ${price}, bought at ${prices[cheapest]}: profit ${gain}. ${better ? 'That is the new best' : `The best stays ${best}`}.|${price}에 팔고 ${prices[cheapest]}에 샀습니다: 이익 ${gain}. ${better ? '새로운 최댓값입니다' : `최댓값은 그대로 ${best}`}.`),
        blocks: [bars(prices, j => (j === day ? 'active' : j === cheapest ? 'good' : j > day && 'muted'), at({ [t('купили|buy|매수')]: cheapest, ...(day === cheapest ? {} : { [t('продали|sell|매도')]: day }) })), row(t(BEST), [best], () => (better ? 'good' : 'idle'))],
      })
    }
    return { one: [bars(prices, j => (j === 4 ? 'active' : j > 4 && 'muted'), { 4: t('продаём|sell|매도') })], two: [bars(prices, j => (j === 4 ? 'active' : j === 1 ? 'good' : j > 4 && 'muted'), { 1: 'min', 4: t('продаём|sell|매도') }), note('6 − 1 = 5')], walk, answer: best }
  }),

  'house-robber': sketch((t, money: number[]) => {
    const M = t('Деньги|Money|돈'), B = t('Лучшее до дома|Best up to here|여기까지의 최댓값'), best: (number | null)[] = money.map(() => null), walk: Frame[] = []
    let skip = 0, all = 0
    for (const [i, sum] of money.entries()) {
      const take = skip + sum, had = all, two = skip
      skip = all; all = Math.max(all, take); best[i] = all
      walk.push({
        say: t(`Дом ${i}, в нём ${sum}. Берём: ${two} + ${sum} = ${take}. Пропускаем: ${had}. Больше ${all}, ${take > had ? 'берём' : 'пропускаем'}.|House ${i} holds ${sum}. Take it: ${two} + ${sum} = ${take}. Skip it: ${had}. ${all} is more, so ${take > had ? 'take it' : 'skip it'}.|집 ${i}: ${sum}. 가져가면 ${two} + ${sum} = ${take}. 건너뛰면 ${had}. 큰 쪽은 ${all}: ${take > had ? '가져갑니다' : '건너뜁니다'}.`),
        blocks: [row(M, money, j => j === i && 'active'), row(B, [...best], j => (j === i ? 'active' : (j === i - 1 || j === i - 2) && 'good'), { [i - 1]: t('пропустить|skip|건너뛰기'), [i - 2]: `+ ${sum}` }), note(`max(${had}, ${two} + ${sum}) = ${all}`)],
      })
    }
    return { one: [row(M, money, j => (j === 3 ? 'active' : j === 2 && 'bad'), { 2: t('сосед|neighbour|이웃'), 3: '?' })], two: [row(B, [1, 2, 4, '?'], j => (j === 3 ? 'active' : j > 0 && 'good'), { 1: '+ 1', 2: t('пропустить|skip|건너뛰기') }), note('max(4, 2 + 1) = 4')], walk, answer: all }
  }),

  'coin-change': sketch((t, coins: number[], amount: number) => {
    const S = t('Сумма → монет|Sum → coins|금액 → 동전 수'), best: number[] = [0], walk: Frame[] = [], show = (value: number | undefined) => (value === undefined || value === Infinity ? '–' : value)
    for (let sum = 1; sum <= amount; sum++) {
      const options = coins.filter(coin => coin <= sum).map(coin => ({ coin, count: best[sum - coin]! + 1 })), least = options.reduce((a, b) => (b.count < a.count ? b : a), { coin: 0, count: Infinity })
      best[sum] = least.count
      const from = options.map(({ coin }) => sum - coin)
      walk.push({
        say: least.count === Infinity ? t(`Сумма ${sum}: ни одна монета не подходит.|Sum ${sum}: no coin fits.|금액 ${sum}: 맞는 동전이 없습니다.`)
          : t(`Сумма ${sum}. Последняя монета: ${options.map(({ coin, count }) => `${coin} → 1 + ${show(count - 1)}`).join('; ')}. Меньше всего ${least.count}, с монетой ${least.coin}.|Sum ${sum}. The last coin: ${options.map(({ coin, count }) => `${coin} → 1 + ${show(count - 1)}`).join('; ')}. The least is ${least.count}, with the coin ${least.coin}.|금액 ${sum}. 마지막 동전: ${options.map(({ coin, count }) => `${coin} → 1 + ${show(count - 1)}`).join('; ')}. 최소는 ${least.count}개, 동전 ${least.coin}.`),
        blocks: [row(t('Монеты|Coins|동전'), coins, j => coins[j] === least.coin && 'active'), row(S, Array.from({ length: amount + 1 }, (_, index) => (index <= sum ? show(best[index]) : null)), j => (j === sum ? 'active' : from.includes(j) && 'good'), Object.fromEntries(Array.from({ length: amount + 1 }, (_, index) => [index, String(index)])))],
      })
    }
    return { one: [row(t('Жадно|Greedy|탐욕'), [4, 1, 1], () => 'bad'), row(t('Лучше|Better|더 나음'), [3, 3], () => 'good'), note('4 + 1 + 1 = 3 + 3 = 6')], two: [row('', ['?', 3], j => j === 1 && 'active', { 0: '6 − 3 = 3' }), note('best[6] = best[3] + 1')], walk, answer: best[amount] === Infinity ? -1 : best[amount]! }
  }),

  'longest-increasing': sketch((t, nums: number[]) => {
    const N = t('Числа|Numbers|숫자'), T = t('Концы цепочек (tails)|Ends of the chains (tails)|사슬의 끝 (tails)'), tails: number[] = [], walk: Frame[] = [], lengths = (count: number) => Object.fromEntries(Array.from({ length: count }, (_, j) => [j, t(`длина ${j + 1}|length ${j + 1}|길이 ${j + 1}`)]))
    for (const [i, num] of nums.entries()) {
      let low = 0, high = tails.length
      while (low < high) { const mid = (low + high) >> 1; if (tails[mid]! < num) low = mid + 1; else high = mid }
      const old = tails[low]
      tails[low] = num
      walk.push({
        say: old === undefined ? t(`${num} больше всех концов. Самая длинная цепочка выросла до ${tails.length}.|${num} is greater than all ends. The longest chain grows to ${tails.length}.|${num}은 모든 끝보다 큽니다. 가장 긴 사슬이 ${tails.length}로 늘어납니다.`)
          : t(`${num}: первый конец не меньше него это ${old}. Заменяем: цепочка длины ${low + 1} теперь кончается меньшим числом, её легче продолжить.|${num}: the first end that is not smaller is ${old}. Replace it: a chain of length ${low + 1} now ends lower and is easier to continue.|${num}: 이보다 작지 않은 첫 끝은 ${old}. 바꿉니다. 길이 ${low + 1}인 사슬이 더 작은 수로 끝나 이어 가기 쉽습니다.`),
        blocks: [row(N, nums, j => (j === i ? 'active' : j < i && 'muted')), row(T, [...tails], j => (j === low ? 'active' : 'good'), lengths(tails.length))],
      })
    }
    return { one: [row(N, nums, j => [3, 5, 6, 7].includes(j) && (j === 7 ? 'active' : 'good'), Object.fromEntries([1, 1, 1, 2, 2, 3, 4, 4].map((length, j) => [j, String(length)])))], two: [row('A', [2, 5], j => j === 1 && 'bad'), row('B', [2, 3], j => j === 1 && 'good'), note(t('Пришло 4: продолжить можно только B|4 arrives: only B can go on|4가 오면 B만 이어 갈 수 있음'))], walk, answer: tails.length }
  }),

  'word-break': sketch((t, s: string, words: string[]) => {
    const S = t('Строка|String|문자열'), O = t('ok: первые i букв|ok: the first i letters|ok: 앞의 i글자'), ok = [true], walk: Frame[] = []
    const flags = (upTo: number) => row(O, Array.from({ length: s.length + 1 }, (_, i) => (i > upTo ? null : ok[i] ? '✓' : '·')), j => Boolean(ok[j]) && j <= upTo && 'good', Object.fromEntries(Array.from({ length: s.length + 1 }, (_, i) => [i, String(i)])))
    walk.push({ say: t('Ноль букв всегда можно разрезать: ok[0] = true. С него начинаем.|Zero letters can always be cut: ok[0] = true. Start from there.|0글자는 항상 가능합니다: ok[0] = true. 여기서 시작합니다.'), blocks: [row(S, s), flags(0)] })
    let from = 1
    for (let i = 1; i <= s.length; i++) {
      const word = words.find(entry => ok[i - entry.length] && s.slice(0, i).endsWith(entry))
      ok[i] = word !== undefined
      if (!word && i < s.length) continue
      const start = i - (word?.length ?? 0), quiet = from < i ? t(`Для ${from}–${i - 1} букв ни одно слово не подошло. |For ${from}–${i - 1} letters no word fits. |${from}–${i - 1}글자에는 맞는 단어가 없습니다. `) : ''
      walk.push({
        say: quiet + (word ? t(`Первые ${i} букв кончаются словом ${word}, а перед ним ok[${start}] = true. Значит ok[${i}] = true.|The first ${i} letters end with ${word}, and before it ok[${start}] = true. So ok[${i}] = true.|앞의 ${i}글자는 ${word}로 끝나고 그 앞은 ok[${start}] = true. 따라서 ok[${i}] = true.`) : t(`И все ${i} букв разрезать нельзя. Ответ «нет».|And all ${i} letters cannot be cut either: no.|${i}글자 전체도 나눌 수 없습니다: 아니요.`)),
        blocks: [row(S, s, j => (j >= start && j < i ? 'active' : j < start && 'good')), flags(i)],
      })
      from = i + 1
    }
    return { one: [row(S, s, j => (j < 5 ? 'good' : 'active')), note(t('redis + то же самое для queue|redis + the same task for queue|redis + queue에 대한 같은 문제'))], two: [row(O, ['✓', '·', '·', '·', '·', '✓', '?'], j => (j === 0 || j === 5 ? 'good' : j === 6 && 'active'), { 0: '0', 5: '5', 6: '6' })], walk, answer: ok[s.length]! }
  }),

  'jump-game': sketch((t, jumps: number[]) => {
    const J = t('Прыжок|Jump|점프'), reach = t('Докуда можно|Reachable|갈 수 있는 곳'), walk: Frame[] = [], last = jumps.length - 1, places = Object.fromEntries(jumps.map((_, i) => [i, String(i)]))
    let far = 0, answer = true
    for (const [i, jump] of jumps.entries()) {
      if (i > far) {
        answer = false
        walk.push({ say: t(`Клетка ${i} дальше, чем far = ${far}. Сюда не попасть, ответ «нет».|Cell ${i} is beyond far = ${far}. We cannot get here: the answer is “no.”|칸 ${i}은 far = ${far}보다 멉니다. 올 수 없으므로 답은 “아니요”.`), blocks: [row(J, jumps, j => (j === i ? 'bad' : 'good'), places), spans(reach, last, [[0, far]], () => 'good', i)] })
        break
      }
      const had = far
      far = Math.max(far, i + jump)
      walk.push({ say: t(`Клетка ${i}: отсюда можно до ${i} + ${jump} = ${i + jump}. far = max(${had}, ${i + jump}) = ${far}${far >= last ? ', это уже последняя клетка' : ''}.|Cell ${i}: from here we get to ${i} + ${jump} = ${i + jump}. far = max(${had}, ${i + jump}) = ${far}${far >= last ? ', the last cell already' : ''}.|칸 ${i}: 여기서 ${i} + ${jump} = ${i + jump}까지. far = max(${had}, ${i + jump}) = ${far}${far >= last ? ', 이미 마지막 칸입니다' : ''}.`), blocks: [row(J, jumps, j => (j === i ? 'active' : j <= far && 'good'), places), spans(reach, last, [[0, Math.min(far, last)]], () => 'good', i)] })
      if (far >= last) break
    }
    return { one: [row(J, [2, 3, 1, 1, 4], j => (j === 0 ? 'active' : j < 3 && 'good'), { 0: 'i = 0', 2: 'far = 2' })], two: [row(J, [2, 3, 1, 1, 4], j => (j === 1 ? 'active' : 'good'), { 1: 'i = 1', 4: 'far = 4' }), note('1 + 3 = 4')], walk, answer }
  }, 1),
}
