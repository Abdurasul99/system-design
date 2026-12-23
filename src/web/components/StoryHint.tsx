import type { Note } from '../../shared/notes.ts'
import { themesOf, type Story } from '../../shared/story.ts'
import { useApi } from '../api.ts'
import { useT } from '../i18n.tsx'

/** Next to a behavioral question: the own stories that answer it, or the way to write one. */
export function StoryHint({ question }: { question: string }) {
  const { t } = useT()
  const themes = themesOf(question)
  const fitting = useApi<Note<Story>[]>('/notes/story').data?.filter(note => note.body.themes.some(theme => themes.includes(theme)))
  if (!fitting) return null
  return (
    <div className="empty action drill">
      {fitting.length ? <span>{t('Твои истории на эту тему:|Your stories for this theme:|이 주제에 맞는 내 이야기:')} {fitting.map((note, index) => <span key={note.key}>{index > 0 && ', '}<a href={`#/practice/stories/${note.key}`}>{note.body.title.trim() || t('Без названия|Untitled|제목 없음')}</a></span>)}</span>
        : <span>{t('На такой вопрос отвечают историей из своей работы. У тебя на эту тему её пока нет.|Such a question is answered with a story from your own work. You have none for this theme yet.|이런 질문에는 자신의 경험으로 답합니다. 이 주제의 이야기가 아직 없습니다.')}</span>}
      <a className="button primary" href={fitting.length ? `#/practice/stories/rehearse?story=${fitting[0]!.key}` : '#/practice/stories'}>{fitting.length ? t('Рассказать вслух|Tell it aloud|소리 내어 말하기') : t('К историям|Go to stories|이야기로 이동')}</a>
    </div>
  )
}
