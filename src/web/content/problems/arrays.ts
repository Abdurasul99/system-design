// Hash maps, two pointers, windows, stacks and binary search. The texts are our own words; the numbers point to the same tasks on LeetCode.
import type { Group, Json } from '../../code/problem.ts'

const range = (count: number, value: (index: number) => Json = index => index): Json[] => Array.from({ length: count }, (_, index) => value(index))

export const HASHING: Group = {
  id: 'hashing', learn: 'hashing', name: 'Хеш-таблицы и массивы|Hash maps and arrays|해시와 배열',
  sign: 'Слышишь «встречалось ли уже», «сколько раз», «найди пару»? Значит, запоминай пройденное в хеш-таблице.|You hear “seen before,” “how many times” or “find a pair”? Remember what you have passed in a hash map.|"이미 나왔는지", "몇 번", "짝을 찾아라"가 들리면 지나온 값을 해시에 저장하세요.',
  problems: [
    {
      id: 'two-sum', leetcode: 1, title: 'Two Sum', level: 'Easy', name: 'twoSum', args: 'nums:int[], target:int', returns: 'int[]', order: 'any',
      text: 'Дан массив чисел и число target. Верни номера двух разных элементов, которые в сумме дают target. Такая пара всегда ровно одна.|You get an array of numbers and a number target. Return the indexes of two different elements that add up to target. There is always exactly one such pair.|숫자 배열과 target이 주어집니다. 합이 target인 서로 다른 두 원소의 인덱스를 반환하세요. 그런 쌍은 항상 하나입니다.',
      cases: [[[[2, 7, 11, 15], 9], [0, 1]], [[[3, 2, 4], 6], [1, 2]], [[[3, 3], 6], [0, 1]], [[[-5, 8, 1, -3], -8], [0, 3]]],
      speed: () => [[range(100_000), 199_997], [99_998, 99_999]],
      hints: [
        'Стоишь на числе 7, нужна сумма 9. Какое число ты ищешь?|You are at 7 and need 9. Which number are you looking for?|지금 7이고 합은 9여야 합니다. 어떤 수를 찾고 있나요?',
        'Искать его проходом по массиву долго. Где поиск почти мгновенный?|Walking the array again to find it is slow. Where is a lookup almost instant?|배열을 다시 훑으면 느립니다. 거의 즉시 찾을 수 있는 곳은 어디일까요?',
        'Иди слева направо и храни в хеш-таблице «число → его номер». Для каждого числа проверь, есть ли там target − число. Проверяй до записи, иначе число сложится само с собой.|Go left to right and keep “number → its index” in a hash map. For each number check whether target − number is there. Check before you store, or a number will pair with itself.|왼쪽부터 가며 "숫자 → 인덱스"를 해시에 저장합니다. 각 수마다 target − 수가 있는지 확인하세요. 저장보다 확인이 먼저여야 자기 자신과 짝이 되지 않습니다.',
      ],
      cost: ['O(n)', 'O(n)'],
      js: `function twoSum(nums, target) {
  const seen = new Map();
  for (let i = 0; i < nums.length; i++) {
    const need = target - nums[i];
    if (seen.has(need)) return [seen.get(need), i];
    seen.set(nums[i], i);
  }
  return [];
}`,
      py: `def two_sum(nums, target):
    seen = {}
    for i, number in enumerate(nums):
        need = target - number
        if need in seen:
            return [seen[need], i]
        seen[number] = i
    return []`,
    },
    {
      id: 'group-anagrams', leetcode: 49, title: 'Group Anagrams', level: 'Medium', name: 'groupAnagrams', args: 'words:str[]', returns: 'str[][]', order: 'deep',
      text: 'Раздели слова на группы: в одной группе слова из одних и тех же букв, например eat и tea. Порядок групп и слов не важен.|Split the words into groups: one group holds words made of the same letters, such as eat and tea. The order of groups and words does not matter.|같은 글자로 이루어진 단어끼리(예: eat, tea) 묶으세요. 그룹과 단어의 순서는 상관없습니다.',
      cases: [[[['eat', 'tea', 'tan', 'ate', 'nat', 'bat']], [['eat', 'tea', 'ate'], ['tan', 'nat'], ['bat']]], [[['']], [['']]], [[['ab', 'ba', 'abc', 'cab', 'zz']], [['ab', 'ba'], ['abc', 'cab'], ['zz']]], [[['aab', 'abb']], [['aab'], ['abb']]]],
      // 8000 groups of two words, so comparing every word with every group takes too long.
      speed: () => { const words = range(8000, index => 'a'.repeat((index as number) % 20) + 'b'.repeat(Math.floor((index as number) / 20) % 20) + 'c'.repeat(Math.floor((index as number) / 400))) as string[], turned = words.map(word => [...word].reverse().join('')); return [[[...words, ...turned]], words.map((word, index) => [word, turned[index]!])] },
      hints: [
        'Чем слова одной группы похожи, если буквы стоят в разном порядке?|What do the words of one group share when the letters stand in a different order?|글자 순서가 달라도 같은 그룹의 단어들이 공유하는 것은 무엇일까요?',
        'Придумай ключ, одинаковый для eat, tea и ate. Например, отсортируй буквы.|Find a key that is equal for eat, tea and ate. For example, sort the letters.|eat, tea, ate에 똑같이 나오는 키를 만드세요. 예를 들어 글자를 정렬합니다.',
        'Заведи хеш-таблицу «отсортированные буквы → список слов». Каждое слово положи в список своего ключа, в конце верни все списки.|Keep a hash map “sorted letters → list of words.” Put every word into the list of its key and return all the lists.|"정렬한 글자 → 단어 목록" 해시를 만들고 각 단어를 자기 키의 목록에 넣은 뒤 모든 목록을 반환하세요.',
      ],
      cost: ['O(n · k log k)', 'O(n · k)'],
      js: `function groupAnagrams(words) {
  const groups = new Map();
  for (const word of words) {
    const key = [...word].sort().join('');
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(word);
  }
  return [...groups.values()];
}`,
      py: `def group_anagrams(words):
    groups = defaultdict(list)
    for word in words:
        groups["".join(sorted(word))].append(word)
    return list(groups.values())`,
    },
    {
      id: 'subarray-sum-k', leetcode: 560, title: 'Subarray Sum Equals K', level: 'Medium', name: 'subarraySum', args: 'nums:int[], k:int', returns: 'int',
      text: 'Сколько непрерывных кусков массива дают в сумме ровно k? Числа бывают отрицательными.|How many contiguous parts of the array add up to exactly k? Numbers may be negative.|배열의 연속된 구간 중 합이 정확히 k인 것은 몇 개일까요? 음수도 있습니다.',
      cases: [[[[1, 1, 1], 2], 2], [[[1, 2, 3], 3], 2], [[[1, -1, 0], 0], 3], [[[0, 0, 0], 0], 6], [[[5], 3], 0]],
      speed: () => [[range(100_000, () => 1), 50_000], 50_001],
      hints: [
        'Сумма куска от i до j равна разности двух «сумм с начала массива». Каких?|The sum from i to j is the difference of two “sums from the start.” Which two?|i부터 j까지의 합은 "처음부터의 합" 두 개의 차이입니다. 어떤 두 개일까요?',
        'Сейчас сумма с начала равна 10, а k = 3. Сколько раз раньше сумма была равна 7?|The sum so far is 10 and k = 3. How many times was the sum 7 before?|지금까지 합이 10이고 k = 3이면, 이전에 합이 7이었던 적은 몇 번일까요?',
        'Иди по массиву, копи сумму и храни в хеш-таблице, сколько раз встречалась каждая сумма. К ответу прибавляй количество сумм, равных (сумма − k). Начни с записи «0 встречался один раз».|Walk the array, add up the sum and count in a hash map how often each sum occurred. Add the count of (sum − k) to the answer. Start with “0 occurred once.”|배열을 지나며 합을 누적하고 각 합이 나온 횟수를 해시에 셉니다. (합 − k)의 횟수를 답에 더하세요. "0이 한 번 나왔다"로 시작합니다.',
      ],
      cost: ['O(n)', 'O(n)'],
      js: `function subarraySum(nums, k) {
  const times = new Map([[0, 1]]);
  let sum = 0, found = 0;
  for (const number of nums) {
    sum += number;
    found += times.get(sum - k) ?? 0;
    times.set(sum, (times.get(sum) ?? 0) + 1);
  }
  return found;
}`,
      py: `def subarray_sum(nums, k):
    times = defaultdict(int, {0: 1})
    total = found = 0
    for number in nums:
        total += number
        found += times[total - k]
        times[total] += 1
    return found`,
    },
    {
      id: 'longest-consecutive', leetcode: 128, title: 'Longest Consecutive Sequence', level: 'Medium', name: 'longestConsecutive', args: 'nums:int[]', returns: 'int',
      text: 'Найди длину самой длинной цепочки чисел, идущих подряд: 1, 2, 3, 4. В массиве они могут стоять где угодно. Нужно быстрее, чем с сортировкой.|Find the length of the longest run of consecutive numbers such as 1, 2, 3, 4. They may stand anywhere in the array. It has to be faster than sorting.|1, 2, 3, 4처럼 연속된 수로 이루어진 가장 긴 줄의 길이를 구하세요. 배열 안의 위치는 상관없습니다. 정렬보다 빨라야 합니다.',
      cases: [[[[100, 4, 200, 1, 3, 2]], 4], [[[0, 3, 7, 2, 5, 8, 4, 6, 0, 1]], 9], [[[]], 0], [[[1, 1, 1]], 1], [[[-2, 0, -1]], 3]],
      speed: () => [[range(100_000, index => 100_000 - index)], 100_000],
      hints: [
        'Положи все числа в множество. Как быстро узнать, есть ли рядом следующее число?|Put all the numbers into a set. How fast can you tell whether the next number exists?|모든 수를 집합에 넣으세요. 다음 수가 있는지 얼마나 빨리 알 수 있을까요?',
        'Если начинать счёт с каждого числа, цепочка 1…1000 будет пройдена тысячу раз. С какого числа начинать достаточно?|If you count from every number, the run 1…1000 is walked a thousand times. From which number is it enough to start?|모든 수에서 세기 시작하면 1…1000을 천 번 지나갑니다. 어떤 수에서만 시작하면 될까요?',
        'Начинай цепочку только с числа x, для которого нет x − 1. Дальше иди x + 1, x + 2, пока они есть в множестве. Каждое число посещается один раз, поэтому это O(n).|Start a run only at a number x for which x − 1 is missing. Then go x + 1, x + 2 while they are in the set. Every number is visited once, so it is O(n).|x − 1이 없는 x에서만 시작하세요. 그리고 x + 1, x + 2가 집합에 있는 동안 이어 갑니다. 각 수를 한 번만 지나므로 O(n)입니다.',
      ],
      cost: ['O(n)', 'O(n)'],
      js: `function longestConsecutive(nums) {
  const all = new Set(nums);
  let best = 0;
  for (const start of all) {
    if (all.has(start - 1)) continue;
    let end = start;
    while (all.has(end + 1)) end++;
    best = Math.max(best, end - start + 1);
  }
  return best;
}`,
      py: `def longest_consecutive(nums):
    everything = set(nums)
    best = 0
    for start in everything:
        if start - 1 in everything:
            continue
        end = start
        while end + 1 in everything:
            end += 1
        best = max(best, end - start + 1)
    return best`,
    },
    {
      id: 'product-except-self', leetcode: 238, title: 'Product of Array Except Self', level: 'Medium', name: 'productExceptSelf', args: 'nums:int[]', returns: 'int[]',
      text: 'Для каждого места верни произведение всех остальных чисел массива. Делить нельзя.|For every position return the product of all the other numbers. Division is not allowed.|각 위치마다 나머지 모든 수의 곱을 반환하세요. 나눗셈은 쓸 수 없습니다.',
      cases: [[[[1, 2, 3, 4]], [24, 12, 8, 6]], [[[-1, 1, 0, -3, 3]], [0, 0, 9, 0, 0]], [[[0, 0, 5]], [0, 0, 0]], [[[2, 3]], [3, 2]]],
      speed: () => [[range(100_000, () => 1)], range(100_000, () => 1)],
      hints: [
        '«Все остальные» это всё, что левее, и всё, что правее.|“All the others” means everything to the left and everything to the right.|"나머지 전부"는 왼쪽 전부와 오른쪽 전부입니다.',
        'Произведение всего, что левее, легко накопить за один проход. А правее?|The product of everything to the left is easy to collect in one pass. And to the right?|왼쪽 전부의 곱은 한 번 지나며 모을 수 있습니다. 오른쪽은요?',
        'Первый проход слева направо: запиши в ответ произведение всего левее. Второй проход справа налево: домножь на произведение всего правее.|First pass, left to right: write the product of everything to the left. Second pass, right to left: multiply by the product of everything to the right.|첫 번째는 왼쪽에서 오른쪽으로 왼쪽의 곱을 적고, 두 번째는 오른쪽에서 왼쪽으로 오른쪽의 곱을 곱합니다.',
      ],
      cost: ['O(n)', 'O(1)'],
      js: `function productExceptSelf(nums) {
  const answer = [];
  let left = 1;
  for (const number of nums) { answer.push(left); left *= number; }
  let right = 1;
  for (let i = nums.length - 1; i >= 0; i--) { answer[i] *= right; right *= nums[i]; }
  return answer;
}`,
      py: `def product_except_self(nums):
    answer, left = [], 1
    for number in nums:
        answer.append(left)
        left *= number
    right = 1
    for i in range(len(nums) - 1, -1, -1):
        answer[i] *= right
        right *= nums[i]
    return answer`,
    },
    {
      id: 'valid-sudoku', leetcode: 36, title: 'Valid Sudoku', level: 'Medium', name: 'isValidSudoku', args: 'board:str[][]', returns: 'bool',
      text: 'Поле судоку 9 × 9, пустая клетка это точка. Проверь, что ни одна цифра не повторяется в строке, в столбце и в квадрате 3 × 3. Решать судоку не нужно.|A 9 × 9 sudoku board, an empty cell is a dot. Check that no digit repeats in a row, a column or a 3 × 3 square. You do not have to solve it.|9 × 9 스도쿠판이고 빈칸은 점입니다. 행, 열, 3 × 3 칸에 같은 숫자가 반복되지 않는지 확인하세요. 풀 필요는 없습니다.',
      cases: [
        [[['53..7....', '6..195...', '.98....6.', '8...6...3', '4..8.3..1', '7...2...6', '.6....28.', '...419..5', '....8..79'].map(row => [...row])], true],
        [[['83..7....', '6..195...', '.98....6.', '8...6...3', '4..8.3..1', '7...2...6', '.6....28.', '...419..5', '....8..79'].map(row => [...row])], false],
        [[['1........', '.1.......', ...range(7, () => '.........') as string[]].map(row => [...row])], false],
        [[range(9, () => [...'.........'])], true],
      ],
      hints: [
        'Для каждой строки, столбца и квадрата нужно помнить, какие цифры уже были.|For every row, column and square you have to remember which digits you have seen.|각 행, 열, 칸마다 이미 나온 숫자를 기억해야 합니다.',
        'Как по номеру строки и столбца понять, в каком ты квадрате? Попробуй деление на 3.|How do the row and the column tell you the square? Try dividing by 3.|행과 열 번호로 어느 칸인지 어떻게 알까요? 3으로 나눠 보세요.',
        'Пройди поле один раз. Для цифры d в клетке (r, c) положи в множество три записи: «d в строке r», «d в столбце c», «d в квадрате r/3, c/3». Если запись уже есть, поле неверное.|Walk the board once. For digit d in cell (r, c) add three records to a set: “d in row r,” “d in column c,” “d in square r/3, c/3.” If a record exists already, the board is invalid.|판을 한 번 지나갑니다. (r, c)의 숫자 d마다 "r행의 d", "c열의 d", "r/3, c/3 칸의 d" 세 기록을 집합에 넣고, 이미 있으면 잘못된 판입니다.',
      ],
      cost: ['O(81)', 'O(81)'],
      js: `function isValidSudoku(board) {
  const seen = new Set();
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      const digit = board[r][c];
      if (digit === '.') continue;
      const square = Math.floor(r / 3) * 3 + Math.floor(c / 3);
      for (const record of ['row' + r + digit, 'col' + c + digit, 'box' + square + digit]) {
        if (seen.has(record)) return false;
        seen.add(record);
      }
    }
  }
  return true;
}`,
      py: `def is_valid_sudoku(board):
    seen = set()
    for r in range(9):
        for c in range(9):
            digit = board[r][c]
            if digit == ".":
                continue
            for record in (("row", r, digit), ("col", c, digit), ("box", r // 3, c // 3, digit)):
                if record in seen:
                    return False
                seen.add(record)
    return True`,
    },
  ],
}

export const POINTERS: Group = {
  id: 'pointers', learn: 'sliding-window', name: 'Два указателя|Two pointers|투 포인터',
  sign: 'Массив отсортирован, или нужно сравнить начало и конец? Поставь два указателя и двигай тот, который может улучшить ответ.|The array is sorted, or you compare the beginning with the end? Put two pointers and move the one that can improve the answer.|배열이 정렬되어 있거나 앞과 뒤를 비교해야 하나요? 포인터 두 개를 두고 답을 개선할 수 있는 쪽을 움직이세요.',
  problems: [
    {
      id: 'valid-palindrome-2', leetcode: 680, title: 'Valid Palindrome II', level: 'Easy', name: 'validPalindrome', args: 's:str', returns: 'bool',
      text: 'Можно ли удалить не больше одной буквы, чтобы строка читалась одинаково слева направо и справа налево?|Can you delete at most one letter so that the string reads the same from both ends?|글자를 최대 하나 지워서 앞뒤로 똑같이 읽히게 만들 수 있나요?',
      cases: [[['aba'], true], [['abca'], true], [['abc'], false], [['deeee'], true], [['cbbcc'], true], [['eedede'], true]],
      speed: () => [[`${'a'.repeat(50_000)}b${'a'.repeat(50_001)}`], true],
      hints: [
        'Поставь указатели на края и двигай навстречу, пока буквы равны.|Put pointers at both ends and move them together while the letters match.|양 끝에 포인터를 두고 글자가 같은 동안 안쪽으로 움직이세요.',
        'Буквы не совпали. Какие две буквы имеет смысл удалить?|The letters differ. Which two letters are worth deleting?|글자가 다릅니다. 지워 볼 만한 두 글자는 무엇일까요?',
        'При первом несовпадении попробуй два варианта: пропустить левую букву или правую. Остаток должен быть обычным палиндромом. Второй раз удалять уже нельзя.|At the first mismatch try two options: skip the left letter or the right one. The rest must be a plain palindrome. You cannot delete a second time.|처음 다른 곳에서 왼쪽 글자를 건너뛰거나 오른쪽 글자를 건너뛰어 봅니다. 나머지는 완전한 회문이어야 합니다.',
      ],
      cost: ['O(n)', 'O(1)'],
      js: `function validPalindrome(s) {
  const isPalindrome = (left, right) => {
    while (left < right) if (s[left++] !== s[right--]) return false;
    return true;
  };
  let left = 0, right = s.length - 1;
  while (left < right) {
    if (s[left] !== s[right]) return isPalindrome(left + 1, right) || isPalindrome(left, right - 1);
    left++; right--;
  }
  return true;
}`,
      py: `def valid_palindrome(s):
    def is_palindrome(left, right):
        while left < right:
            if s[left] != s[right]:
                return False
            left, right = left + 1, right - 1
        return True

    left, right = 0, len(s) - 1
    while left < right:
        if s[left] != s[right]:
            return is_palindrome(left + 1, right) or is_palindrome(left, right - 1)
        left, right = left + 1, right - 1
    return True`,
    },
    {
      id: 'three-sum', leetcode: 15, title: '3Sum', level: 'Medium', name: 'threeSum', args: 'nums:int[]', returns: 'int[][]', order: 'deep',
      text: 'Найди все тройки чисел с суммой 0. Одинаковые тройки не повторяй. Порядок не важен.|Find all triples of numbers that add up to 0. Do not repeat equal triples. The order does not matter.|합이 0인 세 수의 조합을 모두 찾으세요. 같은 조합은 한 번만, 순서는 상관없습니다.',
      cases: [[[[-1, 0, 1, 2, -1, -4]], [[-1, -1, 2], [-1, 0, 1]]], [[[0, 1, 1]], []], [[[0, 0, 0, 0]], [[0, 0, 0]]], [[[-2, 0, 0, 2, 2]], [[-2, 0, 2]]], [[[3, -2, 1, 0]], []]],
      speed: () => [[range(3000, index => index + 1)], []],
      hints: [
        'Закрепи одно число. Осталось найти два числа с известной суммой.|Fix one number. Now you need two numbers with a known sum.|한 수를 고정하면 합이 정해진 두 수를 찾는 문제가 됩니다.',
        'Отсортируй массив. Тогда пару с нужной суммой находят два указателя с краёв.|Sort the array. Then two pointers from the ends find the pair.|배열을 정렬하면 양 끝의 두 포인터로 짝을 찾을 수 있습니다.',
        'Для каждого числа в отсортированном массиве двигай два указателя: сумма мала, двигай левый; велика, двигай правый. Чтобы не было повторов, пропускай число, равное предыдущему.|For each number of the sorted array move two pointers: the sum is too small, move the left one; too big, move the right one. To avoid repeats skip a number equal to the previous one.|정렬된 배열의 각 수마다 합이 작으면 왼쪽, 크면 오른쪽 포인터를 움직입니다. 중복을 막으려면 바로 앞과 같은 수는 건너뜁니다.',
      ],
      cost: ['O(n²)', 'O(1)'],
      js: `function threeSum(nums) {
  nums.sort((a, b) => a - b);
  const found = [];
  for (let i = 0; i < nums.length - 2 && nums[i] <= 0; i++) {
    if (i > 0 && nums[i] === nums[i - 1]) continue;
    let left = i + 1, right = nums.length - 1;
    while (left < right) {
      const sum = nums[i] + nums[left] + nums[right];
      if (sum < 0) left++;
      else if (sum > 0) right--;
      else {
        found.push([nums[i], nums[left], nums[right]]);
        left++;
        while (left < right && nums[left] === nums[left - 1]) left++;
      }
    }
  }
  return found;
}`,
      py: `def three_sum(nums):
    nums.sort()
    found = []
    for i, first in enumerate(nums):
        if first > 0:
            break
        if i > 0 and first == nums[i - 1]:
            continue
        left, right = i + 1, len(nums) - 1
        while left < right:
            total = first + nums[left] + nums[right]
            if total < 0:
                left += 1
            elif total > 0:
                right -= 1
            else:
                found.append([first, nums[left], nums[right]])
                left += 1
                while left < right and nums[left] == nums[left - 1]:
                    left += 1
    return found`,
    },
    {
      id: 'container-water', leetcode: 11, title: 'Container With Most Water', level: 'Medium', name: 'maxArea', args: 'heights:int[]', returns: 'int',
      text: 'Числа это высоты стенок, стоящих через один метр. Выбери две стенки, между которыми поместится больше всего воды, и верни её количество. Воду держит более низкая стенка.|The numbers are heights of walls one metre apart. Choose two walls that hold the most water between them and return the amount. The lower wall sets the level.|숫자는 1미터 간격으로 선 벽의 높이입니다. 물을 가장 많이 담는 두 벽을 골라 그 양을 반환하세요. 낮은 벽이 수위를 정합니다.',
      cases: [[[[1, 8, 6, 2, 5, 4, 8, 3, 7]], 49], [[[1, 1]], 1], [[[4, 3, 2, 1, 4]], 16], [[[1, 2, 1]], 2], [[[2, 3, 10, 5, 7, 8, 9]], 36]],
      speed: () => [[range(100_000, () => 1)], 99_999],
      hints: [
        'Начни с самых дальних стенок: ширина максимальна.|Start with the outermost walls: the width is the greatest.|가장 바깥 벽에서 시작하세요. 폭이 가장 넓습니다.',
        'Ширина дальше только уменьшается. Какую стенку бессмысленно оставлять?|From here the width only shrinks. Which wall is pointless to keep?|이제 폭은 줄기만 합니다. 어느 벽을 남기는 것이 의미 없을까요?',
        'Посчитай площадь и сдвинь более низкую стенку. С ней больше воды уже не будет: уровень задаёт она, а ширина станет меньше. Повторяй, пока указатели не встретятся.|Compute the area and move the lower wall. With it you can never hold more: it sets the level and the width shrinks. Repeat until the pointers meet.|넓이를 계산하고 낮은 벽을 옮기세요. 그 벽으로는 더 담을 수 없습니다. 수위는 그 벽이 정하고 폭은 줄기 때문입니다. 포인터가 만날 때까지 반복합니다.',
      ],
      cost: ['O(n)', 'O(1)'],
      js: `function maxArea(heights) {
  let left = 0, right = heights.length - 1, best = 0;
  while (left < right) {
    best = Math.max(best, Math.min(heights[left], heights[right]) * (right - left));
    if (heights[left] < heights[right]) left++;
    else right--;
  }
  return best;
}`,
      py: `def max_area(heights):
    left, right, best = 0, len(heights) - 1, 0
    while left < right:
        best = max(best, min(heights[left], heights[right]) * (right - left))
        if heights[left] < heights[right]:
            left += 1
        else:
            right -= 1
    return best`,
    },
    {
      id: 'sort-colors', leetcode: 75, title: 'Sort Colors', level: 'Medium', name: 'sortColors', args: 'colors:int[]', returns: 'void',
      text: 'В массиве только 0, 1 и 2. Отсортируй его на месте за один проход: измени сам массив, возвращать ничего не нужно. Готовую сортировку не используй.|The array holds only 0, 1 and 2. Sort it in place in one pass: change the array itself and return nothing. Do not use a built-in sort.|배열에는 0, 1, 2만 있습니다. 한 번만 지나며 제자리에서 정렬하세요. 배열 자체를 바꾸고 아무것도 반환하지 않습니다. 내장 정렬은 쓰지 마세요.',
      cases: [[[[2, 0, 2, 1, 1, 0]], [0, 0, 1, 1, 2, 2]], [[[2, 0, 1]], [0, 1, 2]], [[[0]], [0]], [[[1, 1, 0]], [0, 1, 1]], [[[2, 2, 0, 0]], [0, 0, 2, 2]]],
      hints: [
        'Нули должны оказаться слева, двойки справа. Что тогда с единицами?|Zeros belong on the left, twos on the right. What happens to the ones?|0은 왼쪽, 2는 오른쪽에 있어야 합니다. 그러면 1은 어떻게 될까요?',
        'Держи две границы: где кончаются нули и где начинаются двойки.|Keep two borders: where the zeros end and where the twos begin.|0이 끝나는 곳과 2가 시작되는 곳, 두 경계를 두세요.',
        'Третий указатель идёт по массиву. 0 меняй с левой границей и иди дальше. 2 меняй с правой границей и останься на месте: что пришло справа, ещё не проверено. 1 просто пропускай.|A third pointer walks the array. Swap 0 with the left border and go on. Swap 2 with the right border and stay: what came from the right is not checked yet. Just pass 1.|세 번째 포인터가 배열을 지나갑니다. 0은 왼쪽 경계와 바꾸고 전진, 2는 오른쪽 경계와 바꾸고 그대로 멈춥니다. 오른쪽에서 온 값은 아직 확인 전이니까요. 1은 지나갑니다.',
      ],
      cost: ['O(n)', 'O(1)'],
      js: `function sortColors(colors) {
  let low = 0, i = 0, high = colors.length - 1;
  while (i <= high) {
    if (colors[i] === 0) { [colors[low], colors[i]] = [colors[i], colors[low]]; low++; i++; }
    else if (colors[i] === 2) { [colors[high], colors[i]] = [colors[i], colors[high]]; high--; }
    else i++;
  }
}`,
      py: `def sort_colors(colors):
    low, i, high = 0, 0, len(colors) - 1
    while i <= high:
        if colors[i] == 0:
            colors[low], colors[i] = colors[i], colors[low]
            low, i = low + 1, i + 1
        elif colors[i] == 2:
            colors[high], colors[i] = colors[i], colors[high]
            high -= 1
        else:
            i += 1`,
    },
  ],
}

export const WINDOW: Group = {
  id: 'window', learn: 'sliding-window', name: 'Скользящее окно|Sliding window|슬라이딩 윈도우',
  sign: 'Нужен самый длинный или самый короткий непрерывный кусок с условием? Расширяй окно справа, а когда условие нарушено, сжимай слева.|You need the longest or shortest contiguous part with a condition? Grow the window on the right and shrink it on the left when the condition breaks.|조건을 만족하는 가장 길거나 짧은 연속 구간이 필요한가요? 오른쪽으로 넓히고 조건이 깨지면 왼쪽을 줄이세요.',
  problems: [
    {
      id: 'longest-unique-substring', leetcode: 3, title: 'Longest Substring Without Repeating Characters', level: 'Medium', name: 'lengthOfLongestSubstring', args: 's:str', returns: 'int',
      text: 'Найди длину самого длинного непрерывного куска строки, в котором все символы разные.|Find the length of the longest contiguous part of the string in which all characters differ.|모든 문자가 서로 다른 가장 긴 연속 구간의 길이를 구하세요.',
      cases: [[['abcabcbb'], 3], [['bbbbb'], 1], [['pwwkew'], 3], [[''], 0], [['abba'], 2], [['tmmzuxt'], 5]],
      speed: () => [['abcdefghijklmnopqrstuvwxyz'.repeat(4000)], 26],
      hints: [
        'Держи окно без повторов. Что делать, когда приходит буква, которая в нём уже есть?|Keep a window without repeats. What do you do when a letter arrives that is already inside?|반복이 없는 창을 유지하세요. 이미 창 안에 있는 글자가 오면 어떻게 할까요?',
        'Левый край можно сдвинуть сразу, если помнить, где эта буква стояла.|The left edge can jump at once if you remember where that letter was.|그 글자의 위치를 기억하면 왼쪽 끝을 한 번에 옮길 수 있습니다.',
        'Храни последнее место каждой буквы. Если оно внутри окна, поставь левый край сразу за ним. Осторожно: назад левый край не двигается, проверь на «abba».|Store the last position of every letter. If it is inside the window, put the left edge right after it. Careful: the left edge never moves back, check it on “abba.”|각 글자의 마지막 위치를 저장하고, 창 안이라면 왼쪽 끝을 그 바로 뒤로 옮깁니다. 왼쪽 끝은 뒤로 가지 않습니다. "abba"로 확인해 보세요.',
      ],
      cost: ['O(n)', 'O(k)'],
      js: `function lengthOfLongestSubstring(s) {
  const last = new Map();
  let left = 0, best = 0;
  for (let right = 0; right < s.length; right++) {
    if ((last.get(s[right]) ?? -1) >= left) left = last.get(s[right]) + 1;
    last.set(s[right], right);
    best = Math.max(best, right - left + 1);
  }
  return best;
}`,
      py: `def length_of_longest_substring(s):
    last = {}
    left = best = 0
    for right, letter in enumerate(s):
        if last.get(letter, -1) >= left:
            left = last[letter] + 1
        last[letter] = right
        best = max(best, right - left + 1)
    return best`,
    },
    {
      id: 'longest-ones', leetcode: 1004, title: 'Max Consecutive Ones III', level: 'Medium', name: 'longestOnes', args: 'nums:int[], k:int', returns: 'int',
      text: 'Массив из 0 и 1. Можно превратить не больше k нулей в единицы. Какой самый длинный кусок из одних единиц получится?|An array of 0 and 1. You may turn at most k zeros into ones. How long can a part made only of ones become?|0과 1로 된 배열에서 0을 최대 k개까지 1로 바꿀 수 있습니다. 1만으로 이루어진 구간은 최대 얼마나 길어질까요?',
      cases: [[[[1, 1, 1, 0, 0, 0, 1, 1, 1, 1, 0], 2], 6], [[[0, 0, 1, 1, 0, 0, 1, 1, 1, 0, 1, 1, 0, 0, 0, 1, 1, 1, 1], 3], 10], [[[0, 0, 0], 0], 0], [[[1, 1], 1], 2]],
      speed: () => [[range(100_000, () => 0), 50_000], 50_000],
      hints: [
        'Менять ничего не нужно. Переформулируй: самый длинный кусок, где нулей не больше k.|You do not have to change anything. Say it differently: the longest part with at most k zeros.|실제로 바꿀 필요는 없습니다. "0이 k개 이하인 가장 긴 구간"으로 바꿔 말해 보세요.',
        'Расширяй окно вправо и считай нули внутри.|Grow the window to the right and count the zeros inside.|창을 오른쪽으로 넓히며 안의 0을 세세요.',
        'Когда нулей стало больше k, двигай левый край, пока лишний ноль не выйдет из окна. После каждого шага сравни длину окна с лучшей.|When there are more than k zeros, move the left edge until the extra zero has left. After every step compare the length with the best one.|0이 k개를 넘으면 넘친 0이 나갈 때까지 왼쪽 끝을 옮기고, 매번 창의 길이를 최댓값과 비교합니다.',
      ],
      cost: ['O(n)', 'O(1)'],
      js: `function longestOnes(nums, k) {
  let left = 0, zeros = 0, best = 0;
  for (let right = 0; right < nums.length; right++) {
    if (nums[right] === 0) zeros++;
    while (zeros > k) if (nums[left++] === 0) zeros--;
    best = Math.max(best, right - left + 1);
  }
  return best;
}`,
      py: `def longest_ones(nums, k):
    left = zeros = best = 0
    for right, number in enumerate(nums):
        zeros += number == 0
        while zeros > k:
            zeros -= nums[left] == 0
            left += 1
        best = max(best, right - left + 1)
    return best`,
    },
    {
      id: 'min-window', leetcode: 76, title: 'Minimum Window Substring', level: 'Hard', name: 'minWindow', args: 's:str, t:str', returns: 'str',
      text: 'Найди в строке s самый короткий кусок, в котором есть все буквы строки t. Если буква в t встречается дважды, в куске она тоже нужна дважды. Если такого куска нет, верни пустую строку.|Find the shortest part of s that contains all the letters of t. A letter that occurs twice in t is needed twice. If there is no such part, return an empty string.|s에서 t의 모든 글자를 포함하는 가장 짧은 구간을 찾으세요. t에 두 번 나온 글자는 두 번 필요합니다. 없으면 빈 문자열을 반환합니다.',
      cases: [[['ADOBECODEBANC', 'ABC'], 'BANC'], [['a', 'a'], 'a'], [['a', 'aa'], ''], [['aaflslflsldkalskaaa', 'aaa'], 'aaa'], [['bba', 'ab'], 'ba']],
      speed: () => [[`${'a'.repeat(100_000)}b`, 'ab'], 'ab'],
      hints: [
        'Расширяй окно вправо, пока в нём не соберутся все буквы. Что дальше?|Grow the window to the right until all the letters are inside. What next?|모든 글자가 들어올 때까지 창을 오른쪽으로 넓히세요. 그다음은요?',
        'Когда всё собрано, сжимай слева, пока условие ещё выполняется.|When everything is inside, shrink from the left while the condition still holds.|다 모였으면 조건이 유지되는 동안 왼쪽에서 줄이세요.',
        'Посчитай, сколько каких букв нужно, и держи одно число: сколько букв ещё не хватает. Стало 0: запоминай окно и сжимай слева. Стало больше 0: снова расширяй.|Count how many of each letter you need and keep one number: how many letters are still missing. At 0 remember the window and shrink it. Above 0 grow it again.|필요한 글자 수를 세고 "아직 부족한 글자 수" 하나를 유지합니다. 0이면 창을 기억하고 왼쪽을 줄이고, 0보다 크면 다시 넓힙니다.',
      ],
      cost: ['O(n)', 'O(k)'],
      js: `function minWindow(s, t) {
  const need = new Map();
  for (const letter of t) need.set(letter, (need.get(letter) ?? 0) + 1);
  let missing = t.length, left = 0, start = 0, best = Infinity;
  for (let right = 0; right < s.length; right++) {
    const count = need.get(s[right]) ?? 0;
    if (count > 0) missing--;
    need.set(s[right], count - 1);
    while (missing === 0) {
      if (right - left + 1 < best) { best = right - left + 1; start = left; }
      const out = s[left++];
      need.set(out, need.get(out) + 1);
      if (need.get(out) > 0) missing++;
    }
  }
  return best === Infinity ? '' : s.slice(start, start + best);
}`,
      py: `def min_window(s, t):
    need, missing = Counter(t), len(t)
    left = start = 0
    best = inf
    for right, letter in enumerate(s):
        missing -= need[letter] > 0
        need[letter] -= 1
        while missing == 0:
            if right - left + 1 < best:
                best, start = right - left + 1, left
            out = s[left]
            need[out] += 1
            missing += need[out] > 0
            left += 1
    return "" if best == inf else s[start:start + best]`,
    },
  ],
}

export const STACK: Group = {
  id: 'stack', learn: 'stack', name: 'Стек|Stack|스택',
  sign: 'Нужно вернуться к последнему незакрытому, или найти ближайшее большее число? Складывай ожидающих в стек: последний пришёл, первый вышел.|You return to the last thing still open, or look for the nearest greater number? Keep the waiting ones on a stack: last in, first out.|마지막으로 열린 것으로 돌아가거나 가장 가까운 더 큰 수를 찾나요? 기다리는 것을 스택에 쌓으세요. 나중에 온 것이 먼저 나갑니다.',
  problems: [
    {
      id: 'valid-parentheses', leetcode: 20, title: 'Valid Parentheses', level: 'Easy', name: 'isValid', args: 's:str', returns: 'bool',
      text: 'Строка из скобок (), [] и {}. Проверь, что каждая скобка закрыта скобкой того же вида и в правильном порядке.|A string of the brackets (), [] and {}. Check that every bracket is closed by one of the same kind and in the right order.|(), [], {}로 된 문자열입니다. 모든 괄호가 같은 종류로, 올바른 순서로 닫혔는지 확인하세요.',
      cases: [[['()[]{}'], true], [['([)]'], false], [['{[]}'], true], [['(('], false], [[']'], false], [[''], true]],
      hints: [
        'Пришла закрывающая скобка. С какой открывающей её сравнивать?|A closing bracket arrives. Which opening one do you compare it with?|닫는 괄호가 왔습니다. 어떤 여는 괄호와 비교해야 할까요?',
        'С последней ещё не закрытой. Какая структура отдаёт последнее положенное?|With the last one still open. Which structure gives back the last thing you put in?|아직 닫히지 않은 마지막 괄호입니다. 마지막에 넣은 것을 돌려주는 구조는 무엇일까요?',
        'Открывающую клади в стек. На закрывающей сними верх и проверь, что это её пара. Стек пуст раньше времени или не пуст в конце: ответ «нет».|Push an opening bracket. On a closing one pop the top and check that they match. A stack that is empty too early or not empty at the end means “no.”|여는 괄호는 쌓고, 닫는 괄호가 오면 맨 위를 꺼내 짝인지 확인합니다. 너무 일찍 비거나 끝에 남아 있으면 false입니다.',
      ],
      cost: ['O(n)', 'O(n)'],
      js: `function isValid(s) {
  const pair = { ')': '(', ']': '[', '}': '{' };
  const open = [];
  for (const bracket of s) {
    if (!(bracket in pair)) open.push(bracket);
    else if (open.pop() !== pair[bracket]) return false;
  }
  return open.length === 0;
}`,
      py: `def is_valid(s):
    pair = {")": "(", "]": "[", "}": "{"}
    opened = []
    for bracket in s:
        if bracket not in pair:
            opened.append(bracket)
        elif not opened or opened.pop() != pair[bracket]:
            return False
    return not opened`,
    },
    {
      id: 'daily-temperatures', leetcode: 739, title: 'Daily Temperatures', level: 'Medium', name: 'dailyTemperatures', args: 'temperatures:int[]', returns: 'int[]',
      text: 'Для каждого дня верни, через сколько дней станет теплее. Если теплее уже не станет, верни 0.|For every day return how many days you wait until it gets warmer. If it never does, return 0.|각 날마다 더 따뜻해질 때까지 며칠 기다려야 하는지 반환하세요. 더 따뜻해지지 않으면 0입니다.',
      cases: [[[[73, 74, 75, 71, 69, 72, 76, 73]], [1, 1, 4, 2, 1, 1, 0, 0]], [[[30, 40, 50]], [1, 1, 0]], [[[90, 80, 70]], [0, 0, 0]], [[[50, 50, 60]], [2, 1, 0]]],
      speed: () => [[[...range(80_000, () => 50), 60]], [...range(80_000, index => 80_000 - index), 0]],
      hints: [
        'Сегодня 75. Каким прошлым дням это даёт ответ?|Today it is 75. Which earlier days get their answer from that?|오늘 75도입니다. 이 값이 답이 되는 지난 날들은 언제일까요?',
        'Держи список дней, которые ещё ждут тепла. В каком порядке идут их температуры?|Keep a list of the days still waiting for warmth. In which order are their temperatures?|아직 따뜻해지기를 기다리는 날들을 모아 두세요. 그 온도는 어떤 순서일까요?',
        'В стеке лежат номера ждущих дней, температура в нём не растёт. Пришёл новый день: пока он теплее верхнего, снимай верхний и записывай разницу номеров. Потом положи новый день.|The stack holds the numbers of waiting days, their temperatures never rise. While the new day is warmer than the top, pop it and write the difference of the numbers. Then push the new day.|스택에는 기다리는 날의 번호가 있고 온도는 올라가지 않습니다. 새 날이 맨 위보다 따뜻하면 꺼내어 번호 차이를 적고, 그다음 새 날을 넣습니다.',
      ],
      cost: ['O(n)', 'O(n)'],
      js: `function dailyTemperatures(temperatures) {
  const answer = new Array(temperatures.length).fill(0);
  const waiting = [];
  temperatures.forEach((degrees, day) => {
    while (waiting.length && temperatures[waiting.at(-1)] < degrees) {
      const past = waiting.pop();
      answer[past] = day - past;
    }
    waiting.push(day);
  });
  return answer;
}`,
      py: `def daily_temperatures(temperatures):
    answer = [0] * len(temperatures)
    waiting = []
    for day, degrees in enumerate(temperatures):
        while waiting and temperatures[waiting[-1]] < degrees:
            past = waiting.pop()
            answer[past] = day - past
        waiting.append(day)
    return answer`,
    },
  ],
}

export const SEARCH: Group = {
  id: 'search', learn: 'binary-search', name: 'Бинарный поиск|Binary search|이진 탐색',
  sign: 'Данные отсортированы, или ответ это число, для которого «меньше нельзя, больше можно»? Проверяй середину и отбрасывай половину.|The data is sorted, or the answer is a number where “less fails, more works”? Test the middle and drop half.|데이터가 정렬되어 있거나 "이보다 작으면 안 되고 크면 되는" 수가 답인가요? 가운데를 확인하고 절반을 버리세요.',
  problems: [
    {
      id: 'search-rotated', leetcode: 33, title: 'Search in Rotated Sorted Array', level: 'Medium', name: 'search', args: 'nums:int[], target:int', returns: 'int',
      text: 'Отсортированный массив разрезали в одном месте и поменяли части: 4 5 6 7 0 1 2. Числа не повторяются. Верни номер target или −1. Нужно O(log n).|A sorted array was cut in one place and the parts were swapped: 4 5 6 7 0 1 2. No number repeats. Return the index of target or −1. It has to be O(log n).|정렬된 배열을 한 곳에서 잘라 앞뒤를 바꿨습니다: 4 5 6 7 0 1 2. 중복은 없습니다. target의 인덱스나 −1을 반환하세요. O(log n)이어야 합니다.',
      cases: [[[[4, 5, 6, 7, 0, 1, 2], 0], 4], [[[4, 5, 6, 7, 0, 1, 2], 3], -1], [[[1], 0], -1], [[[3, 1], 1], 1], [[[5, 1, 3], 5], 0], [[[1, 2, 3], 3], 2]],
      hints: [
        'Посмотри на середину. Одна из половин точно отсортирована. Как понять, какая?|Look at the middle. One of the halves is certainly sorted. How can you tell which?|가운데를 보세요. 두 절반 중 하나는 반드시 정렬되어 있습니다. 어느 쪽인지 어떻게 알까요?',
        'Если nums[left] ≤ nums[mid], левая половина отсортирована.|If nums[left] ≤ nums[mid], the left half is sorted.|nums[left] ≤ nums[mid]이면 왼쪽 절반이 정렬되어 있습니다.',
        'В отсортированной половине легко проверить, лежит ли target между её краями. Если да, иди туда, иначе в другую половину.|In the sorted half it is easy to check whether target lies between its ends. If so, go there, otherwise to the other half.|정렬된 절반에서는 target이 양 끝 사이에 있는지 쉽게 확인할 수 있습니다. 있으면 그쪽, 아니면 반대쪽으로 갑니다.',
      ],
      cost: ['O(log n)', 'O(1)'],
      js: `function search(nums, target) {
  let left = 0, right = nums.length - 1;
  while (left <= right) {
    const mid = (left + right) >> 1;
    if (nums[mid] === target) return mid;
    if (nums[left] <= nums[mid]) {
      if (nums[left] <= target && target < nums[mid]) right = mid - 1;
      else left = mid + 1;
    } else if (nums[mid] < target && target <= nums[right]) left = mid + 1;
    else right = mid - 1;
  }
  return -1;
}`,
      py: `def search(nums, target):
    left, right = 0, len(nums) - 1
    while left <= right:
        mid = (left + right) // 2
        if nums[mid] == target:
            return mid
        if nums[left] <= nums[mid]:
            if nums[left] <= target < nums[mid]:
                right = mid - 1
            else:
                left = mid + 1
        elif nums[mid] < target <= nums[right]:
            left = mid + 1
        else:
            right = mid - 1
    return -1`,
    },
    {
      id: 'eating-speed', leetcode: 875, title: 'Koko Eating Bananas', level: 'Medium', name: 'minEatingSpeed', args: 'piles:int[], hours:int', returns: 'int',
      text: 'Обезьяна ест k бананов в час, каждый час из одной кучи. Если в куче осталось меньше k, она доедает её и ждёт следующего часа. При каком наименьшем k она съест все кучи за hours часов?|A monkey eats k bananas an hour, every hour from one pile. If fewer than k are left, it finishes the pile and waits for the next hour. What is the smallest k to eat all the piles in the given hours?|원숭이는 한 시간에 한 더미에서 바나나 k개를 먹습니다. k개보다 적게 남으면 다 먹고 다음 시간을 기다립니다. 주어진 시간 안에 모두 먹는 가장 작은 k는?',
      cases: [[[[3, 6, 7, 11], 8], 4], [[[30, 11, 23, 4, 20], 5], 30], [[[30, 11, 23, 4, 20], 6], 23], [[[1], 1], 1], [[[9], 3], 3]],
      speed: () => [[range(1000, () => 1_000_000_000), 2000], 500_000_000],
      hints: [
        'Для выбранного k легко посчитать, сколько часов нужно.|For a chosen k it is easy to count the hours.|k를 정하면 필요한 시간은 쉽게 계산됩니다.',
        'Если k подходит, подходит и любое большее. Значит, ответ это граница между «нет» и «да».|If k works, every larger one works too. So the answer is the border between “no” and “yes.”|k가 되면 더 큰 수도 됩니다. 답은 "안 됨"과 "됨"의 경계입니다.',
        'Ищи k бинарным поиском от 1 до самой большой кучи. Часы это сумма pile / k с округлением вверх. Успевает: пробуй меньше. Не успевает: больше.|Binary search k from 1 to the largest pile. The hours are the sum of pile / k rounded up. In time: try less. Too slow: try more.|1부터 가장 큰 더미까지 k를 이진 탐색합니다. 시간은 pile / k를 올림한 합입니다. 제때 끝나면 더 작게, 아니면 더 크게.',
      ],
      cost: ['O(n log m)', 'O(1)'],
      js: `function minEatingSpeed(piles, hours) {
  let low = 1, high = Math.max(...piles);
  while (low < high) {
    const k = Math.floor((low + high) / 2);
    const needed = piles.reduce((sum, pile) => sum + Math.ceil(pile / k), 0);
    if (needed <= hours) high = k;
    else low = k + 1;
  }
  return low;
}`,
      py: `def min_eating_speed(piles, hours):
    low, high = 1, max(piles)
    while low < high:
        k = (low + high) // 2
        needed = sum((pile + k - 1) // k for pile in piles)
        if needed <= hours:
            high = k
        else:
            low = k + 1
    return low`,
    },
    {
      id: 'time-map', leetcode: 981, title: 'Time Based Key-Value Store', level: 'Medium', name: 'TimeMap', methods: ['constructor()', 'set(key:str, value:str, time:int):void', 'get(key:str, time:int):str'],
      text: 'Хранилище, которое помнит историю. set записывает значение ключа в момент time, время в вызовах только растёт. get возвращает значение, которое действовало в момент time: последнее, записанное не позже. Если его нет, верни пустую строку.|A store that remembers history. set writes the value of a key at the moment time; the time only grows. get returns the value that was valid at time: the last one written no later. If there is none, return an empty string.|이력을 기억하는 저장소입니다. set은 time 시점의 값을 기록하고 시간은 커지기만 합니다. get은 time 시점에 유효했던 값, 즉 그 이전에 마지막으로 기록된 값을 반환합니다. 없으면 빈 문자열입니다.',
      cases: [
        [[['TimeMap'], ['set', 'price', '10', 1], ['get', 'price', 1], ['get', 'price', 3], ['set', 'price', '12', 4], ['get', 'price', 3], ['get', 'price', 4], ['get', 'price', 9]], [null, null, '10', '10', null, '10', '12', '12']],
        [[['TimeMap'], ['get', 'x', 5], ['set', 'x', 'a', 10], ['get', 'x', 5], ['get', 'x', 10], ['get', 'y', 10]], [null, '', null, '', 'a', '']],
      ],
      speed: () => [[['TimeMap'], ...range(30_000, index => ['set', 'k', `v${index}`, index * 2]), ...range(30_000, () => ['get', 'k', 1])], [null, ...range(30_000, () => null), ...range(30_000, () => 'v0')]],
      hints: [
        'Для каждого ключа храни список пар «время, значение». Почему он уже отсортирован?|Keep a list of pairs “time, value” for every key. Why is it sorted already?|키마다 (시간, 값) 목록을 두세요. 왜 이미 정렬되어 있을까요?',
        'Ищем последнюю запись, время которой не больше time. Список отсортирован, значит…|You need the last record whose time is not greater. The list is sorted, so…|시간이 time 이하인 마지막 기록을 찾습니다. 목록이 정렬되어 있으니…',
        'Бинарный поиск первого места, где время больше time. Ответ стоит прямо перед ним.|Binary search for the first place where the time is greater. The answer stands right before it.|시간이 time보다 큰 첫 자리를 이진 탐색하세요. 답은 바로 그 앞에 있습니다.',
      ],
      cost: ['O(log n)', 'O(n)'],
      js: `class TimeMap {
  constructor() { this.history = new Map(); }
  set(key, value, time) {
    if (!this.history.has(key)) this.history.set(key, []);
    this.history.get(key).push([time, value]);
  }
  get(key, time) {
    const records = this.history.get(key) ?? [];
    let low = 0, high = records.length;
    while (low < high) {
      const mid = (low + high) >> 1;
      if (records[mid][0] <= time) low = mid + 1;
      else high = mid;
    }
    return low ? records[low - 1][1] : '';
  }
}`,
      py: `class TimeMap:
    def __init__(self):
        self.times = defaultdict(list)
        self.values = defaultdict(list)

    def set(self, key, value, time):
        self.times[key].append(time)
        self.values[key].append(value)

    def get(self, key, time):
        place = bisect_right(self.times[key], time)
        return self.values[key][place - 1] if place else ""`,
    },
  ],
}
