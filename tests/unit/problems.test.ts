// Every solution on the site is run against its own tests, by the same code that runs in the browser.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { before, test } from 'node:test'
import { loadPyodide } from 'pyodide'
import { practiceFor } from '../../src/server/leetcode.ts'
import { runJavaScript } from '../../src/web/code/javascript.ts'
import { isRight, jobFor, LANGUAGES, methodsOf, nameIn, starter, type Case, type Job, type Problem, type Report } from '../../src/web/code/problem.ts'
import { preparePython, PYTHON_FILES, PYTHON_VERSION, runPython, type Python } from '../../src/web/code/python.ts'
import { PATTERNS } from '../../src/web/content/algorithms.ts'
import { GROUPS, PROBLEMS, problemById } from '../../src/web/content/problems/index.ts'

let python: Python
before(async () => { python = preparePython(await loadPyodide() as unknown as Python) })

type Result = Extract<Report, { type: 'result' }>
async function reports(job: Job) {
  const all: Report[] = []
  if (job.language === 'python') runPython(python, job, report => all.push(report))
  else await runJavaScript(job, report => all.push(report))
  return all
}
const results = async (problem: Problem, language: Job['language'], code: string, cases: Case[]) => {
  // The cases travel to the worker as copies.
  const all = await reports(structuredClone(jobFor(problem, language, code, cases, '')))
  return { all, results: all.filter((report): report is Result => report.type === 'result') }
}
const [twoSum, colors, lru, bst] = ['two-sum', 'sort-colors', 'lru-cache', 'validate-bst'].map(id => problemById(id)!) as [Problem, Problem, Problem, Problem]

for (const { id: language, name } of LANGUAGES) {
  test(`every solution in ${name} passes its tests and is fast enough`, async () => {
    for (const problem of PROBLEMS) {
      const cases = [...problem.cases, ...(problem.speed ? [problem.speed()] : [])]
      const { all, results: got } = await results(problem, language, language === 'python' ? problem.py : problem.js, cases)
      assert.equal(all.at(-1)!.type, 'end', `${problem.id}: ${JSON.stringify(all.at(-1)).slice(0, 300)}`)
      for (const [index, [args, expected]] of cases.entries()) {
        const result = got[index]!
        assert.ok(!result.error && isRight(problem, result.got, expected), `${problem.id}, test ${index + 1}: ${JSON.stringify(args).slice(0, 200)} gives ${JSON.stringify(result.error ?? result.got).slice(0, 200)}`)
        assert.ok(result.ms < 1000, `${problem.id}, test ${index + 1} took ${Math.round(result.ms)} ms`)
      }
    }
  })
  test(`what the editor shows at the start in ${name} can be run, and is wrong`, async () => {
    for (const problem of PROBLEMS) {
      const { all, results: got } = await results(problem, language, starter(problem, language), problem.cases)
      assert.equal(all.at(-1)!.type, 'end', `${problem.id}: ${JSON.stringify(all.at(-1))}`)
      assert.ok(got.some((result, index) => result.error || !isRight(problem, result.got, problem.cases[index]![1])), problem.id)
    }
  })
}

test('the problems are complete and written in three languages', () => {
  assert.ok(PROBLEMS.length >= 40, String(PROBLEMS.length))
  assert.equal(new Set(PROBLEMS.map(problem => problem.id)).size, PROBLEMS.length)
  for (const group of GROUPS) {
    for (const text of [group.name, group.sign]) assert.equal(text.split('|').filter(part => part.trim()).length, 3, text)
    assert.ok(PATTERNS.some(pattern => pattern.id === group.learn), group.learn)
  }
  for (const problem of PROBLEMS) {
    assert.match(problem.id, /^[a-z0-9-]+$/)
    for (const text of [problem.text, ...problem.hints]) assert.equal(text.split('|').filter(part => part.trim()).length, 3, `${problem.id}: ${text}`)
    assert.ok(problem.cases.length >= 2, problem.id)
    assert.notEqual(Boolean(problem.methods), Boolean(problem.args && problem.returns), problem.id)
    // A number of LeetCode has to be the number of a task with this name.
    if (problem.leetcode) assert.deepEqual([practiceFor(problem.title)?.id, practiceFor(problem.title)?.difficulty], [problem.leetcode, problem.level], problem.id)
  }
})

test('answers are compared the way the task says', () => {
  assert.equal(isRight({}, [1, 0], [0, 1]), false)
  assert.equal(isRight({ order: 'any' }, [1, 0], [0, 1]), true)
  assert.equal(isRight({ order: 'any' }, [[2, 1]], [[1, 2]]), false)
  assert.equal(isRight({ order: 'deep' }, [[3], [2, 1]], [[1, 2], [3]]), true)
  assert.equal(isRight({}, 0.1 + 0.2, 0.3), true)
  assert.equal(isRight({}, undefined, null), false)
  assert.equal(isRight({}, null, false), false)
  assert.equal(isRight({}, [null, 2], [null, { oneOf: [1, 2] }]), true)
  assert.equal(isRight({}, [null, 3], [null, { oneOf: [1, 2] }]), false)
})

test('the start of a solution names everything the way the language does', () => {
  assert.equal(starter(twoSum, 'python'), 'def two_sum(nums: list[int], target: int) -> list[int]:\n    pass\n')
  assert.match(starter(twoSum, 'javascript'), /@param \{number\[\]\} nums[\s\S]+@returns \{number\[\]\}[\s\S]+function twoSum\(nums, target\) \{/)
  assert.match(starter(lru, 'python'), /class LRUCache:\n {4}def __init__\(self, capacity: int\):\n {8}pass\n\n {4}def get\(self, key: int\) -> int:/)
  assert.match(starter(bst, 'python'), /TreeNode\(val, left, right\)\ndef is_valid_bst\(root: TreeNode \| None\) -> bool/)
  assert.deepEqual(methodsOf(problemById('trie')!).map(method => nameIn('python', method.name)), ['constructor', 'insert', 'search', 'starts_with'])
})

test('a mistake is shown with its line', async () => {
  const [js] = (await results(twoSum, 'javascript', 'function twoSum(nums) {\n  const a = 1\n  return nums.missing.length\n}', twoSum.cases)).results
  assert.match(js!.error!.message, /^TypeError: /)
  assert.equal(js!.error!.line, 3)
  const [py] = (await results(twoSum, 'python', 'def two_sum(nums, target):\n    x = 1\n    return nums[99]', twoSum.cases)).results
  assert.deepEqual(py!.error, { message: 'IndexError: list index out of range', line: 3 })
  const broken = async (language: Job['language'], code: string) => (await results(twoSum, language, code, twoSum.cases)).all
  assert.match(JSON.stringify(await broken('python', 'def two_sum(nums, target)\n    pass')), /^\[\{"type":"broken","error":\{"message":"SyntaxError: expected ':'","line":1\}\}\]$/)
  assert.match(JSON.stringify(await broken('javascript', 'function twoSum( {')), /^\[\{"type":"broken","error":\{"message":"SyntaxError/)
  // The function was renamed by accident.
  assert.match(JSON.stringify(await broken('python', 'def other():\n    pass')), /name 'two_sum' is not defined/)
  assert.match(JSON.stringify(await broken('javascript', 'function other() {}')), /twoSum is not defined/)
})

test('what a solution prints is shown, and endless output is cut', async () => {
  const js = (await results(twoSum, 'javascript', 'function twoSum(nums, target) { console.log("a", nums, { b: 1 }); for (let i = 0; i < 1e5; i++) console.log("x"); return [0, 1] }', [twoSum.cases[0]!])).results[0]!
  assert.ok(js.printed.startsWith('a [2,7,11,15] {"b":1}\nx\n') && js.printed.length <= 2000)
  const py = (await results(twoSum, 'python', 'def two_sum(nums, target):\n    print("a", nums)\n    for _ in range(5000): print("x")\n    return (0, 1)', twoSum.cases)).results
  assert.ok(py[0]!.printed.startsWith('a [2, 7, 11, 15]\nx\n') && py[0]!.printed.length <= 2000)
  assert.ok(py[1]!.printed.startsWith('a [3, 2, 4]'))
  assert.deepEqual(py[0]!.got, [0, 1])
})

test('a solution can change its input, wait for a promise and return a structure that runs in a circle', async () => {
  const [changed] = (await results(colors, 'javascript', 'function sortColors(colors) { colors.sort(); return "ignored" }', [colors.cases[0]!])).results
  assert.deepEqual(changed!.got, [0, 0, 1, 1, 2, 2])
  const [waited] = (await results(twoSum, 'javascript', 'async function twoSum() { await null; return [0, 1] }', [twoSum.cases[0]!])).results
  assert.deepEqual(waited!.got, [0, 1])
  const list = problemById('reverse-list')!
  const [js] = (await results(list, 'javascript', 'function reverseList(head) { head.next = head; return head }', [list.cases[0]!])).results
  const [py] = (await results(list, 'python', 'def reverse_list(head):\n    head.next = head\n    return head', [list.cases[0]!])).results
  assert.match(js!.error!.message, /circle/)
  assert.match(py!.error!.message, /circle/)
})

test('the site serves the installed version of Python', () => {
  const { version } = JSON.parse(readFileSync('node_modules/pyodide/package.json', 'utf8')) as { version: string }
  assert.equal(PYTHON_VERSION, version)
  for (const name of PYTHON_FILES) assert.ok(readFileSync(`node_modules/pyodide/${name}`).length > 0, name)
})
