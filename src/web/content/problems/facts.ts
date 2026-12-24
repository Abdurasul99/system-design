// What an interviewer answers when you ask before you write code. The limits are those of the tests, so nothing here is made up.

/** The questions that fit almost every problem, and words by which one is recognised when there is no AI. */
export const TOPICS = {
  size: ['Какой длины может быть вход?|How long can the input be?|입력은 얼마나 길 수 있나요?', /\b(length|long|size|large|big|many|most|limit|constraints?|maximum|n)\b|сколько|длин|размер|больш|огранич|максим|길이|크기|얼마|최대|제한/i],
  values: ['Какие значения бывают: отрицательные, ноль, очень большие?|What can the values be: negative, zero, very large?|값의 범위는요? 음수, 0, 아주 큰 수도 있나요?', /\b(negatives?|zeros?|range|values?|integers?|floats?|decimals?|positive|types?|letters?|characters?|(lower|upper)case|spaces?|digits?)\b|отрицат|нол|нул|диапазон|значен|цел(ы|ое)|дроб|положит|букв|символ|регистр|пробел|음수|양수|정수|범위|값|문자|공백/i],
  empty: ['Может ли вход быть пустым или из одного элемента?|Can the input be empty or have a single element?|입력이 비어 있거나 하나뿐일 수 있나요?', /\b(empty|null|none|single|one|nothing|undefined)\b|пуст|один|одн(ого|а)|единствен|비어|빈|하나|널/i],
  repeats: ['Могут ли значения повторяться?|Can values repeat?|값이 중복될 수 있나요?', /\b(duplicates?|repeat(s|ed)?|same|unique|distinct|equal|twice)\b|повтор|дублик|одинаков|уникал|разны|дважды|중복|같은|고유|반복/i],
  none: ['Что вернуть, если ответа нет?|What should I return when there is no answer?|답이 없으면 무엇을 반환하나요?', /\b(no (answer|solution|result|such|pair|path|way)|not (found|possible|exist)|impossible|(does|do)(n't| not) exist|always|guarantee[ds]?|exactly one)\b|нет (ответа|решения|пары|пути)|не (найд|существ)|невозможн|всегда|гарант|답이 없|없으면|불가능|항상|보장/i],
  order: ['Важен ли порядок, во входе и в ответе?|Does the order matter, in the input and in the answer?|입력과 답의 순서가 중요한가요?', /\b(order(ed)?|sort(ed)?|ascending|descending|increasing)\b|поряд|сортир|возраст|убыв|순서|정렬|오름|내림/i],
  change: ['Можно ли менять вход, и сколько памяти брать?|May I change the input, and how much extra memory is fine?|입력을 바꿔도 되나요? 추가 메모리는요?', /\b(in[- ]place|modify|change|mutate|overwrite|memory|space|copy)\b|менять|измен|памят|копи|на месте|바꿔|변경|수정|메모리|복사/i],
  calls: ['Сколько будет вызовов?|How many calls will there be?|호출은 몇 번이나 되나요?', /\b(calls?|called|times|often|many|operations|frequen\w+|size|large)\b|вызов|часто|сколько|операц|호출|몇 번|얼마|자주/i],
} as const satisfies Record<string, readonly [string, RegExp]>
export type Topic = keyof typeof TOPICS

const no = 'Нет, пустым не будет.|No, it is never empty.|아니요, 비어 있지 않습니다.'
const upTo = (count: number) => { const en = count.toLocaleString('en-US'); return `До ${en.replaceAll(',', ' ')}.|Up to ${en}.|최대 ${en}개입니다.` }
const billion = 'Целые числа от −10⁹ до 10⁹, то есть бывают и отрицательные, и ноль.|Integers from −10⁹ to 10⁹, so negative numbers and zero occur.|−10⁹부터 10⁹까지의 정수입니다. 음수와 0도 나옵니다.'
const mayChange = 'Менять можно. Начни с решения, которое работает, о памяти поговорим потом.|You may change it. Start with something that works; we can talk about memory later.|바꿔도 됩니다. 먼저 동작하는 풀이부터 시작하고 메모리는 나중에 이야기합시다.'
const latin = 'Только маленькие латинские буквы.|Only lowercase Latin letters.|영어 소문자만 나옵니다.'
const nodeValues = 'Целые числа, бывают отрицательные.|Integers, some may be negative.|정수이며 음수도 있습니다.'

/** `more`: questions that only this problem deserves, with their answers. */
interface Known extends Partial<Record<Topic, string>> { more?: [ask: string, answer: string][] }
const KNOWN: Record<string, Known> = {
  'two-sum': {
    size: 'От 2 до 100 000 чисел.|From 2 to 100,000 numbers.|2개부터 100,000개까지입니다.', values: billion,
    repeats: 'Да, например [3, 3] и target 6. Но один и тот же элемент дважды брать нельзя.|Yes, for example [3, 3] with target 6. But you cannot use the same element twice.|네, 예를 들어 [3, 3]과 target 6. 하지만 같은 원소를 두 번 쓸 수는 없습니다.',
    none: 'Такого не будет: подходящая пара всегда ровно одна.|That does not happen: there is always exactly one pair.|그런 경우는 없습니다. 답이 되는 쌍은 항상 하나입니다.',
    order: 'Массив не отсортирован. Два индекса можно вернуть в любом порядке.|The array is not sorted. The two indexes may be returned in any order.|배열은 정렬되어 있지 않습니다. 두 인덱스의 순서는 상관없습니다.',
  },
  'group-anagrams': {
    size: 'До 16 000 слов, обычно до 100 букв в слове.|Up to 16,000 words, usually up to 100 letters each.|단어는 최대 16,000개, 보통 한 단어에 100글자까지입니다.', values: latin,
    empty: 'Список не пуст, но пустая строка в нём бывает. Она сама себе группа.|The list is not empty, but it may hold an empty string. That is a group of its own.|목록은 비어 있지 않지만 빈 문자열이 있을 수 있습니다. 그것도 하나의 그룹입니다.',
    order: 'Порядок групп и слов внутри группы не важен.|The order of the groups and of the words inside does not matter.|그룹의 순서와 그룹 안의 단어 순서는 상관없습니다.',
  },
  'subarray-sum-k': {
    size: upTo(100_000), values: 'Целые числа, и отрицательные, и ноль. k тоже может быть нулём.|Integers, negative ones and zero too. k may be zero as well.|정수이며 음수와 0도 있습니다. k도 0일 수 있습니다.',
    none: 'Вернуть 0.|Return 0.|0을 반환합니다.',
    more: [['Кусок должен идти подряд? Куски могут пересекаться?|Does a part have to be contiguous? May parts overlap?|구간은 연속이어야 하나요? 겹쳐도 되나요?', 'Да, подряд и хотя бы из одного числа. Пересекаться они могут, считаем каждый: в [0, 0, 0] при k = 0 их 6.|Yes, contiguous and at least one number long. They may overlap and each one counts: [0, 0, 0] with k = 0 gives 6.|네, 연속이고 숫자가 하나 이상이어야 합니다. 겹쳐도 되고 각각 셉니다. [0, 0, 0], k = 0이면 6개입니다.']],
  },
  'longest-consecutive': {
    size: upTo(100_000), values: billion, empty: 'Да. Для пустого массива ответ 0.|Yes. The answer for an empty array is 0.|네. 빈 배열의 답은 0입니다.',
    repeats: 'Да. Повтор длину не увеличивает: для [1, 1, 1] ответ 1.|Yes. A repeated number does not make the run longer: [1, 1, 1] gives 1.|네. 중복은 길이를 늘리지 않습니다. [1, 1, 1]의 답은 1입니다.',
    order: 'Массив не отсортирован, числа цепочки могут стоять где угодно.|The array is not sorted; the numbers of a run may stand anywhere.|정렬되어 있지 않으며 연속된 숫자는 어디에나 있을 수 있습니다.',
  },
  'product-except-self': {
    size: 'От 2 до 100 000 чисел.|From 2 to 100,000 numbers.|2개부터 100,000개까지입니다.',
    values: 'Небольшие целые числа, бывают отрицательные. Все произведения помещаются в обычное целое.|Small integers, some negative. Every product fits into a normal integer.|작은 정수이며 음수도 있습니다. 모든 곱은 일반 정수 범위에 들어갑니다.',
    change: 'Делить нельзя. Массив для ответа дополнительной памятью не считаем.|Division is not allowed. The array for the answer does not count as extra memory.|나눗셈은 안 됩니다. 답을 담는 배열은 추가 메모리로 세지 않습니다.',
    more: [['А нули бывают? Сразу несколько?|Can there be zeros? More than one?|0이 있을 수 있나요? 여러 개도요?', 'Да, и один, и несколько. При двух нулях все ответы равны 0.|Yes, one or several. With two zeros every answer is 0.|네, 하나일 수도 여러 개일 수도 있습니다. 0이 두 개면 답은 모두 0입니다.']],
  },
  'valid-sudoku': {
    size: 'Доска всегда 9 × 9.|The board is always 9 × 9.|보드는 항상 9 × 9입니다.', values: 'Строки: цифры от "1" до "9" и точка для пустой клетки.|Strings: the digits "1" to "9", and a dot for an empty cell.|문자열입니다. "1"부터 "9"까지의 숫자와 빈칸을 뜻하는 점입니다.',
    empty: 'Да, доска может быть совсем пустой. Она верная.|Yes, the board can be completely empty. That is valid.|네, 보드가 완전히 비어 있을 수 있습니다. 그 경우는 올바릅니다.',
    more: [['Нужно ли проверять, что судоку решается?|Do I have to check that it can be solved?|풀 수 있는지도 확인해야 하나요?', 'Нет. Только повторы среди уже стоящих цифр.|No. Only repeats among the digits that are there.|아니요. 이미 있는 숫자 중 중복만 확인합니다.']],
  },
  'valid-palindrome-2': {
    size: 'До 100 000 букв.|Up to 100,000 letters.|최대 100,000글자입니다.', values: latin,
    empty: 'Пустой не бывает. Одна буква: ответ true.|It is never empty. For a single letter the answer is true.|비어 있지 않습니다. 한 글자면 답은 true입니다.',
    more: [['Удалять обязательно?|Do I have to delete a letter?|꼭 지워야 하나요?', 'Нет, не больше одной буквы. Если строка уже палиндром, ответ true.|No, at most one. If the string is a palindrome already, the answer is true.|아니요, 최대 한 글자입니다. 이미 회문이면 true입니다.']],
  },
  'three-sum': {
    size: 'До 3000 чисел.|Up to 3,000 numbers.|최대 3,000개입니다.', values: billion, none: 'Вернуть пустой список.|Return an empty list.|빈 목록을 반환합니다.',
    repeats: 'Числа повторяются, а одинаковые тройки в ответе нет: для [0, 0, 0, 0] тройка одна.|Numbers may repeat, equal triples in the answer may not: [0, 0, 0, 0] gives one triple.|숫자는 중복될 수 있지만 답에 같은 조합은 한 번만 나옵니다. [0, 0, 0, 0]이면 하나입니다.',
    order: 'Вход не отсортирован. Порядок троек и чисел внутри не важен.|The input is not sorted. The order of the triples and inside them does not matter.|입력은 정렬되어 있지 않습니다. 조합의 순서와 안의 순서는 상관없습니다.', change: mayChange,
  },
  'container-water': {
    size: 'От 2 до 100 000 стен.|From 2 to 100,000 walls.|벽은 2개부터 100,000개까지입니다.', values: 'Целые высоты, 0 или больше.|Whole heights, 0 or more.|0 이상의 정수 높이입니다.',
    more: [['Мешают ли стены между выбранными?|Do the walls in between matter?|사이에 있는 벽이 영향을 주나요?', 'Нет, их не считаем. Важны только две выбранные стены и расстояние между ними.|No, ignore them. Only the two chosen walls and the distance between them count.|아니요, 무시합니다. 고른 두 벽과 그 사이 거리만 중요합니다.'],
      ['Что вернуть: стены или количество воды?|What do I return: the walls or the amount?|벽을 반환하나요, 물의 양을 반환하나요?', 'Только количество: меньшая высота × расстояние.|Only the amount: the lower height × the distance.|양만 반환합니다: 낮은 높이 × 거리.']],
  },
  'sort-colors': {
    size: 'Может быть большим, считай до 100 000.|It may be large, think of up to 100,000.|클 수 있습니다. 100,000개까지로 생각하세요.', values: 'Только 0, 1 и 2.|Only 0, 1 and 2.|0, 1, 2뿐입니다.',
    change: 'Нужно менять сам массив и ничего не возвращать. Второго массива быть не должно.|Change the array itself and return nothing. There should be no second array.|배열 자체를 바꾸고 아무것도 반환하지 않습니다. 두 번째 배열은 쓰지 않습니다.',
    more: [['Все ли три числа обязательно есть?|Are all three numbers always there?|세 숫자가 항상 모두 있나요?', 'Нет. Может быть, например, только [0] или только единицы и ноль.|No. It may be just [0], or only ones and a zero.|아니요. [0]만 있거나 1과 0만 있을 수도 있습니다.']],
  },
  'longest-unique-substring': {
    size: 'Около 100 000 символов.|About 100,000 characters.|약 100,000글자까지입니다.', values: 'Любые символы: буквы, цифры, пробелы. Большие и маленькие буквы разные.|Any characters: letters, digits, spaces. Uppercase and lowercase are different.|문자, 숫자, 공백 등 무엇이든 나옵니다. 대문자와 소문자는 다릅니다.',
    empty: 'Да. Для пустой строки ответ 0.|Yes. The answer for an empty string is 0.|네. 빈 문자열의 답은 0입니다.',
    more: [['Кусок должен идти подряд? Вернуть длину или сам кусок?|Must the part be contiguous? Do I return its length or the part?|연속이어야 하나요? 길이를 반환하나요?', 'Подряд. Вернуть только длину.|Contiguous. Return only the length.|연속이어야 하고 길이만 반환합니다.']],
  },
  'longest-ones': {
    size: upTo(100_000), values: 'Только 0 и 1. k от 0 до длины массива.|Only 0 and 1. k goes from 0 to the length of the array.|0과 1뿐입니다. k는 0부터 배열 길이까지입니다.',
    none: 'Если k = 0 и единиц нет, вернуть 0.|If k = 0 and there are no ones, return 0.|k = 0이고 1이 없으면 0을 반환합니다.',
    more: [['Нужно ли заменить ровно k нулей?|Do I have to turn exactly k zeros?|꼭 k개를 바꿔야 하나요?', 'Нет, не больше k. Для [1, 1] и k = 1 ответ 2.|No, at most k. [1, 1] with k = 1 gives 2.|아니요, 최대 k개입니다. [1, 1], k = 1의 답은 2입니다.']],
  },
  'min-window': {
    size: 'В s до 100 000 букв, t обычно короче.|s has up to 100,000 letters, t is usually shorter.|s는 최대 100,000글자, t는 보통 더 짧습니다.', values: 'Латинские буквы. Большие и маленькие разные.|Latin letters. Uppercase and lowercase are different.|영어 글자이며 대문자와 소문자는 다릅니다.',
    repeats: 'Да. Если в t буква стоит дважды, в куске её тоже нужно две.|Yes. If a letter stands twice in t, the part needs it twice too.|네. t에 글자가 두 번 나오면 구간에도 두 번 있어야 합니다.', none: 'Вернуть пустую строку.|Return an empty string.|빈 문자열을 반환합니다.',
    order: 'Порядок букв внутри куска не важен. Сам кусок идёт подряд.|The order of the letters inside does not matter. The part itself is contiguous.|구간 안의 글자 순서는 상관없습니다. 구간 자체는 연속입니다.',
  },
  'valid-parentheses': {
    size: 'До 10 000 скобок.|Up to 10,000 brackets.|괄호 최대 10,000개입니다.', values: 'Только ( ) [ ] { }, других символов нет.|Only ( ) [ ] { }, no other characters.|( ) [ ] { }만 나오고 다른 문자는 없습니다.',
    empty: 'Да. Пустая строка правильная, ответ true.|Yes. An empty string is valid: true.|네. 빈 문자열은 올바르므로 true입니다.',
    more: [['Что, если скобка открылась, но не закрылась?|What if a bracket is opened and never closed?|열린 괄호가 닫히지 않으면요?', 'Это ошибка: для «((» ответ false. То же, если первой идёт закрывающая.|That is wrong: "((" gives false. The same if a closing one comes first.|잘못된 것입니다. "(("는 false입니다. 닫는 괄호가 먼저 나와도 같습니다.']],
  },
  'daily-temperatures': {
    size: 'Около 80 000 дней.|About 80,000 days.|약 80,000일까지입니다.', values: 'Целые градусы, примерно от 30 до 100.|Whole degrees, roughly from 30 to 100.|정수 온도이며 대략 30부터 100까지입니다.', none: 'Для такого дня записать 0.|Write 0 for such a day.|그런 날에는 0을 씁니다.',
    repeats: 'Да. Такая же температура не считается: нужно строго теплее.|Yes. The same temperature does not count: it has to be strictly warmer.|네. 같은 온도는 해당하지 않습니다. 반드시 더 따뜻해야 합니다.',
  },
  'search-rotated': {
    size: 'Может быть очень большим, поэтому нужно O(log n).|It can be very large, that is why O(log n) is needed.|아주 클 수 있어서 O(log n)이 필요합니다.', values: billion, repeats: 'Нет, все числа разные.|No, all numbers are different.|아니요, 모두 다릅니다.',
    empty: 'Пустым не будет, но одно число бывает.|It is never empty, but it may have a single number.|비어 있지 않지만 숫자가 하나일 수는 있습니다.', none: 'Вернуть −1.|Return −1.|−1을 반환합니다.',
    more: [['Всегда ли массив сдвинут?|Is the array always rotated?|배열은 항상 회전되어 있나요?', 'Нет, он может быть и обычным отсортированным, как [1, 2, 3].|No, it can also be a normal sorted array such as [1, 2, 3].|아니요, [1, 2, 3]처럼 그냥 정렬된 배열일 수도 있습니다.']],
  },
  'eating-speed': {
    size: 'До 1000 куч в тестах, считай до 10 000.|Up to 1,000 piles in the tests, think of up to 10,000.|테스트에서는 더미 1,000개까지, 10,000개까지로 생각하세요.', values: 'В куче от 1 до 1 000 000 000 бананов.|A pile has from 1 to 1,000,000,000 bananas.|한 더미에 1개부터 1,000,000,000개까지 있습니다.',
    none: 'Такого не будет: часов не меньше, чем куч.|That does not happen: there are at least as many hours as piles.|그런 경우는 없습니다. 시간은 항상 더미 수 이상입니다.',
    more: [['Можно ли за один час взяться за вторую кучу?|Can one hour cover two piles?|한 시간에 두 더미를 먹을 수 있나요?', 'Нет. Если куча кончилась раньше, остаток часа пропадает.|No. If the pile ends earlier, the rest of the hour is lost.|아니요. 더미가 일찍 끝나면 남은 시간은 그냥 지나갑니다.'], ['k целое?|Is k a whole number?|k는 정수인가요?', 'Да, целое и не меньше 1.|Yes, whole and at least 1.|네, 1 이상의 정수입니다.']],
  },
  'time-map': {
    calls: 'До 60 000, set и get вперемешку.|Up to 60,000, set and get mixed.|set과 get을 섞어서 최대 60,000번입니다.', none: 'Вернуть пустую строку: и если ключа нет, и если все записи позже.|Return an empty string: when the key is unknown, and when all records are later.|빈 문자열을 반환합니다. 키가 없거나 모든 기록이 더 늦은 경우입니다.',
    order: 'Время в вызовах set для одного ключа только растёт.|The times of set for one key only grow.|한 키에 대한 set의 시각은 항상 커집니다.',
    more: [['Если время в get точно совпало с записью?|What if the time of get equals the time of a record?|get의 시각이 기록과 똑같으면요?', 'Тогда эта запись и есть ответ.|Then that record is the answer.|그 기록이 답입니다.']],
  },
  'reverse-list': {
    size: 'До 5000 узлов.|Up to 5,000 nodes.|노드 최대 5,000개입니다.', empty: 'Да. Пустой список и один узел вернуть как есть.|Yes. Return an empty list or a single node as it is.|네. 빈 리스트나 노드 하나는 그대로 반환합니다.',
    change: 'Можно и нужно менять стрелки у готовых узлов, новые создавать не надо.|Yes, change the arrows of the nodes you have; there is no need for new ones.|기존 노드의 화살표를 바꾸면 됩니다. 새 노드는 필요 없습니다.',
    more: [['Может ли список замыкаться в кольцо?|Can the list have a cycle?|리스트에 순환이 있을 수 있나요?', 'Нет, последний узел всегда указывает на пусто.|No, the last node always points to nothing.|아니요, 마지막 노드는 항상 비어 있는 곳을 가리킵니다.']],
  },
  'merge-two-lists': {
    size: 'До 5000 узлов в каждом, длины могут отличаться.|Up to 5,000 nodes each, and the lengths may differ.|각각 최대 5,000개이며 길이는 다를 수 있습니다.', empty: 'Да, один или оба. Если пусты оба, вернуть пустой список.|Yes, one or both. If both are empty, return an empty list.|네, 하나 또는 둘 다 비어 있을 수 있습니다. 둘 다 비면 빈 리스트를 반환합니다.',
    repeats: 'Да. Повторы остаются: 1, 1, 2.|Yes. Repeated values stay: 1, 1, 2.|네. 중복은 그대로 남습니다: 1, 1, 2.', order: 'Оба списка по возрастанию, результат тоже.|Both lists are in ascending order, and so is the result.|두 리스트 모두 오름차순이며 결과도 그렇습니다.',
    change: 'Можно взять готовые узлы и менять их стрелки.|You may take the existing nodes and change their arrows.|기존 노드를 그대로 쓰고 화살표를 바꿔도 됩니다.',
  },
  'remove-nth': {
    size: 'До 5000 узлов.|Up to 5,000 nodes.|노드 최대 5,000개입니다.', empty: 'Нет, есть хотя бы один узел. Если удалить единственный, вернуть пустой список.|No, there is at least one node. If you remove the only one, return an empty list.|아니요, 노드가 하나 이상 있습니다. 하나뿐인 노드를 지우면 빈 리스트를 반환합니다.',
    more: [['Всегда ли n верное?|Is n always valid?|n은 항상 올바른가요?', 'Да, от 1 до длины списка.|Yes, from 1 to the length of the list.|네, 1부터 리스트 길이까지입니다.'], ['Может ли удаляться сама голова?|Can the head be the one to remove?|머리 노드가 지워질 수도 있나요?', 'Да: для [1, 2] и n = 2 остаётся [2].|Yes: [1, 2] with n = 2 leaves [2].|네. [1, 2], n = 2이면 [2]가 남습니다.']],
  },
  'merge-intervals': {
    size: 'До 40 000 промежутков.|Up to 40,000 intervals.|구간 최대 40,000개입니다.', order: 'Вход не отсортирован. Порядок в ответе не важен.|The input is not sorted. The order in the answer does not matter.|입력은 정렬되어 있지 않습니다. 답의 순서는 상관없습니다.', empty: no, change: mayChange,
    more: [['Если один кончается там, где начинается другой?|What if one ends where the next begins?|한 구간의 끝이 다음 구간의 시작과 같으면요?', 'Они касаются, их тоже объединяем: [1, 4] и [4, 5] дают [1, 5].|They touch, so join them too: [1, 4] and [4, 5] give [1, 5].|맞닿은 것이므로 합칩니다. [1, 4]와 [4, 5]는 [1, 5]가 됩니다.'], ['Может ли один лежать внутри другого?|Can one lie inside another?|한 구간이 다른 구간 안에 있을 수 있나요?', 'Да: [1, 10] и [2, 3] дают [1, 10].|Yes: [1, 10] and [2, 3] give [1, 10].|네. [1, 10]과 [2, 3]은 [1, 10]이 됩니다.']],
  },
  'meeting-rooms': {
    size: 'До 40 000 встреч.|Up to 40,000 meetings.|회의 최대 40,000개입니다.', empty: 'Да. Без встреч ответ 0.|Yes. Without meetings the answer is 0.|네. 회의가 없으면 답은 0입니다.', order: 'Вход не отсортирован.|The input is not sorted.|입력은 정렬되어 있지 않습니다.', change: mayChange,
    more: [['Встреча до 5 и встреча с 5: хватит ли одной комнаты?|One ends at 5, another starts at 5: is one room enough?|5시에 끝나는 회의와 5시에 시작하는 회의는 방 하나로 되나요?', 'Да, комната свободна сразу.|Yes, the room is free at once.|네, 방은 바로 비게 됩니다.'], ['Нужно ли расписание по комнатам?|Do you need the plan of the rooms?|방 배정표도 필요한가요?', 'Нет, только их количество.|No, only their number.|아니요, 방의 수만 필요합니다.']],
  },
  'top-k-frequent': {
    size: upTo(100_000), values: 'Целые числа, бывают отрицательные.|Integers, some may be negative.|정수이며 음수도 있습니다.', order: 'Порядок в ответе не важен.|The order of the answer does not matter.|답의 순서는 상관없습니다.', empty: no,
    more: [['Что при одинаковой частоте?|What about ties?|횟수가 같으면요?', 'Спорных случаев не будет: ответ всегда один.|There are no doubtful cases: the answer is always unique.|애매한 경우는 없습니다. 답은 항상 하나입니다.'], ['Может ли k быть больше количества разных чисел?|Can k be more than the number of different values?|k가 서로 다른 숫자의 수보다 클 수 있나요?', 'Нет, k от 1 до количества разных чисел.|No, k goes from 1 to the number of different values.|아니요, k는 1부터 서로 다른 숫자의 수까지입니다.']],
  },
  'k-closest': {
    size: 'До 60 000 точек, а k обычно намного меньше.|Up to 60,000 points, and k is usually much smaller.|점은 최대 60,000개이고 k는 보통 훨씬 작습니다.', values: 'Целые координаты, бывают отрицательные.|Whole coordinates, some negative.|정수 좌표이며 음수도 있습니다.', order: 'Порядок точек в ответе не важен.|The order of the points in the answer does not matter.|답의 점 순서는 상관없습니다.',
    more: [['Какое расстояние считать?|Which distance do you mean?|어떤 거리를 말하나요?', 'Обычное, по прямой: корень из x² + y².|The usual one, in a straight line: the root of x² + y².|일반적인 직선 거리, 즉 x² + y²의 제곱근입니다.'], ['Может ли k быть больше количества точек?|Can k be more than the number of points?|k가 점의 수보다 클 수 있나요?', 'Нет, k от 1 до количества точек.|No, k goes from 1 to the number of points.|아니요, k는 1부터 점의 수까지입니다.']],
  },
  'tree-diameter': {
    size: 'До 10 000 узлов. Дерево не слишком глубокое, рекурсия подходит.|Up to 10,000 nodes. The tree is not too deep, recursion is fine.|노드 최대 10,000개입니다. 너무 깊지 않아 재귀를 써도 됩니다.', empty: 'Да. Для пустого дерева и для одного узла ответ 0.|Yes. An empty tree and a single node both give 0.|네. 빈 트리와 노드 하나의 답은 모두 0입니다.',
    more: [['Считать узлы или шаги между ними?|Do I count the nodes or the steps between them?|노드를 세나요, 간선을 세나요?', 'Шаги. Два соединённых узла: длина 1.|The steps. Two connected nodes have length 1.|간선을 셉니다. 연결된 두 노드의 길이는 1입니다.'], ['Обязательно ли путь идёт через корень?|Must the path go through the root?|경로가 꼭 루트를 지나야 하나요?', 'Нет, он может лежать целиком в одной ветке.|No, it may lie completely inside one branch.|아니요, 한쪽 가지 안에만 있을 수도 있습니다.']],
  },
  'level-order': {
    size: 'До 10 000 узлов.|Up to 10,000 nodes.|노드 최대 10,000개입니다.', values: nodeValues, empty: 'Да. Для пустого дерева вернуть пустой список.|Yes. Return an empty list for an empty tree.|네. 빈 트리는 빈 목록을 반환합니다.', order: 'Уровни сверху вниз, внутри уровня слева направо.|Levels from top to bottom, and from left to right inside a level.|레벨은 위에서 아래로, 레벨 안에서는 왼쪽에서 오른쪽으로입니다.',
  },
  'validate-bst': {
    size: 'До 10 000 узлов.|Up to 10,000 nodes.|노드 최대 10,000개입니다.', values: 'Целые числа, бывают отрицательные и очень большие.|Integers, some negative and some very large.|정수이며 음수와 아주 큰 수도 있습니다.', empty: 'Да. Пустое дерево правильное, ответ true.|Yes. An empty tree is valid: true.|네. 빈 트리는 올바르므로 true입니다.',
    repeats: 'Могут встретиться, но тогда дерево неправильное: нужно строго меньше и строго больше.|They may occur, and then the tree is not valid: it has to be strictly smaller and strictly greater.|나올 수 있지만 그러면 올바르지 않습니다. 반드시 더 작거나 더 커야 합니다.',
  },
  'lowest-common-ancestor': {
    size: 'До 10 000 узлов.|Up to 10,000 nodes.|노드 최대 10,000개입니다.', repeats: 'Нет, все значения разные.|No, all values are different.|아니요, 모든 값이 다릅니다.', none: 'Такого не будет: p и q всегда есть в дереве.|That does not happen: p and q are always in the tree.|그런 경우는 없습니다. p와 q는 항상 트리에 있습니다.',
    more: [['А если p лежит под q?|What if p is below q?|p가 q 아래에 있으면요?', 'Тогда ответ q: узел считается и своим предком.|Then the answer is q: a node counts as its own ancestor.|그러면 답은 q입니다. 노드는 자기 자신의 조상으로도 봅니다.'], ['Это дерево поиска?|Is it a search tree?|이진 탐색 트리인가요?', 'Нет, обычное двоичное дерево, порядка в значениях нет.|No, a plain binary tree; the values are in no order.|아니요, 일반 이진 트리이며 값에 순서가 없습니다.']],
  },
  'number-of-islands': {
    size: 'До 200 × 200 клеток.|Up to 200 × 200 cells.|최대 200 × 200칸입니다.', values: 'Числа 1 (суша) и 0 (вода).|The numbers 1 (land) and 0 (water).|숫자 1(땅)과 0(물)입니다.', change: 'Карту менять можно.|You may change the map.|지도를 바꿔도 됩니다.', none: 'Если суши нет, вернуть 0.|If there is no land, return 0.|땅이 없으면 0을 반환합니다.',
    more: [['Соединяются ли клетки по углам?|Do cells connect at the corners?|대각선으로도 연결되나요?', 'Нет, только сторонами: вверх, вниз, влево, вправо.|No, only by sides: up, down, left, right.|아니요, 상하좌우로만 연결됩니다.']],
  },
  'rotting-oranges': {
    size: 'Небольшая доска, но считай до 200 × 200 клеток.|A small board, but think of up to 200 × 200 cells.|작은 보드지만 200 × 200칸까지로 생각하세요.', none: 'Если свежий останется навсегда, вернуть −1.|If a fresh one stays forever, return −1.|신선한 것이 끝까지 남으면 −1을 반환합니다.',
    more: [['А если свежих нет с самого начала?|What if there are no fresh ones at the start?|처음부터 신선한 것이 없으면요?', 'Тогда ответ 0, ждать нечего.|Then the answer is 0, there is nothing to wait for.|답은 0입니다. 기다릴 필요가 없습니다.'], ['Гнилых может быть сразу несколько?|Can there be several rotten ones at the start?|처음에 썩은 것이 여러 개일 수 있나요?', 'Да, и портят они все одновременно. Может не быть и ни одного.|Yes, and all of them spread at the same time. There may also be none.|네, 모두 동시에 퍼집니다. 하나도 없을 수도 있습니다.'], ['Портятся ли соседи по углам?|Do corner neighbours rot?|대각선 이웃도 썩나요?', 'Нет, только по сторонам.|No, only neighbours by side.|아니요, 상하좌우 이웃만 썩습니다.']],
  },
  'course-schedule': {
    size: 'До 50 000 курсов и примерно столько же условий.|Up to 50,000 courses and about as many conditions.|과목 최대 50,000개, 조건도 비슷하게 있습니다.', empty: 'Условий может не быть совсем. Тогда ответ true.|There may be no conditions at all. Then the answer is true.|조건이 전혀 없을 수도 있습니다. 그러면 true입니다.',
    more: [['Нужен ли сам порядок курсов?|Do you need the order of the courses?|과목의 순서도 필요한가요?', 'Нет, только можно или нельзя: true или false.|No, only whether it is possible: true or false.|아니요, 가능한지만 true 또는 false로 답하면 됩니다.'], ['Могут ли курсы зависеть друг от друга по кругу?|Can courses depend on each other in a circle?|과목이 서로 순환해서 의존할 수 있나요?', 'Да, и тогда их пройти нельзя: ответ false.|Yes, and then they cannot be finished: false.|네, 그러면 이수할 수 없으므로 false입니다.'], ['Все ли курсы связаны между собой?|Are all courses connected?|모든 과목이 연결되어 있나요?', 'Нет, бывают отдельные группы и курсы без условий.|No, there may be separate groups and courses without conditions.|아니요, 따로 떨어진 그룹이나 조건이 없는 과목도 있습니다.']],
  },
  'network-delay': {
    size: 'Считай до 1000 серверов и до 10 000 связей.|Think of up to 1,000 servers and 10,000 connections.|서버 1,000대, 연결 10,000개까지로 생각하세요.', values: 'Время целое и не бывает отрицательным.|Times are whole numbers and never negative.|시간은 정수이며 음수는 없습니다.', none: 'Если до кого-то сигнал не дойдёт, вернуть −1.|If someone never gets the signal, return −1.|신호를 받지 못하는 서버가 있으면 −1을 반환합니다.',
    more: [['Связь работает в обе стороны?|Does a connection work both ways?|연결은 양방향인가요?', 'Нет, только от a к b.|No, only from a to b.|아니요, a에서 b로만 갑니다.'], ['Сигнал идёт по всем связям сразу?|Does the signal travel along all connections at once?|신호는 모든 연결로 동시에 가나요?', 'Да, каждый сервер сразу передаёт его всем соседям.|Yes, every server passes it to all its neighbours at once.|네, 각 서버는 모든 이웃에게 바로 전달합니다.'], ['А если сервер один?|What if there is only one server?|서버가 하나뿐이면요?', 'Тогда ответ 0.|Then the answer is 0.|답은 0입니다.']],
  },
  'word-ladder': {
    size: 'Считай до 5000 слов, до 10 букв в каждом.|Think of up to 5,000 words with up to 10 letters.|단어 5,000개, 각 10글자까지로 생각하세요.', values: 'Маленькие латинские буквы, все слова одной длины.|Lowercase Latin letters, all words have the same length.|영어 소문자이며 모든 단어의 길이가 같습니다.', none: 'Вернуть 0.|Return 0.|0을 반환합니다.',
    more: [['Должны ли начало и конец быть в списке?|Do the first and the last word have to be in the list?|첫 단어와 마지막 단어도 목록에 있어야 하나요?', 'Конец должен, иначе ответ 0. Начало не обязано.|The last one does, otherwise the answer is 0. The first one does not.|마지막 단어는 있어야 하고 없으면 0입니다. 첫 단어는 없어도 됩니다.'], ['Считать шаги или слова?|Do I count steps or words?|단계를 세나요, 단어를 세나요?', 'Слова, вместе с первым и последним.|Words, with the first and the last.|첫 단어와 마지막 단어를 포함한 단어 수입니다.']],
  },
  'lru-cache': {
    calls: 'Около 40 000, get и put вперемешку.|About 40,000, get and put mixed.|get과 put을 섞어 약 40,000번입니다.', none: 'get возвращает −1.|get returns −1.|get은 −1을 반환합니다.',
    more: [['put с ключом, который уже есть?|What about put with a key that is already there?|이미 있는 키로 put하면요?', 'Значение заменяется, запись становится самой свежей. Никого не выбрасываем.|The value is replaced and the record becomes the newest. Nothing is thrown out.|값을 바꾸고 가장 최근 항목이 됩니다. 버리는 것은 없습니다.'], ['Считается ли get использованием?|Does get count as use?|get도 사용으로 치나요?', 'Да, и get, и put.|Yes, both get and put.|네, get과 put 모두입니다.'], ['Какая может быть вместимость?|How large is the capacity?|용량은 얼마나 되나요?', 'От 1 до 20 000 записей.|From 1 to 20,000 records.|1개부터 20,000개까지입니다.']],
  },
  'rate-limiter': {
    calls: 'Около 60 000. Время в них не убывает, а одинаковое бывает.|About 60,000. The time never goes back, but it can be the same.|약 60,000번입니다. 시간은 뒤로 가지 않지만 같을 수는 있습니다.',
    more: [['Считаем отдельно по каждому пользователю?|Is it counted separately for every user?|사용자마다 따로 세나요?', 'Да, пользователи друг другу не мешают.|Yes, users do not affect each other.|네, 사용자끼리는 영향을 주지 않습니다.'], ['Считаются ли отклонённые запросы?|Do rejected requests count?|거절된 요청도 세나요?', 'Нет, только пропущенные.|No, only the ones that passed.|아니요, 통과한 요청만 셉니다.'], ['Запрос ровно через window секунд: старый ещё в окне?|A request exactly window seconds later: is the old one still inside?|정확히 window초 뒤의 요청이면 이전 것은 아직 창 안에 있나요?', 'Уже нет: запрос из t выходит в t + window.|No: a request at t leaves at t + window.|아니요. t의 요청은 t + window에 나갑니다.']],
  },
  'min-stack': {
    calls: 'Считай до 30 000, поэтому каждый вызов должен быть O(1).|Think of up to 30,000, so every call has to be O(1).|30,000번까지로 생각하세요. 그래서 모든 호출이 O(1)이어야 합니다.', values: billion, repeats: 'Да, и минимум тоже может повторяться: после одного pop он остаётся.|Yes, the minimum may repeat as well: after one pop it is still there.|네, 최솟값도 중복될 수 있습니다. 한 번 pop해도 남아 있습니다.',
    empty: 'pop, top и getMin на пустом стеке не вызываются.|pop, top and getMin are never called on an empty stack.|빈 스택에서 pop, top, getMin은 호출되지 않습니다.',
  },
  trie: {
    calls: 'Считай до 30 000 вызовов, слова до 2000 букв.|Think of up to 30,000 calls and words of up to 2,000 letters.|호출 30,000번, 단어 2,000글자까지로 생각하세요.', values: latin, repeats: 'Да, вставить одно слово дважды можно, ничего не меняется.|Yes, a word may be inserted twice; nothing changes.|네, 같은 단어를 두 번 넣어도 되며 달라지는 것은 없습니다.',
    more: [['search найдёт начало другого слова?|Does search find the beginning of another word?|search가 다른 단어의 앞부분도 찾나요?', 'Нет, только целое вставленное слово. Начало ищет startsWith.|No, only a whole word that was inserted. startsWith is for beginnings.|아니요, 넣은 단어 전체만 찾습니다. 앞부분은 startsWith가 찾습니다.'], ['Подходит ли само слово для startsWith?|Does a whole word count for startsWith?|단어 전체도 startsWith에 해당하나요?', 'Да, слово начинается само с себя.|Yes, a word begins with itself.|네, 단어는 자기 자신으로 시작합니다.']],
  },
  'randomized-set': {
    calls: 'Около 80 000, поэтому каждый вызов должен быть O(1).|About 80,000, so every call has to be O(1).|약 80,000번입니다. 그래서 모든 호출이 O(1)이어야 합니다.', repeats: 'Нет, это множество. Повторный insert возвращает false.|No, it is a set. A second insert returns false.|아니요, 집합입니다. 다시 insert하면 false입니다.', none: 'remove возвращает false, если числа нет.|remove returns false when the number is missing.|숫자가 없으면 remove는 false를 반환합니다.',
    empty: 'getRandom на пустом множестве не вызывается.|getRandom is never called on an empty set.|빈 집합에서 getRandom은 호출되지 않습니다.', more: [['Все ли числа должны выпадать одинаково часто?|Must every number be equally likely?|모든 숫자가 나올 확률이 같아야 하나요?', 'Да, вероятность у всех одинаковая.|Yes, all have the same chance.|네, 모두 같은 확률입니다.']],
  },
  subsets: {
    size: 'Небольшая, до 10 чисел: ответов уже 1024.|Short, up to 10 numbers: that is 1,024 answers already.|짧습니다. 10개까지이며 답은 이미 1,024개입니다.', repeats: 'Нет, все числа разные.|No, all numbers are different.|아니요, 모두 다릅니다.', empty: 'Да. Ответ тогда [[]]: одно пустое подмножество.|Yes. The answer is then [[]]: one empty subset.|네. 그러면 답은 [[]], 빈 부분집합 하나입니다.', order: 'Порядок не важен, повторяться подмножества не должны.|The order does not matter, but no subset may appear twice.|순서는 상관없지만 같은 부분집합이 두 번 나오면 안 됩니다.',
  },
  'combination-sum': {
    size: 'До 30 чисел, target до 40.|Up to 30 numbers, target up to 40.|숫자 30개, target은 40까지입니다.', values: 'Только положительные, от 1. Нуля и отрицательных нет.|Only positive ones, from 1. No zero and no negative numbers.|1 이상의 양수만 있습니다. 0과 음수는 없습니다.', repeats: 'В списке числа разные. В наборе одно число можно брать сколько угодно раз.|The numbers in the list are different. In a combination one number may be used any number of times.|목록의 숫자는 모두 다릅니다. 조합에서는 같은 수를 여러 번 써도 됩니다.',
    none: 'Вернуть пустой список.|Return an empty list.|빈 목록을 반환합니다.', order: 'Порядок не важен: [2, 3] и [3, 2] это один набор.|The order does not matter: [2, 3] and [3, 2] are the same combination.|순서는 상관없습니다. [2, 3]과 [3, 2]는 같은 조합입니다.',
  },
  'word-search': {
    size: 'Доска до 6 × 6, слово до 15 букв.|A board of up to 6 × 6 and a word of up to 15 letters.|보드는 6 × 6, 단어는 15글자까지입니다.', values: 'Латинские буквы. Большие и маленькие разные.|Latin letters. Uppercase and lowercase are different.|영어 글자이며 대문자와 소문자는 다릅니다.', change: 'Доску можно временно менять, если потом вернуть как было.|You may change the board for a moment if you put it back afterwards.|나중에 되돌려 놓는다면 보드를 잠시 바꿔도 됩니다.',
    more: [['Можно ли идти по диагонали?|May I move diagonally?|대각선으로 갈 수 있나요?', 'Нет, только вверх, вниз, влево и вправо.|No, only up, down, left and right.|아니요, 상하좌우로만 갑니다.'], ['Можно ли пройти клетку дважды?|May I use a cell twice?|같은 칸을 두 번 쓸 수 있나요?', 'В одном слове нет.|Not in one word.|한 단어 안에서는 안 됩니다.']],
  },
  'best-time-stock': {
    size: 'До 100 000 дней.|Up to 100,000 days.|최대 100,000일입니다.', values: 'Целые цены, 0 или больше.|Whole prices, 0 or more.|0 이상의 정수 가격입니다.', none: 'Если цена только падает, вернуть 0: можно не покупать.|If the price only falls, return 0: you may skip buying.|가격이 계속 떨어지면 0을 반환합니다. 사지 않아도 됩니다.', empty: 'Пустым не будет. Для одного дня ответ 0.|It is never empty. The answer for a single day is 0.|비어 있지 않습니다. 하루뿐이면 답은 0입니다.',
    more: [['Сколько раз можно купить и продать?|How many times may I buy and sell?|몇 번 사고팔 수 있나요?', 'Один раз купить и потом один раз продать, позже покупки.|Buy once and sell once, later than you bought.|한 번 사고, 그 뒤에 한 번 팝니다.']],
  },
  'house-robber': {
    size: 'До 100 домов.|Up to 100 houses.|집은 최대 100채입니다.', values: 'Целые суммы, 0 или больше.|Whole amounts, 0 or more.|0 이상의 정수 금액입니다.', empty: 'Да. Без домов ответ 0.|Yes. Without houses the answer is 0.|네. 집이 없으면 답은 0입니다.',
    more: [['Первый и последний дом соседи?|Are the first and the last house neighbours?|첫 집과 마지막 집은 이웃인가요?', 'Нет, дома стоят в ряд, а не по кругу.|No, the houses stand in a row, not in a circle.|아니요, 원형이 아니라 한 줄로 서 있습니다.'], ['Можно ли пропустить два дома подряд?|May I skip two houses in a row?|두 집을 연속으로 건너뛰어도 되나요?', 'Да: в [2, 1, 1, 2] лучше взять края, 2 + 2 = 4.|Yes: in [2, 1, 1, 2] it is best to take both ends, 2 + 2 = 4.|네. [2, 1, 1, 2]에서는 양 끝을 가져가 2 + 2 = 4가 최선입니다.']],
  },
  'coin-change': {
    size: 'До 12 видов монет, сумма до 10 000.|Up to 12 kinds of coins, the amount up to 10,000.|동전 종류 12개, 금액은 10,000까지입니다.', values: 'Целые положительные номиналы, порядок любой.|Whole positive values, in any order.|양의 정수이며 순서는 정해져 있지 않습니다.', none: 'Вернуть −1.|Return −1.|−1을 반환합니다.',
    more: [['Если сумма 0?|What if the amount is 0?|금액이 0이면요?', 'Нужно 0 монет, ответ 0.|You need 0 coins, so the answer is 0.|동전이 필요 없으므로 답은 0입니다.'], ['Монет каждого вида сколько угодно?|Are there any number of coins of each kind?|동전은 종류마다 몇 개든 쓸 수 있나요?', 'Да, запас не ограничен.|Yes, the supply is unlimited.|네, 제한이 없습니다.']],
  },
  'longest-increasing': {
    size: 'До 60 000 чисел.|Up to 60,000 numbers.|최대 60,000개입니다.', values: billion, empty: 'Да. Для пустого массива ответ 0.|Yes. The answer for an empty array is 0.|네. 빈 배열의 답은 0입니다.', repeats: 'Да, но рост строгий: для [7, 7, 7] ответ 1.|Yes, but it has to grow strictly: [7, 7, 7] gives 1.|네, 하지만 반드시 커져야 합니다. [7, 7, 7]의 답은 1입니다.',
    more: [['Числа должны стоять подряд?|Do the numbers have to be next to each other?|숫자가 연속으로 있어야 하나요?', 'Нет, между ними можно пропускать, но порядок менять нельзя.|No, you may skip some in between, but you cannot change their order.|아니요, 사이의 수를 건너뛰어도 되지만 순서는 바꿀 수 없습니다.']],
  },
  'word-break': {
    size: 'Строка до 300 букв, в списке до 1000 слов.|A string of up to 300 letters and up to 1,000 words.|문자열 300글자, 단어 1,000개까지입니다.', values: latin, repeats: 'Да, одно слово можно взять несколько раз.|Yes, a word may be used several times.|네, 한 단어를 여러 번 써도 됩니다.',
    more: [['Нужно ли использовать все слова из списка?|Do I have to use all the words?|목록의 단어를 모두 써야 하나요?', 'Нет, любые подходящие.|No, any that fit.|아니요, 맞는 것만 쓰면 됩니다.'], ['Вернуть разбиение или только ответ «можно»?|Do I return the cuts or only whether it is possible?|나눈 결과를 반환하나요, 가능한지만 답하나요?', 'Только true или false.|Only true or false.|true 또는 false만 반환합니다.']],
  },
  'jump-game': {
    size: 'Около 50 000 клеток.|About 50,000 cells.|약 50,000칸까지입니다.', values: 'Целые числа, 0 или больше. Ноль значит: отсюда дальше не прыгнуть.|Whole numbers, 0 or more. Zero means that you cannot jump from there.|0 이상의 정수입니다. 0이면 그 칸에서 더 갈 수 없습니다.', empty: 'Пустым не будет. Если клетка одна, ты уже на месте: true.|It is never empty. With a single cell you are there already: true.|비어 있지 않습니다. 칸이 하나면 이미 도착한 것이므로 true입니다.',
    more: [['Прыгать нужно ровно на столько?|Do I have to jump exactly that far?|정확히 그만큼 뛰어야 하나요?', 'Нет, на любое расстояние от 1 до этого числа.|No, any distance from 1 up to that number.|아니요, 1부터 그 수까지 원하는 만큼 뛸 수 있습니다.'], ['Нужно ли количество прыжков?|Do you need the number of jumps?|점프 횟수도 필요한가요?', 'Нет, только можно ли дойти.|No, only whether the end can be reached.|아니요, 도착할 수 있는지만 답하면 됩니다.']],
  },
}

export interface Fact { ask: string; answer: string; topic: Topic | null }
/** Everything the interviewer knows about a problem, the questions of its own first: they are the ones people forget. */
export function factsOf(id: string): Fact[] {
  const { more = [], ...common } = KNOWN[id] ?? {}
  return [...more.map(([ask, answer]) => ({ ask, answer, topic: null })), ...(Object.keys(TOPICS) as Topic[]).flatMap(topic => (common[topic] ? [{ ask: TOPICS[topic][0], answer: common[topic], topic }] : []))]
}

const STOP = new Set('what when does have with that this there from into must need should would could will your they them than then only same more many much some are can the and for how may any not'.split(' '))
/** Longer words by their beginning, so "repeated" and "repeats" are the same word. */
const wordsOf = (text: string) => new Set((text.toLowerCase().match(/[\p{L}\p{N}]{2,}/gu) ?? []).filter(word => (word.length > 3 || /[^a-z]/.test(word)) && !STOP.has(word)).map(word => word.slice(0, /[가-힣]/.test(word) ? 2 : 5)))
/** Which facts a question asks for when no AI is there to understand it. */
export function matching(facts: Fact[], question: string): number[] {
  const words = wordsOf(question)
  const scores = facts.map(fact => (fact.topic && TOPICS[fact.topic][1].test(question) ? 2 : 0) + (fact.topic ? 0 : [...wordsOf(fact.ask.replaceAll('|', ' '))].filter(word => words.has(word)).length))
  const best = Math.max(...scores, 0)
  return best < 2 ? [] : scores.flatMap((score, index) => (score === best ? [index] : [])).slice(0, 2)
}
