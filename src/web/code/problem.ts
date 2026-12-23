// The format of the coding problems, and everything about them that does not depend on the page.

export type Json = null | boolean | number | string | Json[] | { [key: string]: Json }
export type Language = 'python' | 'javascript'
export const LANGUAGES: { id: Language; name: string }[] = [{ id: 'python', name: 'Python' }, { id: 'javascript', name: 'JavaScript' }]

/** `list` is a linked list and `tree` a binary tree; in the cases both are written as arrays, a tree level by level. */
export type Case = [args: Json[], expected: Json]

export interface Problem {
  id: string
  /** The number of the same task on LeetCode; missing when it is not the same task. */
  leetcode?: number
  title: string
  level: 'Easy' | 'Medium' | 'Hard'
  /** Texts are "ru|en|ko". */
  text: string
  /** The function or the class as JavaScript names it; Python uses the same words in snake_case. */
  name: string
  /** "nums:int[], target:int" */
  args?: string
  returns?: string
  /** For a class: "get(key:int):int". The first one is the constructor. A case then holds the calls. */
  methods?: string[]
  /** `any`: the order of the answers does not matter. `deep`: neither does the order inside each of them. */
  order?: 'any' | 'deep'
  cases: Case[]
  /** A large input: a slow solution does not finish in time. */
  speed?: () => Case
  /** From a nudge to the whole idea. */
  hints: [string, string, string]
  cost: [time: string, memory: string]
  js: string
  py: string
}

export interface Group { id: string; name: string; /** How to recognise the technique in an interview */ sign: string; /** The animation: a path under #/learn/algorithms */ learn: string; problems: Problem[] }

export const snake = (name: string) => (/^[A-Z]/.test(name) ? name : name.replace(/[A-Z]/g, letter => `_${letter.toLowerCase()}`))
export const nameIn = (language: Language, name: string) => (language === 'python' ? snake(name) : name)

interface Param { name: string; type: string }
const paramsOf = (text = ''): Param[] => text.split(',').map(part => part.trim()).filter(Boolean).map(part => { const [name = '', type = ''] = part.split(':').map(piece => piece.trim()); return { name, type } })
export function methodsOf(problem: Problem) {
  return (problem.methods ?? []).map(line => {
    const [, name = '', args = '', returns = 'void'] = /^(\w+)\((.*?)\)(?::(.+))?$/.exec(line) ?? []
    return { name, params: paramsOf(args), returns }
  })
}
export const argumentsOf = (problem: Problem) => paramsOf(problem.args)

const PYTHON: Record<string, string> = { int: 'int', float: 'float', bool: 'bool', str: 'str', void: 'None', list: 'ListNode | None', tree: 'TreeNode | None' }
const SCRIPT: Record<string, string> = { int: 'number', float: 'number', bool: 'boolean', str: 'string', void: 'void', list: 'ListNode | null', tree: 'TreeNode | null' }
const pythonType = (type: string): string => (type.endsWith('[]') ? `list[${pythonType(type.slice(0, -2))}]` : PYTHON[type]!)
const scriptType = (type: string): string => (type.endsWith('[]') ? `${scriptType(type.slice(0, -2))}[]` : SCRIPT[type]!)

const NODES: Record<Language, Record<'list' | 'tree', string>> = {
  python: { list: '# A node has .val and .next: ListNode(val, next)\n', tree: '# A node has .val, .left and .right: TreeNode(val, left, right)\n' },
  javascript: { list: '// A node has val and next: new ListNode(val, next)\n', tree: '// A node has val, left and right: new TreeNode(val, left, right)\n' },
}

/** What the editor shows before anything is written. */
export function starter(problem: Problem, language: Language): string {
  const used = `${problem.args ?? ''} ${problem.returns ?? ''}`
  const note = /\blist\b/.test(used) ? NODES[language].list : /\btree\b/.test(used) ? NODES[language].tree : ''
  const python = (params: Param[]) => params.map(param => `${snake(param.name)}: ${pythonType(param.type)}`)
  if (problem.methods) {
    const methods = methodsOf(problem)
    if (language === 'python') {
      return `class ${problem.name}:\n${methods.map((method, index) => `    def ${index ? snake(method.name) : '__init__'}(${['self', ...python(method.params)].join(', ')})${index ? ` -> ${pythonType(method.returns)}` : ''}:\n        pass\n`).join('\n')}`
    }
    return `class ${problem.name} {\n${methods.map((method, index) => `${index ? `  /** @returns {${scriptType(method.returns)}} */\n` : ''}  ${index ? method.name : 'constructor'}(${method.params.map(param => param.name).join(', ')}) {\n  }\n`).join('\n')}}\n`
  }
  const params = argumentsOf(problem)
  if (language === 'python') return `${note}def ${snake(problem.name)}(${python(params).join(', ')}) -> ${pythonType(problem.returns!)}:\n    pass\n`
  return `${note}/**\n${params.map(param => ` * @param {${scriptType(param.type)}} ${param.name}\n`).join('')} * @returns {${scriptType(problem.returns!)}}\n */\nfunction ${problem.name}(${params.map(param => param.name).join(', ')}) {\n}\n`
}

// ---- Comparing answers ----

const text = (value: Json) => JSON.stringify(value)
function arranged(value: Json, order: Problem['order']): Json {
  if (!order || !Array.isArray(value)) return value
  const inner = order === 'deep' ? value.map(entry => (Array.isArray(entry) ? [...entry].sort((a, b) => (text(a) < text(b) ? -1 : 1)) : entry)) : value
  return [...inner].sort((a, b) => (text(a) < text(b) ? -1 : 1))
}
function equal(got: Json | undefined, expected: Json): boolean {
  if (typeof got === 'number' && typeof expected === 'number') return got === expected || Math.abs(got - expected) <= 1e-6 * Math.max(1, Math.abs(expected))
  // A random answer: any of these is right.
  if (expected && typeof expected === 'object' && !Array.isArray(expected)) return Array.isArray(expected.oneOf) && expected.oneOf.some(option => equal(got, option))
  if (Array.isArray(got) && Array.isArray(expected)) return got.length === expected.length && got.every((entry, index) => equal(entry, expected[index]!))
  return got === expected
}
export const isRight = (problem: Pick<Problem, 'order'>, got: Json | undefined, expected: Json) => got !== undefined && equal(arranged(got, problem.order), arranged(expected, problem.order))

// ---- What travels to the worker and back ----

export interface Job { language: Language; code: string; name: string; types: string[]; returns: string; /** The method names of a class */ methods: string[] | null; cases: Json[][]; /** Where Python lies */ python: string }
export type Report =
  | { type: 'loading' }
  /** The case starts; from here its time is counted. */
  | { type: 'start'; index: number }
  | { type: 'result'; index: number; got?: Json; error?: Problems; printed: string; ms: number }
  /** The code itself could not be read. */
  | { type: 'broken'; error: Problems }
  | { type: 'end' }
export interface Problems { message: string; line: number | null }

export function jobFor(problem: Problem, language: Language, code: string, cases: Case[], python: string): Job {
  const methods = problem.methods ? methodsOf(problem).map(method => nameIn(language, method.name)) : null
  const given = problem.methods ? cases.map(([calls]) => calls.map(call => { const [method, ...rest] = call as [string, ...Json[]]; return [nameIn(language, method), ...rest] })) : cases.map(([args]) => args)
  return { language, code, name: nameIn(language, problem.name), types: argumentsOf(problem).map(param => param.type), returns: problem.returns ?? 'void', methods, cases: given, python }
}
