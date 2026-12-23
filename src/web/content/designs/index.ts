import type { Design } from './design.ts'
import { EXACT } from './exact.ts'
import { MESSAGES } from './messages.ts'
import { READS } from './reads.ts'
import { WARMUP } from './warmup.ts'

export const DESIGN_GROUPS: { name: string; about: string; designs: Design[] }[] = [
  { name: 'Разминка|Warm-up|준비 운동', about: 'Небольшие системы, где видно весь путь от вопроса до схемы.|Small systems that show the whole way from the question to the scheme.|질문에서 구조도까지 전체 흐름이 보이는 작은 시스템.', designs: WARMUP },
  { name: 'Много чтения|Mostly reading|읽기가 많은 시스템', about: 'Читают в десятки и сотни раз чаще, чем пишут. Помогают кэш, CDN и готовые ответы.|Read tens or hundreds of times more often than written. Caches, CDNs and prepared answers help.|쓰기보다 수십~수백 배 많이 읽습니다. 캐시, CDN, 미리 만든 답이 핵심입니다.', designs: READS },
  { name: 'Сообщения и фоновая работа|Messages and background work|메시지와 백그라운드 작업', about: 'Работа приходит всплесками. Помогают очереди, повторы и защита от дублей.|Work comes in bursts. Queues, retries and protection against duplicates help.|작업이 몰려옵니다. 큐, 재시도, 중복 방지가 핵심입니다.', designs: MESSAGES },
  { name: 'Точность важнее скорости|Exactness before speed|속도보다 정확성', about: 'Ошибка стоит денег или данных. Помогают уникальные ключи, статусы и несколько копий.|A mistake costs money or data. Unique keys, statuses and several copies help.|실수가 돈이나 데이터를 잃게 합니다. 유일 키, 상태, 여러 복제본이 핵심입니다.', designs: EXACT },
]
export const DESIGNS = DESIGN_GROUPS.flatMap(group => group.designs)
export const designById = (id: string | undefined) => DESIGNS.find(design => design.id === id)
