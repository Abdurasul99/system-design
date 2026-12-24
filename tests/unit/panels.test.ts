// What the pages of the companies and of the practice put first.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { SKILLS, type Applied } from '../../src/shared/jobs.ts'
import type { NoteState } from '../../src/shared/notes.ts'
import { companiesOf, firstTasks } from '../../src/web/components/Applied.tsx'
import { LESSONS } from '../../src/web/content/catalog.ts'
import { GROUPS } from '../../src/web/content/problems/index.ts'
import { lessonsFor, SKILLS_WITH_LESSON } from '../../src/web/content/skills.ts'
import { drillsOf } from '../../src/web/drills.ts'
import { byWeakness } from '../../src/web/weakness.ts'

const note = (key: string, streak: number, change: Partial<NoteState> = {}): NoteState => ({ kind: 'code', key, streak, updatedAt: '2026-12-20T00:00:00Z', reviewedAt: '2026-12-20T00:00:00Z', dueAt: '2026-12-21T00:00:00Z', title: null, themes: null, complete: false, ...change })
const applied = (company: string, status: Applied['status'], change: Partial<Applied> = {}): Applied => ({ id: 1, company, title: 'Developer', url: '', status, interviewOn: '', appliedAt: '2026-12-20T00:00:00Z', have: [], lack: [], ...change })

test('techniques: failed ones first, then begun, new in the order of the course, complete last', () => {
  const stack = GROUPS.find(group => group.problems.some(problem => problem.id === 'valid-parentheses'))!
  const list = byWeakness(GROUPS, [note('two-sum', 1), ...stack.problems.map(problem => note(problem.id, 1)), note('level-order', 0), note('tree-diameter', 0), note('lru-cache', 0), note('coin-change', 0, { reviewedAt: null })])
  assert.deepEqual(list.slice(0, 3).map(entry => [entry.failed.map(problem => problem.id), entry.solved]), [[['tree-diameter', 'level-order'], 0], [['lru-cache'], 0], [[], 1]])
  assert.equal(list.at(-1)!.group, stack)
  const untouched = list.slice(3, -1).map(entry => GROUPS.indexOf(entry.group))
  assert.deepEqual(untouched, [...untouched].sort((a, b) => a - b))
  assert.equal(list.length, GROUPS.length)
})
test('somebody new sees the techniques in the order of the course', () => { assert.deepEqual(byWeakness(GROUPS, []).map(entry => entry.group), GROUPS) })

test('one row for a company, the most important application first', () => {
  const list = companiesOf([applied('A', 'rejected'), applied('B', 'applied', { appliedAt: '2026-12-01T00:00:00Z' }), applied('C', 'interview', { interviewOn: '2027-01-20' }), applied('b', 'reply'), applied('D', 'interview', { interviewOn: '2027-01-05' }), applied('E', 'applied')])
  assert.deepEqual(list.map(entry => `${entry.company} ${entry.status}`), ['D interview', 'C interview', 'b reply', 'E applied', 'A rejected'])
})

test('every technology with a lesson exists on both sides, and a lesson is offered once', () => {
  for (const skill of SKILLS_WITH_LESSON) { assert.ok(SKILLS.includes(skill), skill); assert.ok(LESSONS[lessonsFor([skill])[0]!.lesson], skill) }
  assert.deepEqual(lessonsFor(['AWS', 'Kafka', 'PostgreSQL', 'RabbitMQ', 'MySQL']), [{ lesson: 3, skills: ['Kafka', 'RabbitMQ'] }, { lesson: 5, skills: ['PostgreSQL', 'MySQL'] }])
})

test('the first tasks for a company without questions: one design, three problems, one story, nothing that is solved already', () => {
  const tasks = firstTasks(drillsOf([note('two-sum', 1), note('group-anagrams', 2)]).drills)
  assert.deepEqual(tasks.map(task => task.category), ['system_design', 'coding', 'coding', 'coding', 'behavioral'])
  assert.ok(!tasks.some(task => ['code:two-sum', 'code:group-anagrams'].includes(task.id)))
})
