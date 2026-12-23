import { lazy, Suspense } from 'react'
import { Strip } from '../components/ui.tsx'
import { useT } from '../i18n.tsx'
import { PracticeList } from './Practice.tsx'

const Coding = lazy(() => import('./Coding.tsx'))
const Designs = lazy(() => import('./Designs.tsx'))
const Stories = lazy(() => import('./Stories.tsx'))

const TABS = [['code', 'Задачи по кодингу|Coding problems|코딩 문제'], ['design', 'System design|System design|시스템 설계'], ['stories', 'Истории|Stories|이야기'], ['interviews', 'Интервью с ИИ|AI interviews|AI 면접']] as const

/** Everything where the person does something instead of reading. */
export function Training({ tab, item, params }: { tab: string | undefined; item: string | undefined; params: URLSearchParams }) {
  const { t } = useT()
  const active = TABS.find(([id]) => id === tab)?.[0] ?? 'code'
  return (
    <>
      <div className="band slim"><Strip className="tabs" label={t('Разделы|Sections|섹션')}>{TABS.map(([id, label]) => <a key={id} href={`#/practice/${id}`} aria-current={id === active ? 'page' : undefined}>{t(label)}</a>)}</Strip></div>
      <Suspense fallback={<div className="waiting" aria-hidden="true"><span /><span /></div>}>
        {active === 'code' && <Coding id={item} params={params} />}
        {active === 'design' && <Designs id={item} params={params} />}
        {active === 'stories' && <Stories item={item} params={params} />}
        {active === 'interviews' && <PracticeList />}
      </Suspense>
    </>
  )
}
