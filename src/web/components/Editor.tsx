import { useEffect, useRef } from 'react'
import { closeBrackets, closeBracketsKeymap } from '@codemirror/autocomplete'
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands'
import { javascript } from '@codemirror/lang-javascript'
import { python } from '@codemirror/lang-python'
import { bracketMatching, HighlightStyle, indentOnInput, indentUnit, syntaxHighlighting } from '@codemirror/language'
import { EditorState, Prec } from '@codemirror/state'
import { drawSelection, EditorView, highlightActiveLine, keymap, lineNumbers } from '@codemirror/view'
import { tags } from '@lezer/highlight'
import type { Language } from '../code/problem.ts'

const COLOURS = HighlightStyle.define([
  { tag: [tags.keyword, tags.controlKeyword, tags.definitionKeyword, tags.operatorKeyword, tags.moduleKeyword], color: '#0a5fb4', fontWeight: '600' },
  { tag: [tags.string, tags.special(tags.string)], color: '#0a6b49' },
  { tag: [tags.number, tags.bool, tags.null, tags.self], color: '#9a3412' },
  { tag: tags.comment, color: '#5b7086', fontStyle: 'italic' },
  { tag: [tags.function(tags.definition(tags.variableName)), tags.className], color: '#6d28a8', fontWeight: '600' },
  { tag: tags.invalid, color: '#b3261e' },
])

/** A plain code editor without suggestions, as in a real interview. Give it a new `key` to start over with another text. */
export default function Editor({ language, initial, label, onChange, onRun }: { language: Language; initial: string; label: string; onChange: (code: string) => void; onRun: () => void }) {
  const place = useRef<HTMLDivElement>(null)
  const act = useRef({ onChange, onRun })
  useEffect(() => { act.current = { onChange, onRun } })
  useEffect(() => {
    const view = new EditorView({
      parent: place.current!,
      state: EditorState.create({
        doc: initial,
        extensions: [
          Prec.highest(keymap.of([{ key: 'Mod-Enter', run: () => { act.current.onRun(); return true } }])),
          lineNumbers(), history(), drawSelection(), indentOnInput(), bracketMatching(), closeBrackets(), highlightActiveLine(), syntaxHighlighting(COLOURS),
          language === 'python' ? python() : javascript(), indentUnit.of(language === 'python' ? '    ' : '  '), EditorState.tabSize.of(4),
          keymap.of([...closeBracketsKeymap, ...defaultKeymap, ...historyKeymap, indentWithTab]),
          EditorView.contentAttributes.of({ 'aria-label': label, tabindex: '0', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false' }),
          EditorView.updateListener.of(update => { if (update.docChanged) act.current.onChange(update.state.doc.toString()) }),
        ],
      }),
    })
    return () => view.destroy()
    // The parent changes the key when the text or the language has to change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return <div ref={place} className="editor" />
}
