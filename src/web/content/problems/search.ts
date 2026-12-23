// Backtracking, dynamic programming and greedy choices.
import type { Group, Json } from '../../code/problem.ts'

const range = (count: number, value: (index: number) => Json = index => index): Json[] => Array.from({ length: count }, (_, index) => value(index))

export const BACKTRACKING: Group = {
  id: 'backtracking', learn: 'dp', name: 'Перебор с возвратом|Backtracking|백트래킹',
  sign: 'Просят все варианты: подмножества, расстановки, пути? Сделай выбор, иди глубже, потом отмени выбор.|They want all options: subsets, arrangements, paths? Make a choice, go deeper, then undo it.|부분집합, 배치, 경로처럼 모든 경우를 요구하나요? 고르고, 더 들어가고, 되돌리세요.',
  problems: [
    {
      id: 'subsets', leetcode: 78, title: 'Subsets', level: 'Medium', name: 'subsets', args: 'nums:int[]', returns: 'int[][]', order: 'deep',
      text: 'Числа не повторяются. Верни все возможные наборы из них, включая пустой. Порядок не важен.|The numbers do not repeat. Return every possible subset, including the empty one. The order does not matter.|숫자는 중복되지 않습니다. 빈 집합을 포함한 모든 부분집합을 반환하세요. 순서는 상관없습니다.',
      cases: [[[[1, 2, 3]], [[], [1], [2], [3], [1, 2], [1, 3], [2, 3], [1, 2, 3]]], [[[0]], [[], [0]]], [[[]], [[]]]],
      hints: [
        'Для каждого числа есть ровно два выбора. Сколько всего наборов?|Every number gives exactly two choices. How many subsets are there?|각 수마다 선택은 정확히 두 가지입니다. 부분집합은 모두 몇 개일까요?',
        'Взять число или не взять. Наборов 2ⁿ.|Take the number or leave it. There are 2ⁿ subsets.|수를 넣거나 넣지 않거나. 모두 2ⁿ개입니다.',
        'Идя по числам, держи текущий набор. Запиши его копию, потом для каждого следующего числа: добавь, иди глубже, убери. Частая ошибка: записать сам набор, а не копию.|Walking the numbers, keep the current subset. Store a copy, then for each following number: add it, go deeper, remove it. A common mistake is to store the subset itself, not a copy.|수를 지나며 현재 집합을 유지합니다. 복사본을 기록하고, 다음 수마다 추가 → 재귀 → 제거합니다. 복사본이 아니라 집합 자체를 저장하는 실수가 흔합니다.',
      ],
      cost: ['O(n · 2ⁿ)', 'O(n)'],
      js: `function subsets(nums) {
  const all = [], current = [];
  const go = start => {
    all.push([...current]);
    for (let i = start; i < nums.length; i++) {
      current.push(nums[i]);
      go(i + 1);
      current.pop();
    }
  };
  go(0);
  return all;
}`,
      py: `def subsets(nums):
    everything, current = [], []

    def go(start):
        everything.append(current[:])
        for i in range(start, len(nums)):
            current.append(nums[i])
            go(i + 1)
            current.pop()

    go(0)
    return everything`,
    },
    {
      id: 'combination-sum', leetcode: 39, title: 'Combination Sum', level: 'Medium', name: 'combinationSum', args: 'numbers:int[], target:int', returns: 'int[][]', order: 'deep',
      text: 'Числа положительные и разные. Верни все наборы с суммой target. Одно число можно брать сколько угодно раз. Наборы, отличающиеся только порядком, считаются одинаковыми.|The numbers are positive and different. Return all combinations that add up to target. A number may be used any number of times. Combinations that differ only in order are the same.|양수이고 서로 다른 수들입니다. 합이 target인 조합을 모두 반환하세요. 같은 수를 몇 번이든 쓸 수 있고, 순서만 다른 조합은 같은 것으로 봅니다.',
      cases: [[[[2, 3, 6, 7], 7], [[2, 2, 3], [7]]], [[[2, 3, 5], 8], [[2, 2, 2, 2], [2, 3, 3], [3, 5]]], [[[2], 1], []], [[[1], 3], [[1, 1, 1]]]],
      hints: [
        'Выбирай числа по одному и следи, сколько ещё осталось набрать.|Pick numbers one by one and track how much is left.|수를 하나씩 고르며 얼마가 남았는지 추적하세요.',
        'Как не получить и [2,3], и [3,2]? Договорись, в каком порядке брать.|How do you avoid both [2,3] and [3,2]? Agree on the order of picking.|[2,3]과 [3,2]가 모두 나오지 않게 하려면? 고르는 순서를 정하세요.',
        'После числа i бери только числа с номера i и дальше: само i можно повторить, назад возвращаться нельзя. Осталось 0: запиши копию. Осталось меньше нуля: вернись.|After number i take only numbers from i on: i itself may repeat, going back is not allowed. Nothing left: store a copy. Below zero: return.|i번을 고른 뒤에는 i번부터만 고릅니다. i는 다시 써도 되고 뒤로 가지는 않습니다. 0이 남으면 복사본을 기록하고, 음수면 돌아갑니다.',
      ],
      cost: ['O(2^target)', 'O(target)'],
      js: `function combinationSum(numbers, target) {
  const found = [], current = [];
  const go = (start, left) => {
    if (left === 0) { found.push([...current]); return; }
    for (let i = start; i < numbers.length; i++) {
      if (numbers[i] > left) continue;
      current.push(numbers[i]);
      go(i, left - numbers[i]);
      current.pop();
    }
  };
  go(0, target);
  return found;
}`,
      py: `def combination_sum(numbers, target):
    found, current = [], []

    def go(start, left):
        if left == 0:
            found.append(current[:])
            return
        for i in range(start, len(numbers)):
            if numbers[i] <= left:
                current.append(numbers[i])
                go(i, left - numbers[i])
                current.pop()

    go(0, target)
    return found`,
    },
    {
      id: 'word-search', leetcode: 79, title: 'Word Search', level: 'Medium', name: 'exist', args: 'board:str[][], word:str', returns: 'bool',
      text: 'Поле из букв. Можно ли составить слово, переходя каждый раз в соседнюю клетку по стороне? Одну клетку нельзя использовать дважды.|A board of letters. Can you spell the word by moving to a neighbouring cell (by side) each time? A cell cannot be used twice.|글자판에서 매번 상하좌우 이웃 칸으로 움직여 단어를 만들 수 있나요? 같은 칸은 두 번 쓸 수 없습니다.',
      cases: [
        [[['ABCE', 'SFCS', 'ADEE'].map(row => [...row]), 'ABCCED'], true], [[['ABCE', 'SFCS', 'ADEE'].map(row => [...row]), 'SEE'], true],
        [[['ABCE', 'SFCS', 'ADEE'].map(row => [...row]), 'ABCB'], false], [[[['a']], 'a'], true], [[['ab', 'cd'].map(row => [...row]), 'abdca'], false],
      ],
      hints: [
        'Начать слово можно с любой клетки. Что проверять дальше?|The word may start in any cell. What do you check next?|단어는 어느 칸에서든 시작할 수 있습니다. 다음에 무엇을 확인할까요?',
        'Из клетки с буквой номер i ищи букву i + 1 у четырёх соседей. Как не зайти в ту же клетку?|From the cell with letter i look for letter i + 1 in four neighbours. How do you avoid the same cell?|i번째 글자 칸에서 이웃 네 칸의 i + 1번째 글자를 찾으세요. 같은 칸을 피하려면?',
        'Пока идёшь дальше, замени букву в клетке на «#». Вернулся: поставь букву обратно. Слово кончилось: нашёл.|While you go deeper, replace the letter in the cell with “#.” When you return, put it back. The word is over: found.|더 들어가는 동안 칸의 글자를 "#"으로 바꾸고, 돌아오면 되돌려 놓으세요. 단어가 끝나면 찾은 것입니다.',
      ],
      cost: ['O(cells · 3^k)', 'O(k)'],
      js: `function exist(board, word) {
  const go = (r, c, i) => {
    if (i === word.length) return true;
    if (board[r]?.[c] !== word[i]) return false;
    board[r][c] = '#';
    const found = go(r + 1, c, i + 1) || go(r - 1, c, i + 1) || go(r, c + 1, i + 1) || go(r, c - 1, i + 1);
    board[r][c] = word[i];
    return found;
  };
  return board.some((row, r) => row.some((_, c) => go(r, c, 0)));
}`,
      py: `def exist(board, word):
    rows, columns = len(board), len(board[0])

    def go(r, c, i):
        if i == len(word):
            return True
        if not (0 <= r < rows and 0 <= c < columns) or board[r][c] != word[i]:
            return False
        board[r][c] = "#"
        found = go(r + 1, c, i + 1) or go(r - 1, c, i + 1) or go(r, c + 1, i + 1) or go(r, c - 1, i + 1)
        board[r][c] = word[i]
        return found

    return any(go(r, c, 0) for r in range(rows) for c in range(columns))`,
    },
  ],
}

export const DYNAMIC: Group = {
  id: 'dynamic', learn: 'dp', name: 'Динамика и жадный выбор|Dynamic programming and greedy|동적 계획법과 그리디',
  sign: 'Просят наибольшее, наименьшее или число способов, и задача сводится к такой же, но меньше? Реши маленькие, запомни ответы и собери из них большой.|They want the most, the least or the number of ways, and the task shrinks to a smaller copy of itself? Solve the small ones, remember the answers and build the big one.|최대, 최소, 경우의 수를 묻고 더 작은 같은 문제로 줄어드나요? 작은 답을 구해 기억하고 큰 답을 만드세요.',
  problems: [
    {
      id: 'best-time-stock', leetcode: 121, title: 'Best Time to Buy and Sell Stock', level: 'Easy', name: 'maxProfit', args: 'prices:int[]', returns: 'int',
      text: 'Цены акции по дням. Можно один раз купить и позже один раз продать. Какая наибольшая прибыль? Если заработать нельзя, верни 0.|Prices of a stock by day. You may buy once and later sell once. What is the greatest profit? If there is none, return 0.|날짜별 주가입니다. 한 번 사고 나중에 한 번 팔 수 있습니다. 최대 이익은? 이익이 없으면 0입니다.',
      cases: [[[[7, 1, 5, 3, 6, 4]], 5], [[[7, 6, 4, 3, 1]], 0], [[[1, 2]], 1], [[[2, 4, 1]], 2], [[[3]], 0]],
      speed: () => [[range(100_000)], 99_999],
      hints: [
        'Продаёшь сегодня. В какой из прошлых дней было выгоднее всего купить?|You sell today. On which earlier day was it best to buy?|오늘 판다면 언제 사는 것이 가장 좋았을까요?',
        'В самый дешёвый из прошлых. Нужно ли помнить все дни?|On the cheapest one. Do you have to remember all the days?|가장 싼 날입니다. 모든 날을 기억해야 할까요?',
        'Один проход: помни наименьшую цену до сегодня и сравнивай «сегодня минус наименьшая» с лучшим ответом.|One pass: remember the lowest price so far and compare “today minus the lowest” with the best answer.|한 번 지나며 지금까지의 최저가를 기억하고 "오늘 − 최저가"를 최댓값과 비교하세요.',
      ],
      cost: ['O(n)', 'O(1)'],
      js: `function maxProfit(prices) {
  let lowest = Infinity, best = 0;
  for (const price of prices) {
    lowest = Math.min(lowest, price);
    best = Math.max(best, price - lowest);
  }
  return best;
}`,
      py: `def max_profit(prices):
    lowest, best = inf, 0
    for price in prices:
        lowest = min(lowest, price)
        best = max(best, price - lowest)
    return best`,
    },
    {
      id: 'house-robber', leetcode: 198, title: 'House Robber', level: 'Medium', name: 'rob', args: 'money:int[]', returns: 'int',
      text: 'Дома стоят в ряд, в каждом есть деньги. Нельзя брать из двух соседних домов. Какую наибольшую сумму можно собрать?|Houses stand in a row, each with some money. You cannot take from two neighbouring houses. What is the largest sum?|한 줄로 선 집마다 돈이 있습니다. 이웃한 두 집에서는 가져갈 수 없습니다. 최대 금액은?',
      cases: [[[[1, 2, 3, 1]], 4], [[[2, 7, 9, 3, 1]], 12], [[[]], 0], [[[2, 1, 1, 2]], 4], [[[5]], 5]],
      speed: () => [[range(60, () => 1)], 30],
      hints: [
        'Стоишь у последнего дома. Какие есть два варианта?|You stand at the last house. Which two options are there?|마지막 집 앞입니다. 선택지 두 가지는?',
        'Взять его и лучший ответ без соседа, или пропустить и оставить ответ для предыдущих домов.|Take it plus the best answer without its neighbour, or skip it and keep the answer of the previous houses.|이 집을 털고 이웃을 뺀 최선을 더하거나, 건너뛰고 앞 집들의 답을 그대로 두거나.',
        'best[i] = max(best[i−1], best[i−2] + money[i]). Нужны только два последних ответа, поэтому хватает двух переменных. Без запоминания рекурсия считает одно и то же 2ⁿ раз.|best[i] = max(best[i−1], best[i−2] + money[i]). Only the last two answers matter, so two variables are enough. Without remembering, the recursion computes the same things 2ⁿ times.|best[i] = max(best[i−1], best[i−2] + money[i]). 마지막 두 답만 필요하니 변수 두 개면 됩니다. 기억하지 않으면 같은 계산을 2ⁿ번 반복합니다.',
      ],
      cost: ['O(n)', 'O(1)'],
      js: `function rob(money) {
  let before = 0, best = 0;
  for (const sum of money) [before, best] = [best, Math.max(best, before + sum)];
  return best;
}`,
      py: `def rob(money):
    before = best = 0
    for amount in money:
        before, best = best, max(best, before + amount)
    return best`,
    },
    {
      id: 'coin-change', leetcode: 322, title: 'Coin Change', level: 'Medium', name: 'coinChange', args: 'coins:int[], amount:int', returns: 'int',
      text: 'Монет каждого вида сколько угодно. Какое наименьшее число монет даёт ровно amount? Если набрать нельзя, верни −1.|There are any number of coins of every kind. What is the smallest number of coins that gives exactly amount? If it is impossible, return −1.|각 동전은 무한히 있습니다. 정확히 amount를 만드는 최소 동전 수는? 불가능하면 −1입니다.',
      cases: [[[[1, 2, 5], 11], 3], [[[2], 3], -1], [[[1], 0], 0], [[[1, 3, 4], 6], 2], [[[186, 419, 83, 408], 6249], 20]],
      hints: [
        'Всегда брать самую большую монету нельзя: для 6 из [1, 3, 4] это даст 4+1+1, а лучше 3+3.|Always taking the largest coin fails: for 6 out of [1, 3, 4] it gives 4+1+1, but 3+3 is better.|항상 가장 큰 동전을 고르면 안 됩니다. [1, 3, 4]로 6을 만들 때 4+1+1보다 3+3이 낫습니다.',
        'Последней была какая-то монета. Если это 3, осталось решить задачу для amount − 3.|Some coin was the last one. If it was a 3, the rest is the same task for amount − 3.|마지막 동전이 3이었다면 amount − 3에 대한 같은 문제가 남습니다.',
        'Заведи таблицу best от 0 до amount, best[0] = 0. Для каждой суммы: best[s] = 1 + наименьшее из best[s − монета]. Считай снизу вверх.|Make a table best from 0 to amount with best[0] = 0. For every sum: best[s] = 1 + the smallest best[s − coin]. Go from the bottom up.|0부터 amount까지 best 표를 만들고 best[0] = 0으로 둡니다. best[s] = 1 + best[s − 동전] 중 최솟값을 아래에서 위로 채우세요.',
      ],
      cost: ['O(amount · coins)', 'O(amount)'],
      js: `function coinChange(coins, amount) {
  const best = new Array(amount + 1).fill(Infinity);
  best[0] = 0;
  for (let sum = 1; sum <= amount; sum++) {
    for (const coin of coins) if (coin <= sum) best[sum] = Math.min(best[sum], best[sum - coin] + 1);
  }
  return best[amount] === Infinity ? -1 : best[amount];
}`,
      py: `def coin_change(coins, amount):
    best = [0] + [inf] * amount
    for total in range(1, amount + 1):
        for coin in coins:
            if coin <= total:
                best[total] = min(best[total], best[total - coin] + 1)
    return -1 if best[amount] == inf else best[amount]`,
    },
    {
      id: 'longest-increasing', leetcode: 300, title: 'Longest Increasing Subsequence', level: 'Medium', name: 'lengthOfLis', args: 'nums:int[]', returns: 'int',
      text: 'Вычеркни из массива часть чисел так, чтобы оставшиеся строго росли. Какое наибольшее количество чисел может остаться?|Cross out some numbers so that the rest strictly grows. What is the largest number of numbers that can remain?|일부 수를 지워 남은 수가 순서대로 커지게 하세요. 최대 몇 개가 남을 수 있을까요?',
      cases: [[[[10, 9, 2, 5, 3, 7, 101, 18]], 4], [[[0, 1, 0, 3, 2, 3]], 4], [[[7, 7, 7]], 1], [[[4, 10, 4, 3, 8, 9]], 3], [[[]], 0]],
      speed: () => [[range(60_000)], 60_000],
      hints: [
        'Для каждого числа: какая самая длинная цепочка кончается именно на нём? Это уже решение за O(n²), назови его.|For every number: how long is the longest chain that ends with it? That is an O(n²) solution, name it.|각 수마다 그 수로 끝나는 가장 긴 줄은? 이것만으로 O(n²) 풀이입니다. 먼저 말하세요.',
        'Для быстрого решения: из двух цепочек одной длины лучше та, что кончается меньшим числом. Почему?|For a faster one: of two chains with the same length the one with the smaller end is better. Why?|더 빠르게 하려면, 길이가 같은 두 줄 중 끝이 작은 쪽이 낫습니다. 왜일까요?',
        'Храни tails: tails[i] это наименьший конец цепочки длины i + 1. Он всегда отсортирован. Новое число ставь бинарным поиском на место первого, которое не меньше него; если такого нет, добавь в конец. Длина tails это ответ.|Keep tails: tails[i] is the smallest end of a chain of length i + 1. It is always sorted. Put a new number by binary search in place of the first one not smaller; if there is none, append it. The length of tails is the answer.|tails[i]는 길이 i + 1인 줄의 가장 작은 끝입니다. 항상 정렬되어 있습니다. 새 수를 이진 탐색으로 자기 이상인 첫 자리에 놓고, 없으면 끝에 추가합니다. tails의 길이가 답입니다.',
      ],
      cost: ['O(n log n)', 'O(n)'],
      js: `function lengthOfLis(nums) {
  const tails = [];
  for (const number of nums) {
    let low = 0, high = tails.length;
    while (low < high) {
      const mid = (low + high) >> 1;
      if (tails[mid] < number) low = mid + 1;
      else high = mid;
    }
    tails[low] = number;
  }
  return tails.length;
}`,
      py: `def length_of_lis(nums):
    tails = []
    for number in nums:
        place = bisect_left(tails, number)
        if place == len(tails):
            tails.append(number)
        else:
            tails[place] = number
    return len(tails)`,
    },
    {
      id: 'word-break', leetcode: 139, title: 'Word Break', level: 'Medium', name: 'wordBreak', args: 's:str, words:str[]', returns: 'bool',
      text: 'Можно ли разрезать строку s на слова из списка words? Слова можно повторять.|Can you cut the string s into words from the list words? Words may repeat.|문자열 s를 words의 단어들로 나눌 수 있나요? 단어는 반복해도 됩니다.',
      cases: [[['redisqueue', ['redis', 'queue']], true], [['applepenapple', ['apple', 'pen']], true], [['catsandog', ['cats', 'dog', 'sand', 'and', 'cat']], false], [['aaaa', ['aaa', 'aa']], true]],
      speed: () => [[`${'a'.repeat(80)}b`, ['a', 'aa', 'aaa', 'aaaa']], false],
      hints: [
        'Если строка начинается со слова, осталось проверить остаток. Что здесь повторяется?|If the string starts with a word, the rest has to be checked. What repeats here?|문자열이 어떤 단어로 시작하면 나머지를 확인하면 됩니다. 무엇이 반복될까요?',
        'Один и тот же остаток проверяется много раз. Запоминай ответ для каждой позиции.|The same rest is checked many times. Remember the answer for every position.|같은 나머지를 여러 번 확인합니다. 위치마다 답을 기억하세요.',
        'ok[i] значит «первые i букв режутся на слова». ok[0] = true. ok[i] верно, если есть слово, на которое эти буквы кончаются, и верно ok[i − длина слова].|ok[i] means “the first i letters can be cut into words.” ok[0] = true. ok[i] is true if these letters end with some word and ok[i − length of the word] is true.|ok[i]는 "앞의 i글자를 단어로 나눌 수 있다"는 뜻입니다. ok[0] = true. 앞의 i글자가 어떤 단어로 끝나고 ok[i − 단어 길이]가 참이면 ok[i]도 참입니다.',
      ],
      cost: ['O(n · words · k)', 'O(n)'],
      js: `function wordBreak(s, words) {
  const ok = [true];
  for (let i = 1; i <= s.length; i++) {
    ok[i] = words.some(word => ok[i - word.length] && s.startsWith(word, i - word.length));
  }
  return ok[s.length];
}`,
      py: `def word_break(s, words):
    ok = [True] + [False] * len(s)
    for i in range(1, len(s) + 1):
        ok[i] = any(len(word) <= i and ok[i - len(word)] and s.startswith(word, i - len(word)) for word in words)
    return ok[len(s)]`,
    },
    {
      id: 'jump-game', leetcode: 55, title: 'Jump Game', level: 'Medium', name: 'canJump', args: 'jumps:int[]', returns: 'bool',
      text: 'Стоишь на первой клетке. Число в клетке говорит, на сколько клеток вперёд можно прыгнуть самое большее. Можно ли добраться до последней?|You stand on the first cell. The number in a cell is the longest jump forward from it. Can you reach the last cell?|첫 칸에 있습니다. 칸의 수는 앞으로 뛸 수 있는 최대 거리입니다. 마지막 칸에 갈 수 있나요?',
      cases: [[[[2, 3, 1, 1, 4]], true], [[[3, 2, 1, 0, 4]], false], [[[0]], true], [[[2, 0, 0]], true], [[[1, 0, 1]], false]],
      speed: () => [[[...range(50_000, index => 50_000 - (index as number)), 0, 0]], false],
      hints: [
        'Перебирать все прыжки не нужно. Какое одно число стоит помнить?|You do not have to try all jumps. Which single number is worth remembering?|모든 점프를 시도할 필요는 없습니다. 기억할 숫자 하나는?',
        'Самую дальнюю клетку, до которой уже можно добраться.|The farthest cell you can already reach.|지금까지 닿을 수 있는 가장 먼 칸입니다.',
        'Иди слева направо и обновляй far = max(far, i + jumps[i]). Если i стало больше far, сюда не попасть: ответ «нет». Это жадный алгоритм: лучший выбор на каждом шаге даёт лучший итог.|Go left to right and update far = max(far, i + jumps[i]). If i is greater than far, you cannot get here: the answer is “no.” It is a greedy algorithm: the best choice at every step gives the best result.|왼쪽부터 가며 far = max(far, i + jumps[i])로 갱신합니다. i가 far보다 커지면 갈 수 없습니다. 매 순간의 최선이 전체의 최선이 되는 그리디 알고리즘입니다.',
      ],
      cost: ['O(n)', 'O(1)'],
      js: `function canJump(jumps) {
  let far = 0;
  for (let i = 0; i < jumps.length; i++) {
    if (i > far) return false;
    far = Math.max(far, i + jumps[i]);
  }
  return true;
}`,
      py: `def can_jump(jumps):
    far = 0
    for i, jump in enumerate(jumps):
        if i > far:
            return False
        far = max(far, i + jump)
    return True`,
    },
  ],
}
