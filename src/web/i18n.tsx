import { createContext, useContext } from 'react'
import type { ApplicationStatus } from '../shared/jobs.ts'
import { LANGS, textIn, type Category, type Lang } from '../shared/types.ts'

export const pick = textIn
export type T = (text: string | string[]) => string

export const LangContext = createContext<Lang>(LANGS[0])
export function useT(): { t: T; lang: Lang } {
  const lang = useContext(LangContext)
  return { lang, t: text => pick(text, lang) }
}

export const APPLICATION_STATUS: Record<ApplicationStatus, string> = {
  applied: 'Отправлено|Sent|지원 완료', reply: 'Ответили|Replied|회신 받음', interview: 'Интервью|Interview|면접', offer: 'Оффер|Offer|합격', rejected: 'Отказ|Rejected|불합격', skipped: 'Не подходит|Not for me|관심 없음',
}
export const CATEGORY_LABEL: Record<Category, string> = {
  system_design: 'System design|System design|시스템 설계',
  coding: 'Кодинг|Coding|코딩',
  low_level_design: 'Проектирование классов (LLD)|Low-level design|클래스 설계(LLD)',
  technical: 'Технические вопросы|Technical questions|기술 질문',
  behavioral: 'Поведенческие|Behavioral|인성·경험',
}

export const ERROR_TEXT: Record<string, string> = {
  no_key: 'ИИ пока не подключён. Вопросы, анимации и уроки работают и без него.|The AI is not connected yet. Questions, animations and lessons work without it.|AI가 아직 연결되지 않았습니다. 질문, 애니메이션, 학습은 AI 없이도 볼 수 있습니다.',
  bad_key: 'Ключ ИИ не принят. Его должен проверить владелец сайта.|The AI key was rejected. The site owner needs to check it.|AI 키가 거부되었습니다. 사이트 관리자가 확인해야 합니다.',
  no_credits: 'На счёте ИИ закончились деньги. Пополнить его может владелец сайта.|The AI account is out of credits. The site owner can top it up.|AI 잔액이 부족합니다. 사이트 관리자가 충전해야 합니다.',
  web_disabled: 'Для ключа ИИ выключен поиск в интернете. Включить его может владелец сайта.|Web search is turned off for the AI key. The site owner can turn it on.|AI 키의 웹 검색이 꺼져 있습니다. 사이트 관리자가 켜야 합니다.',
  budget: 'Лимит на ИИ на сегодня исчерпан. Завтра он обновится.|The AI limit for today is used up. It resets tomorrow.|오늘의 AI 한도를 모두 썼습니다. 내일 초기화됩니다.',
  rate_limit: 'Слишком много запросов к ИИ. Подожди минуту и повтори.|Too many AI requests. Wait a minute and retry.|AI 요청이 많습니다. 1분 뒤 다시 시도하세요.',
  unavailable: 'Сервис ИИ сейчас не отвечает. Попробуй позже.|The AI service is not responding. Try again later.|AI 서비스가 응답하지 않습니다. 나중에 다시 시도하세요.',
  refused: 'ИИ отклонил этот запрос. Попробуй сформулировать иначе.|The AI declined this request. Try different wording.|AI가 요청을 거절했습니다. 다르게 입력해 보세요.',
  incomplete: 'ИИ не довёл ответ до конца. Повтори запрос.|The AI answer was incomplete. Please retry.|AI 응답이 완성되지 않았습니다. 다시 시도하세요.',
  too_long: 'Поиск не уложился в 5 минут. Сузь запрос: укажи точную позицию и уровень.|The search took longer than 5 minutes. Narrow it down: enter the exact position and level.|검색이 5분을 넘겼습니다. 직무와 레벨을 구체적으로 입력하세요.',
  busy: 'Предыдущий запрос ещё выполняется.|The previous request is still running.|이전 요청이 아직 진행 중입니다.',
  cancelled: 'Поиск остановлен.|Search stopped.|검색을 중지했습니다.',
  interrupted: 'Сервер перезапустился во время поиска. Запусти поиск ещё раз.|The server restarted during the search. Start it again.|검색 중 서버가 재시작되었습니다. 다시 검색하세요.',
  offline: 'Сервер не отвечает. Проверь интернет и попробуй ещё раз.|The server is not responding. Check your connection and try again.|서버가 응답하지 않습니다. 인터넷 연결을 확인하고 다시 시도하세요.',
  unauthorized: 'Нужно войти заново.|Please sign in again.|다시 로그인하세요.',
  wrong_login: 'Неверный логин или пароль.|Wrong login or password.|아이디 또는 비밀번호가 맞지 않습니다.',
  too_many_attempts: 'Слишком много попыток. Подожди 15 минут.|Too many attempts. Wait 15 minutes.|시도 횟수가 많습니다. 15분 뒤 다시 시도하세요.',
  wrong_password: 'Текущий пароль неверный.|The current password is wrong.|현재 비밀번호가 맞지 않습니다.',
  login_taken: 'Такой логин уже есть. Выбери другой.|This login is taken. Choose another.|이미 있는 아이디입니다. 다른 아이디를 고르세요.',
  empty: 'Сначала ответь хотя бы на один вопрос.|Answer at least one question first.|먼저 한 번 이상 답변하세요.',
  invalid: 'Проверь, что все поля заполнены правильно.|Check that every field is filled in correctly.|모든 항목을 올바르게 입력했는지 확인하세요.',
  cv_type: 'Нужен файл PDF, DOCX или TXT.|The file has to be PDF, DOCX or TXT.|PDF, DOCX, TXT 파일만 가능합니다.',
  cv_large: 'Файл больше 3 МБ. Сохрани резюме без больших картинок.|The file is larger than 3 MB. Save the CV without large pictures.|파일이 3MB를 넘습니다. 큰 이미지를 빼고 저장하세요.',
  cv_unreadable: 'В файле не нашлось текста. Похоже, это скан или картинка: сохрани резюме из Word или Google Docs в PDF.|There is no text in this file. It looks like a scan or a picture: save the CV as PDF from Word or Google Docs.|파일에 텍스트가 없습니다. 스캔 이미지 같습니다. Word나 Google Docs에서 PDF로 저장하세요.',
  no_cv: 'Сначала загрузи резюме.|Upload your CV first.|먼저 이력서를 올리세요.',
  no_facts: 'Сначала дополни анкету: без неё формы не заполнить.|Complete your details first: the forms cannot be filled in without them.|먼저 내 정보를 입력하세요.',
  hidden_company: 'Эта компания скрыта фильтром.|This company is hidden by the filter.|필터로 숨긴 회사입니다.',
  no_vacancy: 'Эту вакансию уже нельзя открыть: компания закрыла её или ты её отметил.|This vacancy can no longer be opened: the company closed it or you have marked it.|이 공고는 열 수 없습니다. 마감되었거나 이미 표시한 공고입니다.',
  no_vacancies: 'Новых вакансий по фильтру нет. Добавь регионы или снизь порог.|There are no new vacancies for this filter. Add regions or lower the threshold.|필터에 맞는 새 공고가 없습니다. 지역을 추가하거나 기준을 낮추세요.',
  reload: 'Расширение обновилось. Обнови страницу и нажми ещё раз.|The extension was updated. Reload the page and press again.|확장 프로그램이 업데이트되었습니다. 새로고침 후 다시 누르세요.',
  not_found: 'Здесь ничего нет: ссылка устарела.|Nothing here: the link is outdated.|아무것도 없습니다. 오래된 링크입니다.',
  forbidden: 'Это может только владелец сайта.|Only the site owner can do this.|사이트 관리자만 할 수 있습니다.',
  finished: 'Это интервью уже закончено.|This interview is already finished.|이미 끝난 면접입니다.',
  failed: 'Не получилось. Попробуй ещё раз.|Something went wrong. Please try again.|실패했습니다. 다시 시도하세요.',
}
export const errorText = (code: string, t: T) => t(ERROR_TEXT[code] ?? ERROR_TEXT.failed!)
