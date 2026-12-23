// Runs a solution in Python: the real CPython, compiled for the browser. Used by the worker, and by the tests in Node.
import type { Job, Report } from './problem.ts'

/** Must be the installed version; vite.config.ts copies it to this folder and checks it. */
export const PYTHON_VERSION = '314.0.8'
export const PYTHON_FOLDER = `assets/pyodide-${PYTHON_VERSION}/`
export const PYTHON_FILES = ['pyodide.mjs', 'pyodide.asm.mjs', 'pyodide.asm.wasm', 'python_stdlib.zip', 'pyodide-lock.json']

export interface Python { runPython: (code: string) => unknown; globals: { get: (name: string) => (...args: unknown[]) => unknown } }

const HARNESS = `
import sys, io, json, time, traceback

class ListNode:
    def __init__(self, val=0, next=None):
        self.val, self.next = val, next

class TreeNode:
    def __init__(self, val=0, left=None, right=None):
        self.val, self.left, self.right = val, left, right

# What an online judge imports for you.
_PRELUDE = """
import collections, heapq, math, bisect, functools, itertools, random, string, re
from collections import Counter, OrderedDict, defaultdict, deque
from functools import cache, lru_cache, reduce
from heapq import heapify, heappop, heappush, heapreplace, heappushpop, nlargest, nsmallest
from bisect import bisect_left, bisect_right, insort
from itertools import accumulate, combinations, permutations, product
from math import inf
from typing import Any, Dict, List, Optional, Set, Tuple
"""
_MOST_NODES = 200_000

def _list_from(values):
    node = None
    for value in reversed(values):
        node = ListNode(value, node)
    return node

def _tree_from(values):
    if not values or values[0] is None:
        return None
    nodes = [TreeNode(values[0])]
    index, taken = 1, 0
    while index < len(values):
        node = nodes[taken]
        taken += 1
        for side in ("left", "right"):
            if index < len(values) and values[index] is not None:
                child = TreeNode(values[index])
                setattr(node, side, child)
                nodes.append(child)
            index += 1
    return nodes[0]

def _array_from_list(node):
    values = []
    while node:
        values.append(_plain(node.val))
        node = node.next
        if len(values) > _MOST_NODES:
            raise ValueError("The list runs in a circle")
    return values

def _array_from_tree(root):
    values, waiting, index = [], [root], 0
    while index < len(waiting):
        node = waiting[index]
        index += 1
        values.append(_plain(node.val) if node else None)
        if node:
            waiting += [node.left, node.right]
        if len(values) > _MOST_NODES:
            raise ValueError("The tree runs in a circle")
    while values and values[-1] is None:
        values.pop()
    return values

def _plain(value):
    if value is None or isinstance(value, (bool, str)):
        return value
    if isinstance(value, int):
        return int(value) if abs(value) < 2 ** 53 else str(value)
    if isinstance(value, float):
        return value if value == value and abs(value) != float("inf") else str(value)
    if isinstance(value, ListNode):
        return _array_from_list(value)
    if isinstance(value, TreeNode):
        return _array_from_tree(value)
    if isinstance(value, dict):
        return [[_plain(key), _plain(entry)] for key, entry in value.items()]
    try:
        return [_plain(entry) for entry in value]
    except TypeError:
        return str(value)

class _Paper(io.StringIO):
    def write(self, text):
        return super().write(text[: max(0, 2000 - self.tell())])

def _explain(error):
    line = error.lineno if isinstance(error, SyntaxError) and error.filename == "solution.py" else None
    for frame in traceback.extract_tb(error.__traceback__):
        if frame.filename == "solution.py":
            line = frame.lineno
    text = error.msg if isinstance(error, SyntaxError) else str(error)
    return {"message": f"{type(error).__name__}: {text}" if text else type(error).__name__, "line": line}

def run_solution(job_text, report):
    job = json.loads(job_text)
    send = lambda **entry: report(json.dumps(entry))
    screen = sys.stdout
    scope = {"__name__": "solution", "ListNode": ListNode, "TreeNode": TreeNode}
    exec(_PRELUDE, scope)
    try:
        sys.stdout = _Paper()
        exec(compile(job["code"], "solution.py", "exec"), scope)
        if job["name"] not in scope:
            raise NameError(f"name '{job['name']}' is not defined")
        solution = scope[job["name"]]
        for index, args in enumerate(job["cases"]):
            sys.stdout = paper = _Paper()
            send(type="start", index=index)
            started = time.perf_counter()
            entry = {}
            try:
                if job["methods"]:
                    (_, *first), *calls = args
                    thing = solution(*first)
                    entry["got"] = [None] + [_plain(getattr(thing, method)(*rest)) for method, *rest in calls]
                else:
                    build = {"list": _list_from, "tree": _tree_from}
                    values = [build[kind](value) if kind in build else value for value, kind in zip(args, job["types"])]
                    value = solution(*values)
                    if job["returns"] == "void":
                        value = values[0]
                    entry["got"] = [] if value is None and job["returns"] in build else _plain(value)
            except BaseException as error:
                entry = {"error": _explain(error)}
            send(type="result", index=index, printed=paper.getvalue(), ms=(time.perf_counter() - started) * 1000, **entry)
        send(type="end")
    except BaseException as error:
        send(type="broken", error=_explain(error))
    finally:
        sys.stdout = screen
`

/** Teaches a freshly loaded Python to run solutions. */
export function preparePython(python: Python) { python.runPython(HARNESS); return python }
export function runPython(python: Python, job: Job, report: (report: Report) => void) {
  python.globals.get('run_solution')(JSON.stringify(job), (entry: string) => report(JSON.parse(entry) as Report))
}
