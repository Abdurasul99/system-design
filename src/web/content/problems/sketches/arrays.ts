import type { Json } from '../../../code/problem.ts'
import { at, bars, grid, note, row, sketch, type Frame, type Sketch } from '../../../code/sketch.ts'

const NUMS = 'Числа|Numbers|숫자', ANSWER = 'Ответ|Answer|답', BEST = 'Лучшее|Best|최댓값', STACK = 'Стек|Stack|스택'
const inside = (from: number, to: number) => (index: number) => index >= from && index <= to

export const ARRAYS: Record<string, Sketch> = {
  'two-sum': sketch((t, nums: number[], target: number) => {
    const N = t(NUMS), M = t('Число → индекс|Number → index|숫자 → 인덱스'), seen = new Map<number, number>(), walk: Frame[] = []
    let answer: number[] = []
    for (const [i, num] of nums.entries()) {
      const need = target - num, found = seen.get(need)
      if (found === undefined) seen.set(num, i)
      walk.push({
        say: found === undefined
          ? t(`Сейчас ${num}. До ${target} не хватает ${need}. В таблице его нет, поэтому записываем ${num} → ${i} и идём дальше.|We are at ${num} and need ${need} to reach ${target}. It is not in the map, so we store ${num} → ${i} and go on.|현재 ${num}, 필요한 값은 ${need}. 맵에 없으므로 ${num} → ${i}를 저장하고 넘어갑니다.`)
          : t(`Сейчас ${num}. Не хватает ${need}, и оно уже в таблице под индексом ${found}. Ответ: [${found}, ${i}]. Массив пройден один раз.|We are at ${num} and need ${need}. It is in the map already, at index ${found}. The answer is [${found}, ${i}], and we walked the array only once.|현재 ${num}, 필요한 값은 ${need}. 이미 맵에 인덱스 ${found}로 있습니다. 답은 [${found}, ${i}]이고 배열은 한 번만 훑었습니다.`),
        blocks: [row(N, nums, j => (j === i ? 'active' : j === found && 'good'), { [i]: 'i' }), note(`${target} − ${num} = ${need}`), row(M, [...seen].map(pair => pair.join(' → ')), j => (found === undefined ? j === seen.size - 1 && 'active' : [...seen.keys()][j] === need && 'good'))],
      })
      if (found !== undefined) { answer = [found, i]; break }
    }
    return { one: [row(N, nums, j => j === 1 && 'active', { 1: 'i' }), note('9 − 7 = ?')], two: [row(N, nums, j => j === 1 && 'active', { 1: 'i' }), note('9 − 7 = 2'), row(M, ['2 → 0'], () => 'good')], walk, answer }
  }),

  'group-anagrams': sketch((t, words: string[]) => {
    const groups = new Map<string, string[]>(), walk: Frame[] = [], W = t('Слова|Words|단어')
    for (const [i, word] of words.entries()) {
      const key = [...word].sort().join(''), fresh = !groups.has(key)
      groups.set(key, [...(groups.get(key) ?? []), word])
      walk.push({
        say: fresh ? t(`«${word}»: буквы по алфавиту дают ключ ${key}. Такого ключа ещё нет, начинаем новую группу.|“${word}”: its letters in alphabetical order give the key ${key}. There is no such key yet, so a new group begins.|“${word}”: 글자를 정렬하면 키는 ${key}. 처음 보는 키이므로 새 그룹을 만듭니다.`)
          : t(`«${word}»: ключ снова ${key}. Кладём слово в готовую группу.|“${word}”: the key is ${key} again. The word goes into the group that is there.|“${word}”: 키가 다시 ${key}입니다. 기존 그룹에 넣습니다.`),
        blocks: [row(W, words, j => (j === i ? 'active' : j < i && 'muted')), ...[...groups].map(([name, list]) => row(name, list, j => name === key && (j === list.length - 1 ? 'active' : 'good')))],
      })
    }
    const look = (word: string) => row(word, word, j => (word[j] === 'a' ? 'good' : word[j] === 'e' ? 'active' : 'idle'))
    return { one: ['eat', 'tea', 'ate'].map(look), two: ['eat', 'tea', 'ate'].map(word => row(word, [...word].sort(), () => 'good')), walk, answer: [...groups.values()] }
  }),

  'subarray-sum-k': sketch((t, nums: number[], k: number) => {
    const N = t(NUMS), S = t('Сумма от начала → сколько раз|Sum from the start → times|처음부터의 합 → 횟수'), counts = new Map([[0, 1]]), walk: Frame[] = []
    let sum = 0, total = 0
    for (const [i, num] of nums.entries()) {
      sum += num
      const hits = counts.get(sum - k) ?? 0
      total += hits
      const before = [...counts]
      counts.set(sum, (counts.get(sum) ?? 0) + 1)
      walk.push({
        say: hits ? t(`Сумма от начала: ${sum}. Нужна была сумма ${sum} − ${k} = ${sum - k}, она встречалась раз: ${hits}. Столько кусков заканчивается здесь, всего ${total}. Записываем сумму ${sum}.|The sum from the start is ${sum}. We need the sum ${sum} − ${k} = ${sum - k} and have seen it ${hits === 1 ? 'once' : `${hits} times`}. So ${hits === 1 ? 'one part ends' : `${hits} parts end`} here, ${total} in all. Then we store the sum ${sum}.|처음부터의 합은 ${sum}. 찾는 값은 ${sum} − ${k} = ${sum - k}, 나온 횟수는 ${hits}. 여기서 끝나는 구간이 그만큼 있고 합계는 ${total}. 합 ${sum}을 저장합니다.`)
          : t(`Сумма от начала: ${sum}. Суммы ${sum} − ${k} = ${sum - k} раньше не было, значит ни один кусок здесь не заканчивается. Записываем сумму ${sum}.|The sum from the start is ${sum}. The sum ${sum} − ${k} = ${sum - k} never occurred, so no part ends here. We store the sum ${sum}.|처음부터의 합은 ${sum}. ${sum} − ${k} = ${sum - k}은 나온 적이 없으므로 여기서 끝나는 구간은 없습니다. 합 ${sum}을 저장합니다.`),
        blocks: [row(N, nums, j => (j === i ? 'active' : j < i && 'muted')), note(`${sum} − ${k} = ${sum - k}`), row(S, before.map(([value, times]) => `${value} → ${times}`), j => before[j]![0] === sum - k && 'good'), row(t(ANSWER), [total], () => (hits ? 'good' : 'idle'))],
      })
    }
    return {
      one: [row(N, [1, 2, 3], j => j > 0 && 'good', { 1: 'i', 2: 'j' }), row(t('Сумма от начала|Sum from the start|처음부터의 합'), [0, 1, 3, 6], j => (j === 1 || j === 3) && 'active'), note('2 + 3 = 6 − 1')],
      two: [row(t('Суммы по порядку|The sums in order|순서대로의 합'), [0, 4, 7, 7, 10], j => (j === 4 ? 'active' : (j === 2 || j === 3) && 'good')), note('10 − 3 = 7')], walk, answer: total,
    }
  }),

  'longest-consecutive': sketch((t, nums: number[]) => {
    const set = new Set(nums), all = [...set], walk: Frame[] = [], S = t('Множество|Set|집합')
    let best = 0
    for (const x of all) {
      if (set.has(x - 1)) {
        walk.push({ say: t(`${x}: число ${x - 1} тоже есть, значит цепочка начинается не здесь. Пропускаем.|${x}: the number ${x - 1} is there too, so no run starts here. Skip it.|${x}: ${x - 1}도 있으므로 여기서 시작하는 연속 구간이 아닙니다. 건너뜁니다.`), blocks: [row(S, all, j => (all[j] === x ? 'muted' : all[j] === x - 1 && 'good')), row(t(BEST), [best])] })
        continue
      }
      let end = x
      while (set.has(end + 1)) end++
      best = Math.max(best, end - x + 1)
      walk.push({
        say: t(`${x}: числа ${x - 1} нет, это начало цепочки. Идём вверх, пока числа есть: от ${x} до ${end}, длина ${end - x + 1}. Лучшая длина ${best}.|${x}: there is no ${x - 1}, so a run starts here. Go up while the numbers exist: from ${x} to ${end}, length ${end - x + 1}. The best is ${best}.|${x}: ${x - 1}이 없으므로 시작점입니다. 숫자가 있는 동안 올라갑니다: ${x}부터 ${end}까지, 길이 ${end - x + 1}. 최댓값 ${best}.`),
        blocks: [row(S, all, j => (all[j] === x ? 'active' : all[j]! > x && all[j]! <= end && 'good')), row(t('Цепочка|Run|연속 구간'), Array.from({ length: end - x + 1 }, (_, step) => x + step), () => 'good'), row(t(BEST), [best])],
      })
    }
    const start = t('начало|start|시작')
    return { one: [row(S, all, j => (all[j] === 1 ? 'active' : all[j] === 2 && 'good')), note('1 + 1 = 2')], two: [row(S, [1, 2, 3, 4, 100, 200], j => (j === 0 || j > 3 ? 'active' : 'good'), { 0: start, 4: start, 5: start })], walk, answer: best }
  }),

  'product-except-self': sketch((t, nums: number[]) => {
    const N = t(NUMS), out: (number | null)[] = nums.map(() => null), walk: Frame[] = [], L = t('Слева от числа|Left of the number|왼쪽 곱'), R = t('Справа от числа|Right of the number|오른쪽 곱')
    let left = 1
    for (const [i, num] of nums.entries()) {
      out[i] = left
      walk.push({
        say: i === 0 ? t(`Первый проход, слева направо. Слева от ${num} ничего нет, поэтому пишем 1.|First pass, left to right. There is nothing to the left of ${num}, so we write 1.|첫 번째 순회, 왼쪽에서 오른쪽으로. ${num}의 왼쪽에는 아무것도 없으므로 1을 씁니다.`)
          : t(`Слева от ${num} стоят ${nums.slice(0, i).join(' × ')} = ${left}. Пишем ${left}, а сами умножаем дальше: ${left} × ${num} = ${left * num}.|To the left of ${num} we have ${nums.slice(0, i).join(' × ')} = ${left}. We write ${left} and carry on: ${left} × ${num} = ${left * num}.|${num}의 왼쪽은 ${nums.slice(0, i).join(' × ')} = ${left}. ${left}을 쓰고 계속 곱합니다: ${left} × ${num} = ${left * num}.`),
        blocks: [row(N, nums, j => (j === i ? 'active' : j < i && 'good'), { [i]: 'i' }), row(t(ANSWER), out, j => j === i && 'active')],
      })
      left *= num
    }
    let right = 1
    for (let i = nums.length - 1; i >= 0; i--) {
      const had = out[i]!
      out[i] = had * right
      walk.push({
        say: i === nums.length - 1 ? t(`Второй проход, справа налево. Справа от ${nums[i]} ничего нет: ${had} × 1 = ${had}. Это уже готовый ответ.|Second pass, right to left. There is nothing to the right of ${nums[i]}: ${had} × 1 = ${had}. That one is finished.|두 번째 순회, 오른쪽에서 왼쪽으로. ${nums[i]}의 오른쪽에는 아무것도 없습니다: ${had} × 1 = ${had}. 완성된 답입니다.`)
          : t(`Справа от ${nums[i]} стоят ${nums.slice(i + 1).join(' × ')} = ${right}. Умножаем на то, что записали в первый раз: ${had} × ${right} = ${had * right}.|To the right of ${nums[i]} we have ${nums.slice(i + 1).join(' × ')} = ${right}. Multiply by what the first pass wrote: ${had} × ${right} = ${had * right}.|${nums[i]}의 오른쪽은 ${nums.slice(i + 1).join(' × ')} = ${right}. 첫 순회에서 쓴 값에 곱합니다: ${had} × ${right} = ${had * right}.`),
        blocks: [row(N, nums, j => (j === i ? 'active' : j > i && 'good'), { [i]: 'i' }), row(t(ANSWER), out, j => (j === i ? 'active' : j > i && 'good'))],
      })
      right *= nums[i]!
    }
    return {
      one: [row(N, nums, j => (j === 2 ? 'active' : 'good'), { 0: t('слева|left|왼쪽'), 1: t('слева|left|왼쪽'), 2: '?', 3: t('справа|right|오른쪽') }), note('(1 × 2) × 4 = 8')],
      two: [row(N, nums), row(L, [1, 1, 2, 6], () => 'good'), row(R, ['?', '?', '?', '?'], () => 'active')], walk, answer: out,
    }
  }),

  'valid-sudoku': sketch((t, board: string[][]) => {
    const shown = board.map(line => line.map(value => (value === '.' ? '' : value))), seen = new Set<string>(), walk: Frame[] = [], square = (r: number, c: number) => `${Math.floor(r / 3)},${Math.floor(c / 3)}`
    let valid = true
    look: for (const [r, line] of board.entries()) for (const [c, digit] of line.entries()) {
      if (digit === '.') continue
      const records: [string, string][] = [[`r${r}`, t(`строка ${r}|row ${r}|행 ${r}`)], [`c${c}`, t(`столбец ${c}|column ${c}|열 ${c}`)], [`s${square(r, c)}`, t(`квадрат ${square(r, c)}|square ${square(r, c)}|구역 ${square(r, c)}`)]]
      const clash = records.find(([key]) => seen.has(`${digit}${key}`))
      const before = (y: number, x: number) => Boolean(shown[y]![x]) && (y < r || (y === r && x < c))
      const [, words = ''] = clash ?? []
      walk.push({
        say: clash ? t(`Цифра ${digit} в клетке (${r}, ${c}). Запись «${digit}, ${words}» уже есть, цифра повторилась. Доска неверная, дальше можно не смотреть.|Digit ${digit} in cell (${r}, ${c}). The record “${digit}, ${words}” exists already, so the digit repeats. The board is invalid and we can stop.|칸 (${r}, ${c})의 숫자 ${digit}. “${digit}, ${words}” 기록이 이미 있으므로 중복입니다. 보드는 잘못되었고 여기서 멈춥니다.`)
          : t(`Цифра ${digit} в клетке (${r}, ${c}). Трёх записей о ней ещё нет, добавляем: ${records.map(([, name]) => name).join('; ')}.|Digit ${digit} in cell (${r}, ${c}). Its three records are new, so we add them: ${records.map(([, name]) => name).join('; ')}.|칸 (${r}, ${c})의 숫자 ${digit}. 세 기록이 모두 새로우므로 추가합니다: ${records.map(([, name]) => name).join('; ')}.`),
        blocks: [grid(shown, (y, x) => (y === r && x === c ? (clash ? 'bad' : 'active') : before(y, x) && (clash && shown[y]![x] === digit ? 'bad' : 'good'))), row(t(`Записи о ${digit}|Records of ${digit}|${digit}의 기록`), records.map(([, name]) => name), j => (records[j] === clash ? 'bad' : 'active'))],
      })
      if (clash) { valid = false; break look }
      for (const [key] of records) seen.add(`${digit}${key}`)
    }
    return {
      one: [grid(shown, (r, c) => (r === 4 && c === 5 ? 'active' : (r === 4 || c === 5 || square(r, c) === '1,1') && 'good'))],
      two: [grid(shown, (r, c) => (r === 4 && c === 8 ? 'active' : square(r, c) === '1,2' && 'good')), note(t('4 / 3 = 1, 8 / 3 = 2: квадрат (1, 2)|4 / 3 = 1, 8 / 3 = 2: square (1, 2)|4 / 3 = 1, 8 / 3 = 2: 구역 (1, 2)'))], walk, answer: valid,
    }
  }, 1),

  'valid-palindrome-2': sketch((t, s: string) => {
    const S = t('Строка|String|문자열'), walk: Frame[] = [], same = (from: number, to: number) => { while (from < to) if (s[from++] !== s[to--]) return false; return true }
    let left = 0, right = s.length - 1, answer = true
    while (left < right && s[left] === s[right]) {
      const [l, r] = [left, right]
      walk.push({ say: t(`По краям одинаковые буквы: ${s[l]} и ${s[r]}. Сдвигаем оба указателя внутрь.|The letters at both ends are equal: ${s[l]} and ${s[r]}. Move both pointers inwards.|양 끝의 글자가 같습니다: ${s[l]}, ${s[r]}. 두 포인터를 안쪽으로 옮깁니다.`), blocks: [row(S, s, j => (j === l || j === r ? 'active' : (j < l || j > r) && 'good'), at({ left: l, right: r }))] })
      left++; right--
    }
    if (left < right) {
      const [l, r] = [left, right], first = same(l + 1, r), second = !first && same(l, r - 1)
      walk.push({ say: t(`${s[l]} и ${s[r]} не совпали. Одно удаление разрешено, проверяем два варианта.|${s[l]} and ${s[r]} differ. One deletion is allowed, so we try two options.|${s[l]}와 ${s[r]}가 다릅니다. 한 번 삭제할 수 있으므로 두 경우를 확인합니다.`), blocks: [row(S, s, j => (j === l || j === r ? 'bad' : (j < l || j > r) && 'good'), at({ left: l, right: r }))] })
      const option = (skip: number, from: number, to: number, ok: boolean) => walk.push({
        say: ok ? t(`Убираем ${s[skip]}. Остаток «${s.slice(from, to + 1)}» читается одинаково с двух сторон. Ответ: да.|Delete ${s[skip]}. The rest, “${s.slice(from, to + 1)}”, reads the same both ways. The answer is yes.|${s[skip]}를 지웁니다. 나머지 “${s.slice(from, to + 1)}”는 앞뒤가 같습니다. 답: 예.`)
          : t(`Убираем ${s[skip]}. Остаток «${s.slice(from, to + 1)}» не палиндром.|Delete ${s[skip]}. The rest, “${s.slice(from, to + 1)}”, is no palindrome.|${s[skip]}를 지웁니다. 나머지 “${s.slice(from, to + 1)}”는 회문이 아닙니다.`),
        blocks: [row(S, s, j => (j === skip ? 'muted' : inside(from, to)(j) ? (ok ? 'good' : 'bad') : 'good'), { [skip]: '×' })],
      })
      option(l, l + 1, r, first)
      if (!first) option(r, l, r - 1, second)
      answer = first || second
    }
    return { one: [row(S, 'abcba', j => (j === 0 || j === 4) && 'active', { 0: 'left', 4: 'right' })], two: [row(S, s, j => (j === 1 || j === 2 ? 'bad' : 'good'), { 1: 'left', 2: 'right' })], walk, answer }
  }, 1),

  'three-sum': sketch((t, numbers: number[]) => {
    const nums = numbers.sort((a, b) => a - b), walk: Frame[] = [], answer: number[][] = [], S = t('По возрастанию|Sorted|정렬됨')
    const found = () => row(t(ANSWER), answer.map(three => three.join(', ')), () => 'good')
    for (let i = 0; i < nums.length - 2 && nums[i]! <= 0; i++) {
      if (i && nums[i] === nums[i - 1]) {
        walk.push({ say: t(`Снова ${nums[i]}: с ним получатся те же тройки. Пропускаем.|${nums[i]} again: it would give the same triples. Skip it.|다시 ${nums[i]}: 같은 조합이 나오므로 건너뜁니다.`), blocks: [row(S, nums, j => j === i && 'muted', { [i]: 'i' }), found()] })
        continue
      }
      let left = i + 1, right = nums.length - 1
      while (left < right) {
        const [l, r] = [left, right], sum = nums[i]! + nums[l]! + nums[r]!, formula = `${nums[i]} + ${nums[l]} + ${nums[r]} = ${sum}`.replaceAll('+ -', '− ')
        if (sum === 0) { answer.push([nums[i]!, nums[l]!, nums[r]!]); left++; right--; while (left < right && nums[left] === nums[left - 1]) left++ } else if (sum < 0) left++
        else right--
        walk.push({
          say: sum === 0 ? t(`${formula}. Тройка найдена, сдвигаем оба указателя.|${formula}. A triple is found; move both pointers.|${formula}. 조합을 찾았습니다. 두 포인터를 모두 옮깁니다.`)
            : sum < 0 ? t(`${formula}. Сумма мала, нужны числа побольше: сдвигаем left вправо.|${formula}. Too small, we need larger numbers: move left to the right.|${formula}. 합이 작으므로 left를 오른쪽으로 옮깁니다.`)
              : t(`${formula}. Сумма велика, нужны числа поменьше: сдвигаем right влево.|${formula}. Too big, we need smaller numbers: move right to the left.|${formula}. 합이 크므로 right를 왼쪽으로 옮깁니다.`),
          blocks: [row(S, nums, j => (j === i ? 'active' : (j === l || j === r) && (sum === 0 ? 'good' : 'idle')), at({ i, left: l, right: r })), found()],
        })
      }
    }
    return { one: [row(t(NUMS), [-1, 0, 1, 2, -1, -4], j => j === 0 && 'active'), note('−1 + ? + ? = 0')], two: [row(S, nums, j => (j === 1 ? 'active' : (j === 2 || j === 5) && 'good'), { 1: 'i', 2: 'left', 5: 'right' }), note('−1 − 1 + 2 = 0')], walk, answer }
  }),

  'container-water': sketch((t, heights: number[]) => {
    const walk: Frame[] = []
    let left = 0, right = heights.length - 1, best = 0
    while (left < right) {
      const [l, r] = [left, right], level = Math.min(heights[l]!, heights[r]!), area = level * (r - l)
      best = Math.max(best, area)
      const lower = heights[l]! < heights[r]! ? l : r
      walk.push({
        say: t(`Высота воды ${level}, ширина ${r - l}, площадь ${area}. Лучшая ${best}. Ниже стена ${heights[lower]}: с ней больше уже не выйдет, двигаем её.|Water level ${level}, width ${r - l}, area ${area}. The best is ${best}. The wall of ${heights[lower]} is the lower one: it can never hold more, so we move it.|수위 ${level}, 너비 ${r - l}, 넓이 ${area}. 최댓값 ${best}. 낮은 벽은 ${heights[lower]}: 이 벽으로는 더 담을 수 없으므로 옮깁니다.`),
        blocks: [bars(heights, j => (j === lower ? 'bad' : (j === l || j === r) && 'active'), at({ left: l, right: r }), [l, r, level]), note(`${level} × ${r - l} = ${area}`, area === best ? 'good' : 'idle')],
      })
      if (lower === l) left++; else right--
    }
    const ends = at({ left: 0, right: 8 }), sample = [1, 8, 6, 2, 5, 4, 8, 3, 7]
    return { one: [bars(sample, j => (j === 0 || j === 8) && 'active', ends, [0, 8, 1]), note('1 × 8 = 8')], two: [bars(sample, j => (j === 0 ? 'bad' : j === 8 && 'active'), ends, [0, 8, 1])], walk, answer: best }
  }),

  'sort-colors': sketch((t, colors: number[]) => {
    const C = t('Массив|Array|배열'), walk: Frame[] = []
    let low = 0, high = colors.length - 1, i = 0
    while (i <= high) {
      const color = colors[i]!, before = [...colors], [a, b, c] = [low, i, high]
      if (color === 0) { [colors[low], colors[i]] = [colors[i]!, colors[low]!]; low++; i++ } else if (color === 2) { [colors[high], colors[i]] = [colors[i]!, colors[high]!]; high-- } else i++
      walk.push({
        say: color === 0 ? t(`Под i стоит 0. Меняем его с местом low (${a}) и двигаем оба указателя.|There is a 0 at i. Swap it with the place low (${a}) and move both pointers.|i에 0이 있습니다. low 위치(${a})와 바꾸고 두 포인터를 옮깁니다.`)
          : color === 2 ? t(`Под i стоит 2. Меняем его с местом high (${c}). Сам i стоит: число справа ещё не проверено.|There is a 2 at i. Swap it with the place high (${c}). i stays: the number that came from the right is not checked yet.|i에 2가 있습니다. high 위치(${c})와 바꿉니다. 오른쪽에서 온 숫자는 아직 확인하지 않았으므로 i는 그대로입니다.`)
            : t(`Под i стоит 1. Она уже между границами, просто идём дальше.|There is a 1 at i. It is between the borders already, so just go on.|i에 1이 있습니다. 이미 경계 사이에 있으므로 그냥 지나갑니다.`),
        blocks: [row(t('До|Before|이전'), before, j => (j === b ? 'active' : j < a ? 'good' : j > c && 'muted'), at({ low: a, i: b, high: c })), row(t('После|After|이후'), colors, j => (j < low ? 'good' : j > high && 'muted'))],
      })
    }
    return {
      one: [row(C, [0, 0, 1, 1, 2, 2], j => (j < 2 ? 'good' : j > 3 ? 'muted' : 'idle'), { 0: t('нули|zeros|0'), 5: t('двойки|twos|2') })],
      two: [row(C, [0, 0, 1, 2, 1, 2, 2], j => (j < 2 ? 'good' : j > 4 ? 'muted' : 'idle'), { 2: 'low', 4: 'high' })], walk, answer: colors,
    }
  }),

  'longest-unique-substring': sketch((t, s: string) => {
    const S = t('Строка|String|문자열'), last = new Map<string, number>(), walk: Frame[] = []
    let left = 0, best = 0
    for (const [i, letter] of [...s].entries()) {
      const seen = last.get(letter) ?? -1, jump = seen >= left
      if (jump) left = seen + 1
      last.set(letter, i)
      best = Math.max(best, i - left + 1)
      walk.push({
        say: jump ? t(`Буква ${letter} уже есть в окне на месте ${seen}. Левый край прыгает сразу за неё, на место ${left}. Длина ${i - left + 1}, лучшая ${best}.|${letter} is in the window already, at place ${seen}. The left edge jumps right behind it, to ${left}. Length ${i - left + 1}, best ${best}.|${letter}는 이미 창 안 ${seen} 위치에 있습니다. 왼쪽 끝이 바로 다음인 ${left}로 이동합니다. 길이 ${i - left + 1}, 최댓값 ${best}.`)
          : t(`Буквы ${letter} в окне нет, расширяем его. Длина ${i - left + 1}, лучшая ${best}.|${letter} is not in the window, so it grows. Length ${i - left + 1}, best ${best}.|${letter}는 창 안에 없으므로 창을 넓힙니다. 길이 ${i - left + 1}, 최댓값 ${best}.`),
        blocks: [row(S, s, j => (j === i ? 'active' : inside(left, i)(j) ? 'good' : j < left && 'muted'), at({ left, right: i })), row(t('Буква → последнее место|Letter → last place|글자 → 마지막 위치'), [...last].map(pair => pair.join(' → ')), j => [...last.keys()][j] === letter && 'active'), row(t(BEST), [best])],
      })
    }
    return { one: [row(S, 'abcabc', j => (j < 3 ? 'good' : j === 3 && 'bad'), { 0: 'left', 3: 'right' })], two: [row(S, 'abcabc', j => (j === 3 ? 'active' : j === 0 ? 'muted' : j < 3 && 'good'), { 1: 'left', 3: 'right' }), note(t('a была на месте 0 → left = 1|a was at place 0 → left = 1|a의 위치 0 → left = 1'))], walk, answer: best }
  }),

  'longest-ones': sketch((t, nums: number[], k: number) => {
    const N = t(NUMS), Z = t('Нулей в окне|Zeros in the window|창 안의 0'), walk: Frame[] = []
    let left = 0, zeros = 0, best = 0
    for (const [i, num] of nums.entries()) {
      if (num === 0) zeros++
      const over = zeros > k
      while (zeros > k) if (nums[left++] === 0) zeros--
      best = Math.max(best, i - left + 1)
      const [l, z, b] = [left, zeros, best]
      walk.push({
        say: over ? t(`Нулей стало ${k + 1}, а можно ${k}. Двигаем левый край, пока лишний ноль не выйдет: теперь он на месте ${l}. Длина ${i - l + 1}.|There are ${k + 1} zeros, but only ${k} are allowed. The left edge moves until the extra zero is out: it stands at ${l} now. Length ${i - l + 1}.|0이 ${k + 1}개인데 ${k}개까지만 허용됩니다. 여분의 0이 나갈 때까지 왼쪽 끝을 옮깁니다: 이제 ${l}. 길이 ${i - l + 1}.`)
          : t(`Берём ${num}. Нулей ${z}, это не больше ${k}. Длина ${i - l + 1}, лучшая ${b}.|Take ${num}. ${z} zeros, not more than ${k}. Length ${i - l + 1}, best ${b}.|${num}을 넣습니다. 0은 ${z}개로 ${k}개 이하입니다. 길이 ${i - l + 1}, 최댓값 ${b}.`),
        blocks: [row(N, nums, j => (j === i ? 'active' : inside(l, i)(j) ? 'good' : j < l && 'muted'), at({ left: l, right: i })), row(Z, [z], () => 'idle'), row(t(BEST), [b])],
      })
    }
    return { one: [row(N, nums, j => inside(5, 10)(j) && (nums[j] ? 'good' : 'active')), note(t('2 нуля стали единицами: длина 6|2 zeros became ones: length 6|0 두 개를 1로: 길이 6'))], two: [row(N, nums, j => inside(0, 4)(j) && (nums[j] ? 'good' : 'active'), { 0: 'left', 4: 'right' }), row(Z, [2])], walk, answer: best }
  }),

  'min-window': sketch((t, s: string, goal: string) => {
    const S = t('Строка|String|문자열'), need = new Map<string, number>(), walk: Frame[] = [], M = t('Осталось найти|Still missing|부족한 글자')
    for (const letter of goal) need.set(letter, (need.get(letter) ?? 0) + 1)
    let missing = goal.length, left = 0, best = ''
    const show = (i: number, say: string, tone: 'good' | 'idle' = 'idle') => walk.push({ say, blocks: [row(S, s, j => (inside(left, i)(j) ? (goal.includes(s[j]!) ? 'good' : 'active') : j < left && 'muted'), at({ left, right: i })), row(M, [missing], () => tone), row(t(BEST), [best || '…'])] })
    for (const [i, letter] of [...s].entries()) {
      const wanted = need.get(letter)
      if (wanted !== undefined) { if (wanted > 0) missing--; need.set(letter, wanted - 1) }
      if (missing) continue
      show(i, t(`Расширяли окно до буквы ${letter}: внутри есть всё, «${s.slice(left, i + 1)}». Теперь сжимаем слева.|The window grew up to ${letter}: everything is inside, “${s.slice(left, i + 1)}”. Now shrink it from the left.|${letter}까지 넓혔더니 모두 들어왔습니다: “${s.slice(left, i + 1)}”. 이제 왼쪽에서 줄입니다.`), 'good')
      while (!missing) {
        const out = s[left]!, again = need.get(out)
        if (!best || i - left + 1 < best.length) best = s.slice(left, i + 1)
        if (again !== undefined) { need.set(out, again + 1); if (again + 1 > 0) missing++ }
        left++
      }
      show(i, t(`Лишнее слева убрали. Когда вышла нужная буква ${s[left - 1]}, условие нарушилось. Самый короткий кусок пока «${best}». Снова расширяем вправо.|What was not needed on the left is gone. When ${s[left - 1]} left, the condition broke. The shortest part so far is “${best}”. Grow to the right again.|왼쪽의 필요 없는 글자를 뺐습니다. 필요한 ${s[left - 1]}가 나가면서 조건이 깨졌습니다. 지금까지 가장 짧은 부분은 “${best}”. 다시 오른쪽으로 넓힙니다.`))
    }
    return { one: [row(S, s, j => inside(0, 5)(j) && (goal.includes(s[j]!) ? 'good' : 'active'), { 0: 'left', 5: 'right' })], two: [row(S, s, j => (inside(9, 12)(j) ? 'good' : inside(6, 8)(j) && 'muted'), { 9: 'left', 12: 'right' })], walk, answer: best }
  }),

  'valid-parentheses': sketch((t, s: string) => {
    const S = t('Строка|String|문자열'), pair: Record<string, string> = { ')': '(', ']': '[', '}': '{' }, stack: string[] = [], walk: Frame[] = [], top = t('верх|top|맨 위')
    let ok = true
    for (const [i, sign] of [...s].entries()) {
      const opening = pair[sign], last = stack.at(-1), before = [...stack]
      if (!opening) stack.push(sign)
      else if (last === opening) stack.pop()
      else ok = false
      walk.push({
        say: !opening ? t(`${sign} открывает. Кладём на стек.|${sign} opens. Push it.|${sign}는 여는 괄호입니다. 스택에 넣습니다.`)
          : ok ? t(`${sign} закрывает. Сверху лежит ${last}, пара совпала, снимаем её.|${sign} closes. ${last} is on top, they match, so pop it.|${sign}는 닫는 괄호입니다. 맨 위의 ${last}와 짝이 맞으므로 꺼냅니다.`)
            : t(`${sign} закрывает, но сверху лежит ${last ?? 'пусто'}, а нужна ${opening}. Порядок нарушен, ответ «нет».|${sign} closes, but ${last ?? 'nothing'} is on top and we need ${opening}. The order is broken: the answer is “no.”|${sign}가 닫지만 맨 위는 ${last ?? '없음'}이고 필요한 것은 ${opening}입니다. 순서가 틀렸으므로 답은 “아니요”.`),
        blocks: [row(S, s, j => (j === i ? (ok ? 'active' : 'bad') : j < i && 'muted')), row(t(STACK), opening ? before : stack, j => (opening ? j === before.length - 1 && (ok ? 'good' : 'bad') : j === stack.length - 1 && 'active'), { [(opening ? before : stack).length - 1]: top })],
      })
      if (!ok) break
    }
    return { one: [row(S, '([])', j => (j === 2 ? 'active' : j === 1 && 'good')), note('] ↔ [')], two: [row(S, '([])', j => (j === 2 ? 'active' : j < 2 && 'muted')), row(t(STACK), ['(', '['], j => j === 1 && 'good', { 1: top })], walk, answer: ok && !stack.length }
  }, 1),

  'daily-temperatures': sketch((t, temps: number[]) => {
    const T = t('Температура|Temperature|기온'), W = t('Ждут тепла|Waiting for warmth|기다리는 날'), out = temps.map(() => 0), stack: number[] = [], walk: Frame[] = []
    for (const [day, now] of temps.entries()) {
      const answered: number[] = []
      while (stack.length && temps[stack.at(-1)!]! < now) { const waiting = stack.pop()!; out[waiting] = day - waiting; answered.push(waiting) }
      stack.push(day)
      walk.push({
        say: answered.length ? t(`День ${day}: ${now}°. Теплее, чем в дни ${answered.join(', ')}: снимаем их и пишем, сколько они ждали. Сам день ${day} встаёт в очередь.|Day ${day}: ${now}°. It is warmer than on days ${answered.join(', ')}: pop them and write how long they waited. Then day ${day} starts waiting itself.|${day}일: ${now}°. ${answered.join(', ')}일보다 따뜻합니다. 꺼내서 기다린 날 수를 씁니다. 그리고 ${day}일이 기다리기 시작합니다.`)
          : t(`День ${day}: ${now}°. Никто из ожидающих не дождался, день ${day} тоже встаёт в стек.|Day ${day}: ${now}°. Nobody who waits gets an answer; day ${day} goes on the stack too.|${day}일: ${now}°. 답을 얻는 날이 없습니다. ${day}일도 스택에 들어갑니다.`),
        blocks: [row(T, temps, j => (j === day ? 'active' : answered.includes(j) ? 'good' : stack.includes(j) ? 'idle' : 'muted'), Object.fromEntries(temps.map((_, j) => [j, String(j)]))), row(W, stack.map(j => `${j}: ${temps[j]}°`), j => stack[j] === day && 'active'), row(t(ANSWER), out, j => answered.includes(j) && 'good')],
      })
    }
    return { one: [row(T, [73, 74, 75], j => (j === 2 ? 'active' : j === 1 && 'good'))], two: [row(T, temps.slice(0, 6), j => (j === 5 ? 'active' : inside(2, 4)(j) && 'good')), row(W, ['75°', '71°', '69°'], () => 'good'), note('75 > 71 > 69')], walk, answer: out }
  }),

  'search-rotated': sketch((t, nums: number[], target: number) => {
    const N = t(NUMS), walk: Frame[] = []
    let left = 0, right = nums.length - 1, answer = -1
    while (left <= right) {
      const [l, r] = [left, right], mid = (l + r) >> 1, sorted = nums[l]! <= nums[mid]!, [from, to] = sorted ? [l, mid] : [mid, r], within = nums[from]! <= target && target <= nums[to]!
      const blocks = [row(N, nums, j => (j === mid ? 'active' : j < l || j > r ? 'muted' : inside(from, to)(j) && 'good'), at({ left: l, mid, right: r }))]
      if (nums[mid] === target) { answer = mid; walk.push({ say: t(`В середине ${nums[mid]}, это и есть цель. Ответ: ${mid}.|The middle is ${nums[mid]}, the target itself. The answer is ${mid}.|가운데가 목표인 ${nums[mid]}입니다. 답: ${mid}.`), blocks }); break }
      if (sorted === within) right = sorted ? mid - 1 : right
      if (sorted) { if (within) right = mid - 1; else left = mid + 1 } else if (within) left = mid + 1; else right = mid - 1
      walk.push({
        say: t(`Середина ${nums[mid]}. По порядку стоит ${sorted ? 'левая' : 'правая'} часть, от ${nums[from]} до ${nums[to]}. Цель ${target} ${within ? 'внутри неё, идём туда' : 'не в ней, идём в другую часть'}.|The middle is ${nums[mid]}. The ${sorted ? 'left' : 'right'} part is sorted, from ${nums[from]} to ${nums[to]}. The target ${target} is ${within ? 'inside, go there' : 'not inside, go to the other part'}.|가운데는 ${nums[mid]}. ${sorted ? '왼쪽' : '오른쪽'} 부분이 ${nums[from]}부터 ${nums[to]}까지 정렬되어 있습니다. 목표 ${target}은 ${within ? '그 안에 있으므로 그쪽으로 갑니다' : '그 안에 없으므로 다른 쪽으로 갑니다'}.`),
        blocks,
      })
    }
    return { one: [row(N, nums, j => (j === 3 ? 'active' : j < 3 && 'good'), { 3: 'mid' })], two: [row(N, nums, j => (j === 0 || j === 3) && 'active', { 0: 'left', 3: 'mid' }), note('4 ≤ 7')], walk, answer }
  }),

  'eating-speed': sketch((t, piles: number[], hours: number) => {
    const P = t('Кучи|Piles|바나나 더미'), H = t('Часы|Hours|시간'), most = Math.max(...piles), speeds = Array.from({ length: most }, (_, k) => k + 1), walk: Frame[] = [], K = t('Скорость k|Speed k|속도 k')
    const time = (k: number) => piles.map(pile => Math.ceil(pile / k)), sum = (list: number[]) => list.reduce((a, b) => a + b, 0)
    let low = 1, high = most
    while (low < high) {
      const k = (low + high) >> 1, each = time(k), needs = sum(each), ok = needs <= hours
      if (ok) high = k; else low = k + 1
      walk.push({
        say: ok ? t(`k = ${k}: нужно ${each.join(' + ')} = ${needs} ч, это укладывается в ${hours}. Быстрее незачем, пробуем меньше.|k = ${k}: ${each.join(' + ')} = ${needs} hours, within ${hours}. No need to go faster, try less.|k = ${k}: ${each.join(' + ')} = ${needs}시간, ${hours}시간 안에 됩니다. 더 느린 속도를 시도합니다.`)
          : t(`k = ${k}: нужно ${each.join(' + ')} = ${needs} ч, а есть ${hours}. Не успеваем, пробуем больше.|k = ${k}: ${each.join(' + ')} = ${needs} hours, but there are ${hours}. Too slow, try more.|k = ${k}: ${each.join(' + ')} = ${needs}시간인데 ${hours}시간뿐입니다. 더 빠른 속도를 시도합니다.`),
        blocks: [row(P, piles), row(H, each, () => (ok ? 'good' : 'bad')), row(K, speeds, j => (j + 1 === k ? 'active' : j + 1 < low ? 'muted' : j + 1 > high && 'good'))],
      })
    }
    walk.push({ say: t(`Осталось одно значение: k = ${low}. Это граница между «не успеваем» и «успеваем».|One value is left: k = ${low}. It is the border between “too slow” and “in time”.|값이 하나 남았습니다: k = ${low}. “늦음”과 “가능”의 경계입니다.`), blocks: [row(K, speeds, j => (j + 1 === low ? 'active' : j + 1 < low ? 'bad' : 'good'))] })
    return { one: [row(P, piles), row(H, time(6), () => 'good'), note('k = 6: 1 + 1 + 2 + 2 = 6 ≤ 8')], two: [row(K, speeds, j => (sum(time(j + 1)) <= hours ? 'good' : 'bad'))], walk, answer: low }
  }),

  'time-map': sketch((t, ...calls: Json[][]) => {
    const store: [number, string][] = [], walk: Frame[] = [], answer: Json[] = [null], label = t('price: время, значение|price: time, value|price: 시간, 값')
    for (const [name, , ...rest] of calls.slice(1)) {
      if (name === 'set') {
        const [value, time] = rest as [string, number]
        store.push([time, value]); answer.push(null)
        walk.push({ say: t(`set: в момент ${time} значение стало ${value}. Дописываем в конец, список сам остаётся по порядку.|set: at time ${time} the value became ${value}. Append it; the list stays sorted by itself.|set: 시각 ${time}에 값이 ${value}이 되었습니다. 끝에 붙이면 목록은 저절로 정렬됩니다.`), blocks: [row(label, store.map(pair => pair.join(': ')), j => j === store.length - 1 && 'active')] })
        continue
      }
      const time = rest[0] as number
      let low = 0, high = store.length
      while (low < high) { const mid = (low + high) >> 1; if (store[mid]![0] > time) high = mid; else low = mid + 1 }
      const got = low ? store[low - 1]![1] : ''
      answer.push(got)
      walk.push({
        say: t(`get(${time}): ищем бинарным поиском первое место, где время больше ${time}. Это место ${low}, ответ стоит прямо перед ним: ${got}.|get(${time}): binary search finds the first place with a time greater than ${time}. That is place ${low}; the answer stands right before it: ${got}.|get(${time}): 이진 탐색으로 시간이 ${time}보다 큰 첫 위치를 찾습니다. 위치 ${low}이고 답은 바로 앞에 있습니다: ${got}.`),
        blocks: [row(label, store.map(pair => pair.join(': ')), j => (j === low - 1 ? 'good' : j >= low && 'muted')), row(t(ANSWER), [got], () => 'good')],
      })
    }
    return { one: [row(label, ['1: 10', '4: 12', '9: 15']), note('1 < 4 < 9')], two: [row(label, ['1: 10', '4: 12', '9: 15'], j => (j === 1 ? 'good' : j === 2 && 'muted')), note('get(6)')], walk, answer }
  }),
}
