// Lists, heaps, trees, graphs and own data structures.
import type { Group, Json } from '../../code/problem.ts'

const range = (count: number, value: (index: number) => Json = index => index): Json[] => Array.from({ length: count }, (_, index) => value(index))

export const LISTS: Group = {
  id: 'lists', learn: 'lru', name: 'Связный список|Linked list|연결 리스트',
  sign: 'Дан список из узлов со ссылками? Нарисуй стрелки на бумаге. Почти всегда помогает лишний узел перед началом и второй указатель.|You get nodes with links? Draw the arrows on paper. An extra node before the head and a second pointer help almost every time.|링크로 이어진 노드가 주어졌나요? 종이에 화살표를 그리세요. 머리 앞의 여분 노드와 두 번째 포인터가 거의 항상 도움이 됩니다.',
  problems: [
    {
      id: 'reverse-list', leetcode: 206, title: 'Reverse Linked List', level: 'Easy', name: 'reverseList', args: 'head:list', returns: 'list',
      text: 'Разверни связный список: 1 → 2 → 3 должно стать 3 → 2 → 1. Верни новое начало.|Reverse a linked list: 1 → 2 → 3 has to become 3 → 2 → 1. Return the new head.|연결 리스트를 뒤집으세요. 1 → 2 → 3은 3 → 2 → 1이 되어야 합니다. 새 머리를 반환합니다.',
      cases: [[[[1, 2, 3, 4, 5]], [5, 4, 3, 2, 1]], [[[1, 2]], [2, 1]], [[[]], []], [[[7]], [7]]],
      hints: [
        'Каждую стрелку нужно развернуть назад. Что потеряется, если сразу её изменить?|Every arrow has to point back. What do you lose if you change it at once?|모든 화살표를 뒤로 돌려야 합니다. 바로 바꾸면 무엇을 잃을까요?',
        'Сначала запомни следующий узел, потом меняй стрелку.|First remember the next node, then change the arrow.|먼저 다음 노드를 기억하고 화살표를 바꾸세요.',
        'Держи два указателя: previous (уже развёрнутая часть) и node. Запомни node.next, направь node.next на previous, сдвинь оба. В конце previous это новое начало.|Keep two pointers: previous (the part already reversed) and node. Remember node.next, point node.next to previous, move both. At the end previous is the new head.|previous(이미 뒤집힌 부분)와 node 두 포인터를 둡니다. node.next를 기억하고, node.next를 previous로 돌리고, 둘 다 옮깁니다. 끝나면 previous가 새 머리입니다.',
      ],
      cost: ['O(n)', 'O(1)'],
      js: `function reverseList(head) {
  let previous = null, node = head;
  while (node) {
    const next = node.next;
    node.next = previous;
    previous = node;
    node = next;
  }
  return previous;
}`,
      py: `def reverse_list(head):
    previous, node = None, head
    while node:
        node.next, previous, node = previous, node, node.next
    return previous`,
    },
    {
      id: 'merge-two-lists', leetcode: 21, title: 'Merge Two Sorted Lists', level: 'Easy', name: 'mergeTwoLists', args: 'a:list, b:list', returns: 'list',
      text: 'Соедини два отсортированных списка в один отсортированный.|Merge two sorted lists into one sorted list.|정렬된 두 리스트를 하나의 정렬된 리스트로 합치세요.',
      cases: [[[[1, 2, 4], [1, 3, 4]], [1, 1, 2, 3, 4, 4]], [[[], []], []], [[[], [0]], [0]], [[[5], [1, 2]], [1, 2, 5]]],
      hints: [
        'Какой узел станет первым? А следующим?|Which node comes first? And next?|어떤 노드가 첫 번째가 될까요? 그다음은요?',
        'Чтобы не разбирать начало отдельно, создай лишний узел и прицепляй к нему.|To avoid a special case for the head, create an extra node and attach to it.|머리를 따로 처리하지 않도록 여분의 노드를 만들고 거기에 이어 붙이세요.',
        'Пока оба списка не пусты, прицепляй меньший узел и двигай его список. Когда один кончился, прицепи остаток другого целиком. Верни узел после лишнего.|While both lists have nodes, attach the smaller one and move its list. When one ends, attach the rest of the other. Return the node after the extra one.|둘 다 비지 않은 동안 작은 노드를 붙이고 그 리스트를 옮깁니다. 하나가 끝나면 나머지를 통째로 붙이고, 여분 노드의 다음을 반환합니다.',
      ],
      cost: ['O(n + m)', 'O(1)'],
      js: `function mergeTwoLists(a, b) {
  const extra = new ListNode();
  let tail = extra;
  while (a && b) {
    if (a.val <= b.val) { tail.next = a; a = a.next; }
    else { tail.next = b; b = b.next; }
    tail = tail.next;
  }
  tail.next = a ?? b;
  return extra.next;
}`,
      py: `def merge_two_lists(a, b):
    tail = extra = ListNode()
    while a and b:
        if a.val <= b.val:
            tail.next, a = a, a.next
        else:
            tail.next, b = b, b.next
        tail = tail.next
    tail.next = a or b
    return extra.next`,
    },
    {
      id: 'remove-nth', leetcode: 19, title: 'Remove Nth Node From End of List', level: 'Medium', name: 'removeNthFromEnd', args: 'head:list, n:int', returns: 'list',
      text: 'Удали n-й узел с конца списка и верни начало. Постарайся пройти список один раз.|Remove the n-th node from the end and return the head. Try to walk the list only once.|끝에서 n번째 노드를 지우고 머리를 반환하세요. 리스트를 한 번만 지나 보세요.',
      cases: [[[[1, 2, 3, 4, 5], 2], [1, 2, 3, 5]], [[[1], 1], []], [[[1, 2], 1], [1]], [[[1, 2], 2], [2]]],
      hints: [
        'Как узнать, что до конца осталось ровно n узлов, не считая длину?|How do you know that exactly n nodes are left without counting the length?|길이를 세지 않고 끝까지 정확히 n개 남았다는 것을 어떻게 알까요?',
        'Пусти двух бегунов с расстоянием n между ними.|Send two runners with a gap of n between them.|n만큼 떨어진 두 주자를 보내세요.',
        'Первый уходит на n узлов вперёд. Потом оба идут вместе: когда первый дошёл до конца, второй стоит перед нужным узлом. Лишний узел в начале спасает, когда удалять нужно первый.|The first goes n nodes ahead. Then both walk together: when the first reaches the end, the second stands before the node. An extra node at the start helps when the head has to go.|첫 번째가 n개 먼저 간 뒤 함께 걷습니다. 첫 번째가 끝에 닿으면 두 번째는 지울 노드 바로 앞에 있습니다. 머리를 지울 때는 앞의 여분 노드가 도움이 됩니다.',
      ],
      cost: ['O(n)', 'O(1)'],
      js: `function removeNthFromEnd(head, n) {
  const extra = new ListNode(0, head);
  let ahead = extra, before = extra;
  for (let i = 0; i < n; i++) ahead = ahead.next;
  while (ahead.next) { ahead = ahead.next; before = before.next; }
  before.next = before.next.next;
  return extra.next;
}`,
      py: `def remove_nth_from_end(head, n):
    ahead = before = extra = ListNode(0, head)
    for _ in range(n):
        ahead = ahead.next
    while ahead.next:
        ahead, before = ahead.next, before.next
    before.next = before.next.next
    return extra.next`,
    },
  ],
}

export const HEAP: Group = {
  id: 'heap', learn: 'top-k', name: 'Интервалы и куча|Intervals and heaps|구간과 힙',
  sign: 'Есть начало и конец? Сначала отсортируй по началу. Нужны «k самых» или всё время самый маленький? Бери кучу.|There is a start and an end? Sort by the start first. You need “the top k” or always the smallest? Use a heap.|시작과 끝이 있나요? 먼저 시작으로 정렬하세요. "상위 k개"나 항상 가장 작은 것이 필요하면 힙을 쓰세요.',
  problems: [
    {
      id: 'merge-intervals', leetcode: 56, title: 'Merge Intervals', level: 'Medium', name: 'mergeIntervals', args: 'intervals:int[][]', returns: 'int[][]', order: 'any',
      text: 'Даны отрезки [начало, конец]. Соедини те, что пересекаются или касаются, и верни получившиеся отрезки.|You get intervals [start, end]. Join those that overlap or touch and return the result.|[시작, 끝] 구간들이 주어집니다. 겹치거나 맞닿은 구간을 합쳐 결과를 반환하세요.',
      cases: [[[[[1, 3], [2, 6], [8, 10], [15, 18]]], [[1, 6], [8, 10], [15, 18]]], [[[[1, 4], [4, 5]]], [[1, 5]]], [[[[1, 10], [2, 3]]], [[1, 10]]], [[[[5, 6], [1, 2]]], [[1, 2], [5, 6]]]],
      speed: () => [[range(40_000, index => [(40_000 - (index as number)) * 3, (40_000 - (index as number)) * 3 + 1])], range(40_000, index => [((index as number) + 1) * 3, ((index as number) + 1) * 3 + 1])],
      hints: [
        'В каком порядке смотреть отрезки, чтобы сравнивать каждый только с предыдущим?|In which order can you compare every interval only with the previous one?|어떤 순서로 보면 각 구간을 바로 앞과만 비교해도 될까요?',
        'После сортировки по началу отрезок пересекается с последним в ответе, если его начало не больше конца последнего.|After sorting by the start an interval overlaps the last one in the answer if its start is not greater than that end.|시작으로 정렬하면, 시작이 답의 마지막 구간의 끝 이하일 때 겹칩니다.',
        'Отсортируй по началу. Пересекается: продли конец последнего до большего из двух концов. Не пересекается: добавь новый отрезок. Не забудь про отрезок внутри другого, [1,10] и [2,3].|Sort by the start. Overlap: extend the last end to the greater of the two. No overlap: add a new interval. Do not forget one inside another, [1,10] and [2,3].|시작으로 정렬합니다. 겹치면 마지막 끝을 두 끝 중 큰 값으로 늘리고, 아니면 새로 추가합니다. [1,10]과 [2,3]처럼 안에 든 구간도 잊지 마세요.',
      ],
      cost: ['O(n log n)', 'O(n)'],
      js: `function mergeIntervals(intervals) {
  intervals.sort((a, b) => a[0] - b[0]);
  const merged = [];
  for (const [start, end] of intervals) {
    const last = merged.at(-1);
    if (last && start <= last[1]) last[1] = Math.max(last[1], end);
    else merged.push([start, end]);
  }
  return merged;
}`,
      py: `def merge_intervals(intervals):
    merged = []
    for start, end in sorted(intervals):
        if merged and start <= merged[-1][1]:
            merged[-1][1] = max(merged[-1][1], end)
        else:
            merged.append([start, end])
    return merged`,
    },
    {
      id: 'meeting-rooms', leetcode: 253, title: 'Meeting Rooms II', level: 'Medium', name: 'minMeetingRooms', args: 'meetings:int[][]', returns: 'int',
      text: 'Даны встречи [начало, конец]. Сколько комнат нужно, чтобы ни одна встреча не ждала? Если одна кончается в 5, а другая начинается в 5, хватит одной комнаты.|You get meetings [start, end]. How many rooms do you need so that no meeting waits? If one ends at 5 and another starts at 5, one room is enough.|[시작, 끝] 회의들이 주어집니다. 어떤 회의도 기다리지 않으려면 방이 몇 개 필요할까요? 하나가 5에 끝나고 다른 하나가 5에 시작하면 방 하나로 충분합니다.',
      cases: [[[[[0, 30], [5, 10], [15, 20]]], 2], [[[[7, 10], [2, 4]]], 1], [[[[1, 5], [5, 8]]], 1], [[[]], 0], [[[[1, 9], [2, 8], [3, 7], [10, 11]]], 3]],
      speed: () => [[range(40_000, index => [index, (index as number) + 100_000])], 40_000],
      hints: [
        'Комнат нужно столько, сколько встреч идёт одновременно в самый загруженный момент.|You need as many rooms as there are meetings at the same time in the busiest moment.|가장 붐비는 순간에 동시에 열리는 회의 수만큼 방이 필요합니다.',
        'Начинается встреча. Какая комната освободится раньше всех?|A meeting starts. Which room becomes free first?|회의가 시작됩니다. 어느 방이 가장 먼저 비나요?',
        'Отсортируй встречи по началу и храни в куче концы идущих. Если самый ранний конец не позже нового начала, убери его: комната свободна. Затем добавь новый конец. Ответ это наибольший размер кучи. Без кучи можно отсортировать начала и концы отдельно и идти двумя указателями.|Sort meetings by the start and keep the ends of the running ones in a heap. If the earliest end is not later than the new start, remove it: the room is free. Then add the new end. The answer is the largest size of the heap. Without a heap you can sort starts and ends separately and use two pointers.|시작으로 정렬하고 진행 중인 회의의 끝을 힙에 둡니다. 가장 이른 끝이 새 시작 이하이면 꺼내어 방을 비우고 새 끝을 넣습니다. 힙의 최대 크기가 답입니다. 힙이 없으면 시작과 끝을 따로 정렬해 두 포인터로 풀 수 있습니다.',
      ],
      cost: ['O(n log n)', 'O(n)'],
      js: `function minMeetingRooms(meetings) {
  const starts = meetings.map(([start]) => start).sort((a, b) => a - b);
  const ends = meetings.map(([, end]) => end).sort((a, b) => a - b);
  let rooms = 0, freed = 0;
  for (const start of starts) {
    if (start >= ends[freed]) freed++;
    else rooms++;
  }
  return rooms;
}`,
      py: `def min_meeting_rooms(meetings):
    running, most = [], 0
    for start, end in sorted(meetings):
        while running and running[0] <= start:
            heappop(running)
        heappush(running, end)
        most = max(most, len(running))
    return most`,
    },
    {
      id: 'top-k-frequent', leetcode: 347, title: 'Top K Frequent Elements', level: 'Medium', name: 'topKFrequent', args: 'nums:int[], k:int', returns: 'int[]', order: 'any',
      text: 'Верни k чисел, которые встречаются чаще всего. Порядок не важен, ответ всегда один.|Return the k numbers that occur most often. The order does not matter and the answer is unique.|가장 자주 나오는 수 k개를 반환하세요. 순서는 상관없고 답은 하나뿐입니다.',
      cases: [[[[1, 1, 1, 2, 2, 3], 2], [1, 2]], [[[1], 1], [1]], [[[4, 4, -1, -1, -1, 7], 1], [-1]], [[[5, 6, 7, 5, 6, 5], 3], [5, 6, 7]]],
      speed: () => [[[...range(90_000), ...range(10)], 10], range(10)],
      hints: [
        'Сначала посчитай, сколько раз встречается каждое число.|First count how often every number occurs.|먼저 각 수가 몇 번 나오는지 세세요.',
        'Сортировать все числа не обязательно: нужны только k самых частых.|You do not have to sort them all: only the top k matter.|전부 정렬할 필요는 없습니다. 상위 k개만 필요합니다.',
        'Держи кучу из k лучших, сверху самое редкое из них. Или сделай «корзины»: в корзине i лежат числа, встретившиеся i раз; собирай с конца. Корзины дают O(n).|Keep a heap of the best k with the rarest on top. Or use buckets: bucket i holds the numbers that occurred i times; collect from the end. Buckets give O(n).|가장 드문 것이 맨 위에 있는 크기 k의 힙을 두세요. 또는 i번 나온 수를 i번 버킷에 담고 뒤에서부터 모으면 O(n)입니다.',
      ],
      cost: ['O(n)', 'O(n)'],
      js: `function topKFrequent(nums, k) {
  const times = new Map();
  for (const number of nums) times.set(number, (times.get(number) ?? 0) + 1);
  const buckets = Array.from({ length: nums.length + 1 }, () => []);
  for (const [number, count] of times) buckets[count].push(number);
  const top = [];
  for (let count = nums.length; top.length < k; count--) top.push(...buckets[count]);
  return top.slice(0, k);
}`,
      py: `def top_k_frequent(nums, k):
    times = Counter(nums)
    return nlargest(k, times, key=times.get)`,
    },
    {
      id: 'k-closest', leetcode: 973, title: 'K Closest Points to Origin', level: 'Medium', name: 'kClosest', args: 'points:int[][], k:int', returns: 'int[][]', order: 'any',
      text: 'Даны точки [x, y]. Верни k точек, которые ближе всего к началу координат (0, 0). Порядок не важен.|You get points [x, y]. Return the k points closest to the origin (0, 0). The order does not matter.|[x, y] 점들이 주어집니다. 원점 (0, 0)에 가장 가까운 k개를 반환하세요. 순서는 상관없습니다.',
      cases: [[[[[1, 3], [-2, 2]], 1], [[-2, 2]]], [[[[3, 3], [5, -1], [-2, 4]], 2], [[3, 3], [-2, 4]]], [[[[0, 1], [1, 0]], 2], [[0, 1], [1, 0]]]],
      speed: () => [[range(60_000, index => [60_000 - (index as number), 0]), 2], [[1, 0], [2, 0]]],
      hints: [
        'Расстояние это корень из x² + y². Нужен ли корень, чтобы сравнивать?|The distance is the root of x² + y². Do you need the root to compare?|거리는 x² + y²의 제곱근입니다. 비교할 때 제곱근이 필요할까요?',
        'Самое простое: отсортировать по x² + y² и взять k первых. Скажи это вслух, потом улучшай.|The simplest way: sort by x² + y² and take the first k. Say it out loud, then improve it.|가장 간단한 방법은 x² + y²로 정렬해 앞의 k개를 고르는 것입니다. 먼저 말하고 나서 개선하세요.',
        'Для миллиона точек и k = 10 держи кучу из k лучших, сверху самая дальняя. Новая точка ближе верхней: замени. Памяти нужно только на k точек, это важно, когда точки идут потоком.|For a million points and k = 10 keep a heap of the best k with the farthest on top. A new point is closer than the top: replace it. You only store k points, which matters when they arrive as a stream.|점이 백만 개이고 k = 10이면 가장 먼 점이 위에 있는 크기 k의 힙을 둡니다. 새 점이 더 가까우면 바꿉니다. k개만 저장하므로 스트림에서 중요합니다.',
      ],
      cost: ['O(n log k)', 'O(k)'],
      js: `function kClosest(points, k) {
  // JavaScript has no built-in heap; say it and use a sort.
  return points.sort((a, b) => a[0] ** 2 + a[1] ** 2 - b[0] ** 2 - b[1] ** 2).slice(0, k);
}`,
      py: `def k_closest(points, k):
    return nsmallest(k, points, key=lambda point: point[0] ** 2 + point[1] ** 2)`,
    },
  ],
}

export const TREES: Group = {
  id: 'trees', learn: 'bfs', name: 'Деревья|Trees|트리',
  sign: 'Дано дерево? Спроси себя: что мне должны вернуть левое и правое поддерево, чтобы я ответил за себя? Нужны уровни: бери очередь.|You get a tree? Ask yourself: what must the left and right subtree tell me so that I can answer for this node? For levels use a queue.|트리가 주어졌나요? 왼쪽과 오른쪽 서브트리가 무엇을 알려 주면 이 노드의 답을 낼 수 있을지 생각하세요. 레벨이 필요하면 큐를 쓰세요.',
  problems: [
    {
      id: 'tree-diameter', leetcode: 543, title: 'Diameter of Binary Tree', level: 'Easy', name: 'diameterOfBinaryTree', args: 'root:tree', returns: 'int',
      text: 'Найди длину самого длинного пути между двумя узлами дерева, считая переходы. Путь может не проходить через корень.|Find the length of the longest path between two nodes, counted in steps. The path does not have to go through the root.|두 노드 사이의 가장 긴 경로 길이를 이동 횟수로 구하세요. 루트를 지나지 않아도 됩니다.',
      cases: [[[[1, 2, 3, 4, 5]], 3], [[[1, 2]], 1], [[[1]], 0], [[[]], 0], [[[1, 2, null, 3, 4, 5, null, null, 6]], 4]],
      hints: [
        'Путь с высшей точкой в узле состоит из спуска влево и спуска вправо.|A path whose top is a node consists of a way down on the left and one on the right.|한 노드가 꼭대기인 경로는 왼쪽으로 내려가는 길과 오른쪽으로 내려가는 길로 이루어집니다.',
        'Значит, для каждого узла нужна глубина левого и правого поддерева.|So for every node you need the depth of both subtrees.|그러니 각 노드마다 두 서브트리의 깊이가 필요합니다.',
        'Пиши рекурсию, которая возвращает глубину, а по дороге обновляет лучший ответ: слева + справа. Так хватает одного обхода.|Write a recursion that returns the depth and on the way updates the best answer: left + right. One walk is enough.|깊이를 반환하는 재귀를 쓰고, 도중에 왼쪽 + 오른쪽으로 최댓값을 갱신하세요. 한 번만 돌면 됩니다.',
      ],
      cost: ['O(n)', 'O(h)'],
      js: `function diameterOfBinaryTree(root) {
  let best = 0;
  const depth = node => {
    if (!node) return 0;
    const left = depth(node.left), right = depth(node.right);
    best = Math.max(best, left + right);
    return 1 + Math.max(left, right);
  };
  depth(root);
  return best;
}`,
      py: `def diameter_of_binary_tree(root):
    best = 0

    def depth(node):
        nonlocal best
        if not node:
            return 0
        left, right = depth(node.left), depth(node.right)
        best = max(best, left + right)
        return 1 + max(left, right)

    depth(root)
    return best`,
    },
    {
      id: 'level-order', leetcode: 102, title: 'Binary Tree Level Order Traversal', level: 'Medium', name: 'levelOrder', args: 'root:tree', returns: 'int[][]',
      text: 'Верни значения дерева по уровням: сначала корень, потом его дети, потом внуки, каждый уровень отдельным списком.|Return the values level by level: the root, then its children, then the grandchildren, each level as its own list.|트리의 값을 레벨별로 반환하세요. 루트, 자식, 손자 순으로 각 레벨을 하나의 목록으로 만듭니다.',
      cases: [[[[3, 9, 20, null, null, 15, 7]], [[3], [9, 20], [15, 7]]], [[[1]], [[1]]], [[[]], []], [[[1, 2, null, 3]], [[1], [2], [3]]]],
      hints: [
        'Нужны узлы в порядке удаления от корня. Какой обход это даёт?|You need nodes by their distance from the root. Which traversal gives that?|루트에서 가까운 순서의 노드가 필요합니다. 어떤 탐색일까요?',
        'Обход в ширину с очередью. Как понять, где кончился уровень?|Breadth-first search with a queue. How do you know where a level ends?|큐를 쓰는 너비 우선 탐색입니다. 레벨이 끝나는 곳은 어떻게 알까요?',
        'В начале каждого круга в очереди лежит ровно один уровень. Запомни её размер, достань столько узлов, запиши значения и добавь их детей.|At the start of every round the queue holds exactly one level. Remember its size, take that many nodes, write their values and add their children.|매 라운드가 시작될 때 큐에는 정확히 한 레벨이 있습니다. 크기를 기억하고 그만큼 꺼내 값을 적고 자식을 넣으세요.',
      ],
      cost: ['O(n)', 'O(n)'],
      js: `function levelOrder(root) {
  const levels = [];
  let level = root ? [root] : [];
  while (level.length) {
    levels.push(level.map(node => node.val));
    level = level.flatMap(node => [node.left, node.right]).filter(Boolean);
  }
  return levels;
}`,
      py: `def level_order(root):
    levels, queue = [], deque([root] if root else [])
    while queue:
        levels.append([node.val for node in queue])
        for _ in range(len(queue)):
            node = queue.popleft()
            queue.extend(child for child in (node.left, node.right) if child)
    return levels`,
    },
    {
      id: 'validate-bst', leetcode: 98, title: 'Validate Binary Search Tree', level: 'Medium', name: 'isValidBst', args: 'root:tree', returns: 'bool',
      text: 'В дереве поиска все значения слева от узла меньше него, а все справа больше. Проверь, что дерево такое.|In a search tree every value to the left of a node is smaller and every value to the right is greater. Check that this is such a tree.|이진 탐색 트리에서는 노드의 왼쪽 값이 모두 작고 오른쪽 값이 모두 큽니다. 그런 트리인지 확인하세요.',
      cases: [[[[2, 1, 3]], true], [[[5, 1, 4, null, null, 3, 6]], false], [[[5, 4, 6, null, null, 3, 7]], false], [[[1, 1]], false], [[[]], true], [[[0, null, -1]], false]],
      hints: [
        'Сравнить узел только с его детьми мало. Посмотри на дерево 5, 4, 6, а под шестёркой 3 и 7.|Comparing a node only with its children is not enough. Look at 5, 4, 6 with 3 and 7 under the six.|노드를 자식하고만 비교하면 부족합니다. 5, 4, 6에서 6 아래에 3과 7이 있는 트리를 보세요.',
        'Тройка лежит справа от пятёрки, значит, должна быть больше 5. Кто ей это скажет?|The 3 lies to the right of 5, so it has to be greater than 5. Who tells it?|3은 5의 오른쪽에 있으니 5보다 커야 합니다. 누가 알려 줄까요?',
        'Передавай вниз границы: значение должно быть строго между low и high. Идёшь влево: high становится значением узла. Идёшь вправо: low.|Pass the limits down: a value has to be strictly between low and high. Going left, high becomes the value of the node; going right, low does.|경계를 아래로 넘기세요. 값은 low와 high 사이여야 합니다. 왼쪽으로 가면 high가, 오른쪽으로 가면 low가 현재 값이 됩니다.',
      ],
      cost: ['O(n)', 'O(h)'],
      js: `function isValidBst(root, low = -Infinity, high = Infinity) {
  if (!root) return true;
  if (root.val <= low || root.val >= high) return false;
  return isValidBst(root.left, low, root.val) && isValidBst(root.right, root.val, high);
}`,
      py: `def is_valid_bst(root, low=-inf, high=inf):
    if not root:
        return True
    if not low < root.val < high:
        return False
    return is_valid_bst(root.left, low, root.val) and is_valid_bst(root.right, root.val, high)`,
    },
    {
      id: 'lowest-common-ancestor', title: 'Lowest Common Ancestor', level: 'Medium', name: 'commonAncestor', args: 'root:tree, p:int, q:int', returns: 'int',
      text: 'Все значения дерева разные, p и q в нём есть. Найди самый нижний узел, под которым лежат оба (узел считается и своим предком), и верни его значение.|All values differ and p and q are in the tree. Find the lowest node that has both of them below it (a node counts as its own ancestor) and return its value.|값은 모두 다르고 p와 q는 트리에 있습니다. 둘을 모두 아래에 둔 가장 낮은 노드의 값을 반환하세요. 노드는 자신의 조상이기도 합니다.',
      cases: [[[[3, 5, 1, 6, 2, 0, 8, null, null, 7, 4], 5, 1], 3], [[[3, 5, 1, 6, 2, 0, 8, null, null, 7, 4], 5, 4], 5], [[[3, 5, 1, 6, 2, 0, 8, null, null, 7, 4], 7, 6], 5], [[[1, 2], 2, 1], 1]],
      hints: [
        'Стоишь в узле. p нашли слева, q справа. Что это значит?|You are at a node. p was found on the left, q on the right. What does that mean?|한 노드에 있습니다. p는 왼쪽, q는 오른쪽에서 발견되었습니다. 무슨 뜻일까요?',
        'Пусть рекурсия возвращает «кого из двоих я нашла» или ничего.|Let the recursion return “which of the two I found” or nothing.|재귀가 "둘 중 누구를 찾았는지" 또는 없음을 반환하게 하세요.',
        'Узел пуст или равен p или q: верни его. Иначе спроси обе стороны. Обе что-то нашли: ответ этот узел. Нашла одна: передай её находку выше.|The node is empty or equals p or q: return it. Otherwise ask both sides. Both found something: this node is the answer. Only one did: pass its find up.|노드가 비었거나 p 또는 q이면 그대로 반환합니다. 아니면 양쪽에 물어보세요. 둘 다 찾았으면 이 노드가 답, 한쪽만이면 그 결과를 위로 넘깁니다.',
      ],
      cost: ['O(n)', 'O(h)'],
      js: `function commonAncestor(root, p, q) {
  const find = node => {
    if (!node || node.val === p || node.val === q) return node;
    const left = find(node.left), right = find(node.right);
    return left && right ? node : left ?? right;
  };
  return find(root).val;
}`,
      py: `def common_ancestor(root, p, q):
    def find(node):
        if not node or node.val in (p, q):
            return node
        left, right = find(node.left), find(node.right)
        return node if left and right else left or right

    return find(root).val`,
    },
  ],
}

export const GRAPHS: Group = {
  id: 'graphs', learn: 'bfs', name: 'Графы|Graphs|그래프',
  sign: 'Есть клетки с соседями, зависимости или «кто с кем связан»? Это граф. Кратчайший путь по шагам: обход в ширину. Разный вес дорог: Дейкстра. Порядок зависимостей: топологическая сортировка.|Cells with neighbours, dependencies or “who is connected to whom”? It is a graph. Fewest steps: breadth-first search. Roads of different length: Dijkstra. Order of dependencies: topological sort.|이웃이 있는 칸, 의존성, "누가 누구와 연결"인가요? 그래프입니다. 최소 걸음은 BFS, 길이가 다른 길은 다익스트라, 의존 순서는 위상 정렬입니다.',
  problems: [
    {
      id: 'number-of-islands', leetcode: 200, title: 'Number of Islands', level: 'Medium', name: 'numIslands', args: 'grid:int[][]', returns: 'int',
      text: 'Карта из клеток: 1 это суша, 0 вода. Остров это клетки суши, соединённые сторонами, не углами. Сколько на карте островов?|A map of cells: 1 is land, 0 is water. An island is land connected by sides, not corners. How many islands are there?|칸으로 된 지도에서 1은 땅, 0은 물입니다. 섬은 모서리가 아니라 변으로 이어진 땅입니다. 섬은 몇 개일까요?',
      cases: [[[[[1, 1, 0, 0], [1, 1, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1]]], 3], [[[[1, 1, 1], [0, 1, 0], [1, 1, 1]]], 1], [[[[0]]], 0], [[[[1, 0, 1], [0, 1, 0], [1, 0, 1]]], 5]],
      speed: () => [[range(200, () => range(200, () => 1))], 1],
      hints: [
        'Нашёл клетку суши. Как понять, это новый остров или уже посчитанный?|You found a land cell. How do you know whether the island is new or already counted?|땅을 찾았습니다. 새 섬인지 이미 센 섬인지 어떻게 알까요?',
        'Как только нашёл новую сушу, обойди весь остров и отметь его клетки.|As soon as you find new land, walk the whole island and mark its cells.|새 땅을 찾으면 섬 전체를 돌며 칸을 표시하세요.',
        'Пройди все клетки. Встретил 1: прибавь остров и обходом (стек или очередь) преврати все его клетки в 0. Рекурсия на большом острове может переполнить стек, скажи об этом.|Go through all cells. On a 1 add an island and turn all its cells into 0 with a stack or a queue. Recursion may overflow on a large island, mention it.|모든 칸을 지나며 1을 만나면 섬을 하나 더하고, 스택이나 큐로 그 섬을 모두 0으로 바꿉니다. 큰 섬에서는 재귀가 넘칠 수 있다고 말하세요.',
      ],
      cost: ['O(rows · columns)', 'O(rows · columns)'],
      js: `function numIslands(grid) {
  let islands = 0;
  for (let r = 0; r < grid.length; r++) {
    for (let c = 0; c < grid[0].length; c++) {
      if (!grid[r][c]) continue;
      islands++;
      const waiting = [[r, c]];
      grid[r][c] = 0;
      while (waiting.length) {
        const [y, x] = waiting.pop();
        for (const [a, b] of [[y + 1, x], [y - 1, x], [y, x + 1], [y, x - 1]]) {
          if (grid[a]?.[b]) { grid[a][b] = 0; waiting.push([a, b]); }
        }
      }
    }
  }
  return islands;
}`,
      py: `def num_islands(grid):
    rows, columns, islands = len(grid), len(grid[0]), 0
    for r in range(rows):
        for c in range(columns):
            if not grid[r][c]:
                continue
            islands += 1
            grid[r][c] = 0
            waiting = [(r, c)]
            while waiting:
                y, x = waiting.pop()
                for a, b in ((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)):
                    if 0 <= a < rows and 0 <= b < columns and grid[a][b]:
                        grid[a][b] = 0
                        waiting.append((a, b))
    return islands`,
    },
    {
      id: 'rotting-oranges', leetcode: 994, title: 'Rotting Oranges', level: 'Medium', name: 'orangesRotting', args: 'grid:int[][]', returns: 'int',
      text: 'В клетках: 0 пусто, 1 свежий апельсин, 2 гнилой. Каждую минуту от гнилого портятся свежие соседи по стороне. Через сколько минут свежих не останется? Если какой-то не испортится никогда, верни −1.|Cells: 0 is empty, 1 a fresh orange, 2 a rotten one. Every minute fresh neighbours (by side) of a rotten one rot. After how many minutes is nothing fresh left? If some orange never rots, return −1.|칸에서 0은 빈칸, 1은 신선한 오렌지, 2는 썩은 오렌지입니다. 매분 썩은 것의 상하좌우 신선한 오렌지가 썩습니다. 신선한 것이 없어지기까지 몇 분일까요? 끝까지 남는 것이 있으면 −1입니다.',
      cases: [[[[[2, 1, 1], [1, 1, 0], [0, 1, 1]]], 4], [[[[2, 1, 1], [0, 1, 1], [1, 0, 1]]], -1], [[[[0, 2]]], 0], [[[[1]]], -1], [[[[2, 1, 1, 1, 2]]], 2], [[[[0]]], 0]],
      hints: [
        'Гниль идёт сразу от всех гнилых. Как начать обход из нескольких мест?|The rot spreads from all rotten oranges at once. How do you start a search from several places?|썩음은 모든 썩은 오렌지에서 동시에 퍼집니다. 여러 곳에서 탐색을 시작하려면?',
        'Положи в очередь все гнилые клетки до начала. Один круг обхода это одна минута.|Put all rotten cells into the queue before you start. One round is one minute.|시작 전에 썩은 칸을 모두 큐에 넣으세요. 한 라운드가 1분입니다.',
        'Посчитай свежие. Обходи в ширину по кругам и уменьшай счётчик. Остановись, когда свежих нет, и верни число кругов. Очередь пуста, а свежие есть: верни −1.|Count the fresh ones. Search in rounds and lower the counter. Stop when none is fresh and return the rounds. The queue is empty but some are fresh: return −1.|신선한 것을 세고 라운드마다 줄입니다. 0이 되면 라운드 수를 반환하고, 큐가 비었는데 남아 있으면 −1입니다.',
      ],
      cost: ['O(rows · columns)', 'O(rows · columns)'],
      js: `function orangesRotting(grid) {
  let rotten = [], fresh = 0, minutes = 0;
  grid.forEach((row, r) => row.forEach((cell, c) => { if (cell === 2) rotten.push([r, c]); if (cell === 1) fresh++; }));
  while (fresh && rotten.length) {
    minutes++;
    const next = [];
    for (const [r, c] of rotten) {
      for (const [a, b] of [[r + 1, c], [r - 1, c], [r, c + 1], [r, c - 1]]) {
        if (grid[a]?.[b] === 1) { grid[a][b] = 2; fresh--; next.push([a, b]); }
      }
    }
    rotten = next;
  }
  return fresh ? -1 : minutes;
}`,
      py: `def oranges_rotting(grid):
    cells = {(r, c): cell for r, row in enumerate(grid) for c, cell in enumerate(row)}
    rotten = [place for place, cell in cells.items() if cell == 2]
    fresh = sum(cell == 1 for cell in cells.values())
    minutes = 0
    while fresh and rotten:
        minutes += 1
        following = []
        for r, c in rotten:
            for place in ((r + 1, c), (r - 1, c), (r, c + 1), (r, c - 1)):
                if cells.get(place) == 1:
                    cells[place] = 2
                    fresh -= 1
                    following.append(place)
        rotten = following
    return -1 if fresh else minutes`,
    },
    {
      id: 'course-schedule', leetcode: 207, title: 'Course Schedule', level: 'Medium', name: 'canFinish', args: 'courses:int, needs:int[][]', returns: 'bool',
      text: 'Есть курсы с номерами от 0. Пара [a, b] значит: перед курсом a нужно пройти b. Можно ли пройти все курсы?|Courses are numbered from 0. A pair [a, b] means: take b before a. Can you finish all the courses?|강의 번호는 0부터입니다. [a, b]는 a 전에 b를 들어야 한다는 뜻입니다. 모든 강의를 마칠 수 있나요?',
      cases: [[[2, [[1, 0]]], true], [[2, [[1, 0], [0, 1]]], false], [[4, [[1, 0], [2, 0], [3, 1], [3, 2]]], true], [[3, []], true], [[4, [[0, 1], [1, 2], [2, 0], [3, 0]]], false]],
      speed: () => [[50_000, range(49_999, index => [(index as number) + 1, index])], true],
      hints: [
        'Когда пройти всё невозможно? Нарисуй курсы стрелками.|When is it impossible? Draw the courses with arrows.|언제 불가능할까요? 강의를 화살표로 그려 보세요.',
        'Мешает только круг: A нужен для B, а B для A. Начни с курсов, для которых ничего не нужно.|Only a circle is a problem: A needs B and B needs A. Start with the courses that need nothing.|A는 B가, B는 A가 필요한 순환만 문제입니다. 선수 과목이 없는 강의부터 시작하세요.',
        'Для каждого курса посчитай, сколько ему ещё нужно. Нулевые клади в очередь. Прошёл курс: уменьши счётчик зависящих, новые нули тоже в очередь. Прошёл все: да. Кто-то остался: там круг.|Count for every course how many it still needs. Queue the zeros. After taking a course lower the counters of those that depend on it and queue the new zeros. All taken: yes. Some left: a circle.|각 강의에 남은 선수 과목 수를 세고 0인 것을 큐에 넣습니다. 강의를 들으면 의존하는 강의의 수를 줄이고 새로 0이 된 것도 넣습니다. 모두 들었으면 true, 남으면 순환입니다.',
      ],
      cost: ['O(courses + needs)', 'O(courses + needs)'],
      js: `function canFinish(courses, needs) {
  const left = new Array(courses).fill(0);
  const opens = Array.from({ length: courses }, () => []);
  for (const [course, before] of needs) { left[course]++; opens[before].push(course); }
  const ready = left.flatMap((count, course) => (count ? [] : [course]));
  for (const course of ready) for (const next of opens[course]) if (--left[next] === 0) ready.push(next);
  return ready.length === courses;
}`,
      py: `def can_finish(courses, needs):
    left = [0] * courses
    opens = [[] for _ in range(courses)]
    for course, before in needs:
        left[course] += 1
        opens[before].append(course)
    ready = [course for course in range(courses) if left[course] == 0]
    for course in ready:
        for following in opens[course]:
            left[following] -= 1
            if left[following] == 0:
                ready.append(following)
    return len(ready) == courses`,
    },
    {
      id: 'network-delay', leetcode: 743, title: 'Network Delay Time', level: 'Medium', name: 'networkDelayTime', args: 'times:int[][], n:int, start:int', returns: 'int',
      text: 'Серверы с номерами от 1 до n. Запись [a, b, t]: сигнал от a до b идёт t миллисекунд, только в эту сторону. Сигнал вышел из start. Когда его получат все? Если до кого-то он не дойдёт, верни −1.|Servers are numbered 1 to n. A record [a, b, t]: a signal takes t milliseconds from a to b, one way only. It leaves from start. When has everyone received it? If someone never does, return −1.|서버 번호는 1부터 n입니다. [a, b, t]는 a에서 b로 t밀리초 걸리는 단방향 신호입니다. start에서 출발한 신호를 모두가 받는 시각은? 못 받는 서버가 있으면 −1입니다.',
      cases: [[[[[2, 1, 1], [2, 3, 1], [3, 4, 1]], 4, 2], 2], [[[[1, 2, 1]], 2, 1], 1], [[[[1, 2, 1]], 2, 2], -1], [[[[1, 2, 5], [1, 3, 1], [3, 2, 1]], 3, 1], 2], [[[], 1, 1], 0]],
      hints: [
        'Прямой путь не всегда самый быстрый: 1→2 за 5 мс, а 1→3→2 за 2.|The direct way is not always the fastest: 1→2 takes 5 ms, 1→3→2 takes 2.|직통이 항상 빠르지는 않습니다. 1→2는 5ms, 1→3→2는 2ms입니다.',
        'Всегда бери сервер, до которого сигнал дойдёт раньше всех остальных. Его время уже не улучшить.|Always take the server that the signal reaches first among the rest. Its time cannot get better.|남은 서버 중 신호가 가장 먼저 닿는 곳을 고르세요. 그 시간은 더 줄지 않습니다.',
        'Это алгоритм Дейкстры. В куче лежат пары (время, сервер). Достань наименьшую; если сервер уже посещён, пропусти, иначе запомни время и добавь соседей. Ответ: время последнего сервера.|This is Dijkstra’s algorithm. The heap holds pairs (time, server). Take the smallest; skip a visited server, otherwise store its time and add its neighbours. The answer is the time of the last server.|다익스트라 알고리즘입니다. 힙에 (시간, 서버)를 두고 가장 작은 것을 꺼냅니다. 방문했으면 건너뛰고, 아니면 시간을 기록하고 이웃을 넣습니다. 마지막 서버의 시간이 답입니다.',
      ],
      cost: ['O(E log V)', 'O(V + E)'],
      js: `function networkDelayTime(times, n, start) {
  const ways = Array.from({ length: n + 1 }, () => []);
  for (const [from, to, time] of times) ways[from].push([to, time]);
  const reached = new Array(n + 1).fill(Infinity);
  const done = new Set();
  reached[start] = 0;
  // Without a built-in heap the nearest server is found by a simple search: O(V²).
  while (done.size < n) {
    let nearest = 0;
    for (let server = 1; server <= n; server++) if (!done.has(server) && reached[server] < reached[nearest]) nearest = server;
    if (!nearest) return -1;
    done.add(nearest);
    for (const [to, time] of ways[nearest]) reached[to] = Math.min(reached[to], reached[nearest] + time);
  }
  return Math.max(...reached.slice(1));
}`,
      py: `def network_delay_time(times, n, start):
    ways = defaultdict(list)
    for source, target, time in times:
        ways[source].append((target, time))
    reached, waiting = {}, [(0, start)]
    while waiting:
        time, server = heappop(waiting)
        if server in reached:
            continue
        reached[server] = time
        for target, more in ways[server]:
            if target not in reached:
                heappush(waiting, (time + more, target))
    return max(reached.values()) if len(reached) == n else -1`,
    },
    {
      id: 'word-ladder', leetcode: 127, title: 'Word Ladder', level: 'Hard', name: 'ladderLength', args: 'begin:str, end:str, words:str[]', returns: 'int',
      text: 'Преврати слово begin в end. За шаг меняется одна буква, и каждое новое слово должно быть в списке words. Сколько слов в самой короткой цепочке, считая первое и последнее? Если нельзя, верни 0.|Turn the word begin into end. One step changes one letter, and every new word has to be in words. How many words are in the shortest chain, counting the first and the last? If it is impossible, return 0.|begin을 end로 바꾸세요. 한 번에 한 글자만 바뀌고 새 단어는 words에 있어야 합니다. 처음과 끝을 포함한 가장 짧은 사슬의 단어 수는? 불가능하면 0입니다.',
      cases: [[['hit', 'cog', ['hot', 'dot', 'dog', 'lot', 'log', 'cog']], 5], [['hit', 'cog', ['hot', 'dot', 'dog', 'lot', 'log']], 0], [['a', 'c', ['a', 'b', 'c']], 2], [['ab', 'cd', ['ad', 'cb', 'cd']], 3]],
      hints: [
        'Слова это узлы, а «отличаются одной буквой» это дорога. Нужен кратчайший путь.|Words are nodes and “differ in one letter” is a road. You need the shortest path.|단어는 노드, "한 글자 차이"는 길입니다. 최단 경로가 필요합니다.',
        'Обход в ширину. Но как найти соседей, не сравнивая слово со всеми?|Breadth-first search. But how do you find neighbours without comparing with every word?|너비 우선 탐색입니다. 모든 단어와 비교하지 않고 이웃을 찾으려면?',
        'Замени каждую букву на все 26 и проверь, есть ли такое слово в множестве. Найденное сразу удаляй из множества, чтобы не вернуться. Каждый круг обхода удлиняет цепочку на одно слово.|Replace every letter with all 26 and check whether the word is in the set. Remove a found word at once so that you do not come back. Every round makes the chain one word longer.|각 글자를 26개로 바꿔 보며 집합에 있는지 확인합니다. 찾은 단어는 바로 지워 되돌아가지 않게 합니다. 라운드마다 사슬이 한 단어 길어집니다.',
      ],
      cost: ['O(n · k²)', 'O(n · k)'],
      js: `function ladderLength(begin, end, words) {
  const left = new Set(words);
  let level = [begin];
  for (let length = 1; level.length; length++) {
    const next = [];
    for (const word of level) {
      if (word === end) return length;
      for (let i = 0; i < word.length; i++) {
        for (const letter of 'abcdefghijklmnopqrstuvwxyz') {
          const changed = word.slice(0, i) + letter + word.slice(i + 1);
          if (left.delete(changed)) next.push(changed);
        }
      }
    }
    level = next;
  }
  return 0;
}`,
      py: `def ladder_length(begin, end, words):
    left, level, length = set(words), [begin], 1
    while level:
        following = []
        for word in level:
            if word == end:
                return length
            for i in range(len(word)):
                for letter in string.ascii_lowercase:
                    changed = word[:i] + letter + word[i + 1:]
                    if changed in left:
                        left.remove(changed)
                        following.append(changed)
        level, length = following, length + 1
    return 0`,
    },
  ],
}

export const DESIGN: Group = {
  id: 'design', learn: 'lru', name: 'Своя структура данных|Design a data structure|자료구조 설계',
  sign: 'Просят класс с быстрыми методами? Выпиши, что должен уметь каждый метод и за сколько, и соедини две простые структуры: одна находит, другая помнит порядок.|They want a class with fast methods? List what each method must do and how fast, then join two simple structures: one finds, the other keeps the order.|빠른 메서드를 가진 클래스를 요구하나요? 각 메서드의 역할과 속도를 적고 간단한 두 구조를 합치세요. 하나는 찾고, 하나는 순서를 기억합니다.',
  problems: [
    {
      id: 'lru-cache', leetcode: 146, title: 'LRU Cache', level: 'Medium', name: 'LRUCache', methods: ['constructor(capacity:int)', 'get(key:int):int', 'put(key:int, value:int):void'],
      text: 'Кэш на capacity записей. get возвращает значение или −1. put записывает значение; если места нет, сначала удаляет запись, к которой дольше всего не обращались. И get, и put считаются обращением. Оба должны работать за O(1).|A cache for capacity records. get returns the value or −1. put stores a value; if it is full, it first removes the record that was not used for the longest time. Both get and put count as use. Both have to be O(1).|capacity개를 담는 캐시입니다. get은 값이나 −1을 반환합니다. put은 값을 저장하고, 가득 차면 가장 오래 쓰지 않은 기록을 먼저 지웁니다. get과 put 모두 사용으로 칩니다. 둘 다 O(1)이어야 합니다.',
      cases: [
        [[['LRUCache', 2], ['put', 1, 1], ['put', 2, 2], ['get', 1], ['put', 3, 3], ['get', 2], ['put', 4, 4], ['get', 1], ['get', 3], ['get', 4]], [null, null, null, 1, null, -1, null, -1, 3, 4]],
        [[['LRUCache', 1], ['get', 5], ['put', 5, 6], ['get', 5], ['put', 5, 7], ['get', 5], ['put', 6, 1], ['get', 5]], [null, -1, null, 6, null, 7, null, -1]],
        [[['LRUCache', 2], ['put', 1, 1], ['put', 2, 2], ['put', 1, 10], ['put', 3, 3], ['get', 1], ['get', 2]], [null, null, null, null, null, 10, -1]],
      ],
      speed: () => [[['LRUCache', 20_000], ...range(20_000, index => ['put', index, index]), ...range(20_000, index => ['get', index])], [null, ...range(20_000, () => null), ...range(20_000)]],
      hints: [
        'Найти значение за O(1) умеет хеш-таблица. Чего ей не хватает?|A hash map finds a value in O(1). What does it lack?|해시는 O(1)에 값을 찾습니다. 무엇이 부족할까요?',
        'Нужен ещё порядок обращений: самое старое с одного края, самое новое с другого, и быстро переставлять из середины.|You also need the order of use: the oldest at one end, the newest at the other, and a fast move from the middle.|사용 순서도 필요합니다. 한쪽 끝에 가장 오래된 것, 다른 쪽에 최신, 그리고 가운데에서 빠르게 옮길 수 있어야 합니다.',
        'Хеш-таблица плюс двусвязный список. В Python это OrderedDict, в JavaScript Map помнит порядок вставки: удали и вставь заново, запись станет самой новой. На интервью скажи, что внутри двусвязный список, и будь готов написать его руками.|A hash map plus a doubly linked list. In Python that is OrderedDict; in JavaScript a Map remembers the order of insertion: delete and insert again and the record is the newest. Say that a doubly linked list is inside and be ready to write it by hand.|해시와 이중 연결 리스트입니다. Python은 OrderedDict, JavaScript의 Map은 삽입 순서를 기억하므로 지웠다가 다시 넣으면 최신이 됩니다. 안에 이중 연결 리스트가 있다고 말하고 직접 쓸 준비도 하세요.',
      ],
      cost: ['O(1)', 'O(capacity)'],
      js: `class LRUCache {
  constructor(capacity) {
    this.capacity = capacity;
    this.records = new Map(); // from the oldest to the newest
  }
  get(key) {
    if (!this.records.has(key)) return -1;
    const value = this.records.get(key);
    this.records.delete(key);
    this.records.set(key, value);
    return value;
  }
  put(key, value) {
    this.records.delete(key);
    this.records.set(key, value);
    if (this.records.size > this.capacity) this.records.delete(this.records.keys().next().value);
  }
}`,
      py: `class LRUCache:
    def __init__(self, capacity):
        self.capacity = capacity
        self.records = OrderedDict()  # from the oldest to the newest

    def get(self, key):
        if key not in self.records:
            return -1
        self.records.move_to_end(key)
        return self.records[key]

    def put(self, key, value):
        self.records[key] = value
        self.records.move_to_end(key)
        if len(self.records) > self.capacity:
            self.records.popitem(last=False)`,
    },
    {
      id: 'rate-limiter', title: 'Sliding Window Rate Limiter', level: 'Medium', name: 'RateLimiter', methods: ['constructor(limit:int, window:int)', 'allow(user:str, time:int):bool'],
      text: 'Каждому пользователю разрешено не больше limit запросов за любые window секунд. allow вызывают с растущим временем. Верни true, если запрос можно пропустить. Отклонённые запросы не считаются. Запрос в момент t выходит из окна в момент t + window.|Every user may send at most limit requests within any window seconds. allow is called with growing time. Return true if the request may pass. Rejected requests do not count. A request at t leaves the window at t + window.|사용자마다 어떤 window초 동안에도 limit개까지만 요청할 수 있습니다. allow의 시간은 커지기만 합니다. 통과할 수 있으면 true를 반환하세요. 거절된 요청은 세지 않습니다. t의 요청은 t + window에 창에서 빠집니다.',
      cases: [
        [[['RateLimiter', 2, 10], ['allow', 'ann', 1], ['allow', 'ann', 2], ['allow', 'ann', 3], ['allow', 'bob', 3], ['allow', 'ann', 10], ['allow', 'ann', 11], ['allow', 'ann', 12]], [null, true, true, false, true, false, true, true]],
        [[['RateLimiter', 1, 5], ['allow', 'x', 0], ['allow', 'x', 4], ['allow', 'x', 5], ['allow', 'x', 5]], [null, true, false, true, false]],
      ],
      speed: () => [[['RateLimiter', 30_000, 1_000_000], ...range(60_000, index => ['allow', 'u', index])], [null, ...range(30_000, () => true), ...range(30_000, () => false)]],
      hints: [
        'Что нужно помнить о пользователе, чтобы ответить на следующий запрос?|What do you have to remember about a user to answer the next request?|다음 요청에 답하려면 사용자에 대해 무엇을 기억해야 할까요?',
        'Времена пропущенных запросов. Старые уходят с одного края, новые приходят с другого.|The times of allowed requests. Old ones leave at one end, new ones arrive at the other.|통과한 요청의 시각입니다. 오래된 것은 한쪽으로 나가고 새것은 다른 쪽으로 들어옵니다.',
        'Для каждого пользователя очередь времён. Убери с начала всё, что не позже time − window. Осталось меньше limit: добавь time и верни true. На интервью назови и цену: память растёт с limit, поэтому на практике часто берут ведро токенов.|A queue of times per user. Remove everything not later than time − window from the front. Fewer than limit left: add time and return true. Name the price too: memory grows with limit, so in practice a token bucket is common.|사용자마다 시각 큐를 둡니다. time − window 이하인 것을 앞에서 빼고, limit보다 적게 남으면 time을 넣고 true를 반환합니다. 메모리가 limit만큼 늘어나므로 실무에서는 토큰 버킷을 자주 쓴다는 점도 말하세요.',
      ],
      cost: ['O(1)', 'O(users · limit)'],
      js: `class RateLimiter {
  constructor(limit, window) {
    this.limit = limit;
    this.window = window;
    this.passed = new Map(); // user -> { times, first }: times before "first" are out of the window
  }
  allow(user, time) {
    if (!this.passed.has(user)) this.passed.set(user, { times: [], first: 0 });
    const own = this.passed.get(user);
    while (own.first < own.times.length && own.times[own.first] <= time - this.window) own.first++;
    if (own.times.length - own.first >= this.limit) return false;
    own.times.push(time);
    return true;
  }
}`,
      py: `class RateLimiter:
    def __init__(self, limit, window):
        self.limit, self.window = limit, window
        self.passed = defaultdict(deque)

    def allow(self, user, time):
        times = self.passed[user]
        while times and times[0] <= time - self.window:
            times.popleft()
        if len(times) >= self.limit:
            return False
        times.append(time)
        return True`,
    },
    {
      id: 'min-stack', leetcode: 155, title: 'Min Stack', level: 'Medium', name: 'MinStack', methods: ['constructor()', 'push(value:int):void', 'pop():void', 'top():int', 'getMin():int'],
      text: 'Сделай стек, который за O(1) умеет ещё и вернуть наименьшее значение. pop, top и getMin вызывают только на непустом стеке.|Build a stack that can also return its smallest value in O(1). pop, top and getMin are only called on a stack that is not empty.|O(1)에 최솟값도 반환하는 스택을 만드세요. pop, top, getMin은 비어 있지 않을 때만 호출됩니다.',
      cases: [
        [[['MinStack'], ['push', -2], ['push', 0], ['push', -3], ['getMin'], ['pop'], ['top'], ['getMin']], [null, null, null, null, -3, null, 0, -2]],
        [[['MinStack'], ['push', 1], ['push', 1], ['pop'], ['getMin'], ['push', 0], ['getMin']], [null, null, null, null, 1, null, 0]],
      ],
      hints: [
        'После pop минимум мог измениться. Как вспомнить прежний, не перебирая?|After a pop the minimum may change. How do you recall the old one without a search?|pop 뒤에 최솟값이 바뀔 수 있습니다. 찾아보지 않고 이전 값을 알려면?',
        'Пусть каждая запись помнит, каким был минимум, когда её положили.|Let every record remember what the minimum was when it was pushed.|각 기록이 들어올 때의 최솟값을 함께 기억하게 하세요.',
        'Клади в стек пару (значение, минимум вместе с ним). getMin смотрит на верхнюю пару. Повторы не страшны, потому что минимум хранится у каждой записи.|Push a pair (value, the minimum including it). getMin looks at the top pair. Repeats are harmless because every record keeps its own minimum.|(값, 그 값을 포함한 최솟값) 쌍을 넣습니다. getMin은 맨 위 쌍을 봅니다. 기록마다 최솟값이 있으니 중복도 문제없습니다.',
      ],
      cost: ['O(1)', 'O(n)'],
      js: `class MinStack {
  constructor() { this.records = []; }
  push(value) { this.records.push([value, Math.min(value, this.records.at(-1)?.[1] ?? Infinity)]); }
  pop() { this.records.pop(); }
  top() { return this.records.at(-1)[0]; }
  getMin() { return this.records.at(-1)[1]; }
}`,
      py: `class MinStack:
    def __init__(self):
        self.records = []

    def push(self, value):
        smallest = min(value, self.records[-1][1]) if self.records else value
        self.records.append((value, smallest))

    def pop(self):
        self.records.pop()

    def top(self):
        return self.records[-1][0]

    def get_min(self):
        return self.records[-1][1]`,
    },
    {
      id: 'trie', leetcode: 208, title: 'Implement Trie (Prefix Tree)', level: 'Medium', name: 'Trie', methods: ['constructor()', 'insert(word:str):void', 'search(word:str):bool', 'startsWith(prefix:str):bool'],
      text: 'Сделай словарь для подсказок при вводе. insert добавляет слово, search говорит, есть ли ровно такое слово, startsWith говорит, начинается ли с prefix хотя бы одно слово.|Build a dictionary for typing suggestions. insert adds a word, search tells whether exactly this word exists, startsWith tells whether any word begins with prefix.|입력 자동 완성용 사전을 만드세요. insert는 단어를 추가하고, search는 정확히 그 단어가 있는지, startsWith는 prefix로 시작하는 단어가 있는지 알려 줍니다.',
      cases: [
        [[['Trie'], ['insert', 'apple'], ['search', 'apple'], ['search', 'app'], ['startsWith', 'app'], ['insert', 'app'], ['search', 'app'], ['startsWith', 'b']], [null, null, true, false, true, null, true, false]],
        [[['Trie'], ['search', 'a'], ['startsWith', 'a'], ['insert', 'ab'], ['search', 'a'], ['startsWith', 'ab'], ['startsWith', 'abc']], [null, false, false, null, false, true, false]],
      ],
      hints: [
        'Слова app и apple начинаются одинаково. Можно ли хранить общее начало один раз?|app and apple begin the same way. Can you store the shared beginning once?|app과 apple은 앞부분이 같습니다. 공통 앞부분을 한 번만 저장할 수 있을까요?',
        'Дерево, в котором каждый шаг вниз это буква. Как отличить слово app от начала слова apple?|A tree where every step down is a letter. How do you tell the word app from the beginning of apple?|한 단계 내려갈 때마다 한 글자인 트리입니다. 단어 app과 apple의 앞부분은 어떻게 구분할까요?',
        'Узел это словарь «буква → узел» и отметка «здесь кончается слово». insert идёт по буквам и создаёт недостающие узлы. search и startsWith идут так же, но search ещё проверяет отметку.|A node is a map “letter → node” plus a mark “a word ends here.” insert walks the letters and creates missing nodes. search and startsWith walk the same way, but search also checks the mark.|노드는 "글자 → 노드" 맵과 "여기서 단어가 끝남" 표시입니다. insert는 글자를 따라가며 없는 노드를 만들고, search와 startsWith도 같은 길을 가지만 search는 표시까지 확인합니다.',
      ],
      cost: ['O(k)', 'O(n · k)'],
      js: `class Trie {
  constructor() { this.root = new Map(); }
  insert(word) {
    let node = this.root;
    for (const letter of word) {
      if (!node.has(letter)) node.set(letter, new Map());
      node = node.get(letter);
    }
    node.isWord = true;
  }
  walk(text) {
    let node = this.root;
    for (const letter of text) node = node?.get(letter);
    return node;
  }
  search(word) { return this.walk(word)?.isWord === true; }
  startsWith(prefix) { return this.walk(prefix) !== undefined; }
}`,
      py: `class Trie:
    def __init__(self):
        self.root = {}

    def insert(self, word):
        node = self.root
        for letter in word:
            node = node.setdefault(letter, {})
        node["end"] = True

    def walk(self, text):
        node = self.root
        for letter in text:
            node = node.get(letter)
            if node is None:
                return None
        return node

    def search(self, word):
        node = self.walk(word)
        return node is not None and "end" in node

    def starts_with(self, prefix):
        return self.walk(prefix) is not None`,
    },
    {
      id: 'randomized-set', leetcode: 380, title: 'Insert Delete GetRandom O(1)', level: 'Medium', name: 'RandomizedSet', methods: ['constructor()', 'insert(value:int):bool', 'remove(value:int):bool', 'getRandom():int'],
      text: 'Множество чисел, где всё работает за O(1). insert возвращает false, если число уже есть. remove возвращает false, если его нет. getRandom возвращает случайное число, каждое с равным шансом; его вызывают только на непустом множестве.|A set of numbers where everything takes O(1). insert returns false if the number is there already. remove returns false if it is missing. getRandom returns a random number, each with an equal chance; it is only called on a set that is not empty.|모든 연산이 O(1)인 수의 집합입니다. insert는 이미 있으면 false, remove는 없으면 false를 반환합니다. getRandom은 같은 확률로 임의의 수를 반환하며 비어 있지 않을 때만 호출됩니다.',
      cases: [
        [[['RandomizedSet'], ['insert', 1], ['remove', 2], ['insert', 2], ['getRandom'], ['remove', 1], ['insert', 2], ['getRandom']], [null, true, false, true, { oneOf: [1, 2] }, true, false, 2]],
        [[['RandomizedSet'], ['insert', 5], ['insert', 5], ['remove', 5], ['remove', 5], ['insert', 7], ['getRandom']], [null, true, false, true, false, true, 7]],
      ],
      speed: () => [[['RandomizedSet'], ...range(40_000, index => ['insert', index]), ...range(39_999, index => ['remove', index]), ['getRandom']], [null, ...range(79_999, () => true), 39_999]],
      hints: [
        'Случайный элемент за O(1) даёт массив, поиск за O(1) даёт хеш-таблица. Нужны обе.|An array gives a random element in O(1), a hash map gives a lookup in O(1). You need both.|배열은 임의 원소를, 해시는 검색을 O(1)에 합니다. 둘 다 필요합니다.',
        'Удалить из середины массива долго, все сдвигаются. А удалить последний?|Deleting from the middle of an array is slow because everything shifts. And deleting the last one?|배열 가운데를 지우면 모두 밀려서 느립니다. 마지막 원소를 지우는 것은 어떨까요?',
        'Таблица хранит «число → место в массиве». При удалении поставь на это место последнее число, поправь его место в таблице и отрежь конец.|The map holds “number → place in the array.” To delete, put the last number in that place, correct its place in the map and cut off the end.|해시에 "수 → 배열 위치"를 저장합니다. 지울 때는 마지막 수를 그 자리에 옮기고 위치를 고친 뒤 끝을 자릅니다.',
      ],
      cost: ['O(1)', 'O(n)'],
      js: `class RandomizedSet {
  constructor() { this.values = []; this.place = new Map(); }
  insert(value) {
    if (this.place.has(value)) return false;
    this.place.set(value, this.values.length);
    this.values.push(value);
    return true;
  }
  remove(value) {
    if (!this.place.has(value)) return false;
    const place = this.place.get(value), last = this.values.pop();
    if (last !== value) { this.values[place] = last; this.place.set(last, place); }
    this.place.delete(value);
    return true;
  }
  getRandom() { return this.values[Math.floor(Math.random() * this.values.length)]; }
}`,
      py: `class RandomizedSet:
    def __init__(self):
        self.values, self.place = [], {}

    def insert(self, value):
        if value in self.place:
            return False
        self.place[value] = len(self.values)
        self.values.append(value)
        return True

    def remove(self, value):
        if value not in self.place:
            return False
        place, last = self.place[value], self.values[-1]
        self.values[place], self.place[last] = last, place
        self.values.pop()
        del self.place[value]
        return True

    def get_random(self):
        return random.choice(self.values)`,
    },
  ],
}
