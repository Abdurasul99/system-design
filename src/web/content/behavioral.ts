// What behavioral questions are really about, theme by theme, and the answers that are asked everywhere.
import type { Theme } from '../../shared/story.ts'

export interface ThemeInfo {
  id: Theme
  name: string
  asks: string[]
  /** What the interviewer listens for */
  checks: string
  trap: string
  /** What is asked after the story */
  next: string[]
  /** Helps to remember a story */
  recall: string
}

export const THEME_INFO: ThemeInfo[] = [
  {
    id: 'proud', name: 'Проект, которым гордишься|A project you are proud of|자랑스러운 프로젝트',
    asks: ['Расскажи о самом сложном проекте, над которым ты работал.|Tell me about the most complex project you have worked on.|지금까지 한 가장 복잡한 프로젝트를 말해 주세요.', 'Каким своим результатом ты гордишься больше всего?|Which of your results are you most proud of?|가장 자랑스러운 성과는 무엇인가요?', 'Проведи меня по системе, которую ты построил.|Walk me through a system you have built.|직접 만든 시스템을 설명해 주세요.'],
    checks: 'Понимаешь ли ты систему целиком и что именно в ней сделал ты.|Whether you understand the whole system and what exactly you did in it.|시스템 전체를 이해하는지, 그중 본인이 한 일이 무엇인지 봅니다.',
    trap: 'Пять минут об архитектуре и ни слова о решениях. Назови одно трудное место и как ты его прошёл.|Five minutes of architecture and no decisions. Name one hard spot and how you got through it.|구조만 5분 설명하고 결정은 말하지 않는 것. 어려웠던 한 지점과 해결 방법을 말하세요.',
    next: ['Что бы ты сейчас сделал иначе?|What would you do differently now?|지금이라면 무엇을 다르게 하겠어요?', 'Что сломается первым, если нагрузка вырастет в десять раз?|What breaks first at ten times the load?|부하가 10배가 되면 무엇이 먼저 무너지나요?'],
    recall: 'Какую задачу ты вспоминаешь, когда тебя спрашивают, чем ты занимаешься? О чём коллеги просили рассказать?|Which task comes to mind when people ask what you do? What did colleagues ask you to explain?|무슨 일을 하느냐는 질문에 어떤 일이 떠오르나요? 동료들이 설명해 달라고 한 것은?',
  },
  {
    id: 'incident', name: 'Сломалось в проде|Something broke in production|운영 장애',
    asks: ['Расскажи, как у тебя что-то сломалось в проде.|Tell me about a time something you owned broke in production.|직접 맡은 것이 운영에서 고장 난 경험을 말해 주세요.', 'Расскажи о самом трудном баге.|Tell me about the hardest bug you have fixed.|가장 어려웠던 버그를 말해 주세요.', 'Как ты вёл себя во время аварии?|How did you act during an outage?|장애 상황에서 어떻게 행동했나요?'],
    checks: 'Сначала спас пользователей, потом искал причину, потом сделал так, чтобы не повторилось.|You saved the users first, then looked for the cause, then made sure it cannot repeat.|먼저 사용자를 살리고, 원인을 찾고, 재발을 막았는지 봅니다.',
    trap: 'Искать виноватого. Скажи, что в системе позволило ошибке пройти.|Looking for somebody to blame. Say what in the system let the error through.|범인 찾기. 시스템의 무엇이 오류를 통과시켰는지 말하세요.',
    next: ['Как ты понял, что это именно эта причина?|How did you know it was this cause?|그 원인이 맞다는 것을 어떻게 알았나요?', 'Как бы ты узнал об этом раньше пользователей?|How would you find out before the users do?|사용자보다 먼저 알려면 어떻게 하겠어요?'],
    recall: 'Когда ты чинил что-то вечером или срочно? Что тогда не работало у людей и сколько это длилось?|When did you fix something late or in a hurry? What did not work for people and for how long?|늦은 시간이나 급하게 고친 적이 언제인가요? 사람들에게 무엇이, 얼마나 안 됐나요?',
  },
  {
    id: 'conflict', name: 'Конфликт с коллегой|Conflict with a colleague|동료와의 갈등',
    asks: ['Расскажи о споре с коллегой.|Tell me about a disagreement with a co-worker.|동료와 의견이 달랐던 경험을 말해 주세요.', 'С кем тебе было трудно работать и что ты сделал?|Who was difficult to work with, and what did you do?|함께 일하기 어려웠던 사람과 어떻게 했나요?', 'Расскажи о разногласии при ревью кода.|Tell me about a disagreement in a code review.|코드 리뷰에서 의견이 달랐던 경험을 말해 주세요.'],
    checks: 'Можешь ли ты понять другую сторону и договориться на фактах.|Whether you can understand the other side and agree on facts.|상대를 이해하고 사실을 근거로 합의할 수 있는지 봅니다.',
    trap: 'Показать, что второй был глупым. Объясни его довод так, чтобы он сам с ним согласился.|Showing that the other person was foolish. Explain their argument so that they would agree with it.|상대가 틀렸다고 깎아내리는 것. 상대도 동의할 만큼 그 주장을 설명하세요.',
    next: ['Что было в его доводах верного?|What was right in their arguments?|상대의 주장에서 옳았던 점은?', 'Как вы работали вместе после этого?|How did you work together afterwards?|그 뒤로 어떻게 함께 일했나요?'],
    recall: 'Когда ты был уверен, что так делать нельзя, а кто-то считал иначе? Чем вы это решили: замером, прототипом, разговором?|When were you sure something was wrong while somebody thought otherwise? What settled it: a measurement, a prototype, a talk?|안 된다고 확신했는데 다른 의견이 있었던 때는? 측정, 시제품, 대화 중 무엇으로 풀었나요?',
  },
  {
    id: 'pushback', name: 'Не согласен с руководителем|Disagreeing with a manager|상사와 다른 의견',
    asks: ['Когда ты возразил руководителю?|When did you push back on your manager?|상사에게 반대 의견을 낸 적이 있나요?', 'Что ты делал, когда считал решение продукта неверным?|What did you do when you thought a product decision was wrong?|제품 결정이 틀렸다고 생각했을 때 어떻게 했나요?', 'Когда ты сказал «нет»?|When did you say no?|"안 됩니다"라고 말한 적은?'],
    checks: 'Говоришь ли ты вовремя и с данными, а после решения выполняешь его как своё.|Whether you speak up in time and with data, and then carry out the decision as your own.|제때 근거를 가지고 말하고, 결정된 뒤에는 자기 일처럼 실행하는지 봅니다.',
    trap: '«Я оказался прав». Хорошая история бывает и такой: решили не по-твоему, и ты помог.|“I turned out to be right.” A good story can also end with the other decision and you helping it succeed.|"결국 제가 맞았다". 다른 결정이 났지만 도운 이야기도 좋습니다.',
    next: ['Что бы ты сделал, если бы тебя не послушали?|What would you have done if nobody had listened?|아무도 듣지 않았다면 어떻게 했을까요?', 'Чем ты подтвердил свои слова?|How did you back up your words?|무엇으로 뒷받침했나요?'],
    recall: 'Когда тебя просили сделать быстро, а ты видел риск? Кому и какими словами ты это сказал?|When were you asked to be quick and you saw a risk? Whom did you tell, and in what words?|빨리 하라고 했지만 위험을 본 적은? 누구에게 어떤 말로 전했나요?',
  },
  {
    id: 'mistake', name: 'Моя ошибка|My mistake|나의 실수',
    asks: ['Расскажи о своей ошибке.|Tell me about a mistake you made.|본인의 실수를 말해 주세요.', 'Когда ты не выполнил обещание?|When did you miss a commitment?|약속을 지키지 못한 적은?', 'Когда ты потерял доверие и как вернул его?|When did you lose somebody’s trust, and how did you win it back?|신뢰를 잃었다가 되찾은 경험은?'],
    checks: 'Честно ли ты признаёшь ошибку и что изменил после неё.|Whether you admit the mistake honestly and what you changed after it.|실수를 솔직히 인정하는지, 그 뒤에 무엇을 바꿨는지 봅니다.',
    trap: 'Ошибка, которая на самом деле похвала: «слишком старался». Возьми настоящую, но уже исправленную.|A mistake that is really praise: “I worked too hard.” Take a real one that is already fixed.|사실은 자랑인 실수: "너무 열심히 했어요". 진짜이지만 이미 고친 실수를 고르세요.',
    next: ['Как ты об этом сообщил?|How did you tell people about it?|그 사실을 어떻게 알렸나요?', 'Что теперь не даёт этому повториться?|What prevents it from happening again?|지금은 무엇이 재발을 막나요?'],
    recall: 'После какого случая ты завёл себе новую привычку: проверку, тест, список, резервную копию?|After which event did you start a new habit: a check, a test, a list, a backup?|어떤 일을 겪고 확인, 테스트, 목록, 백업 같은 새 습관이 생겼나요?',
  },
  {
    id: 'deadline', name: 'Срок горит|A tight deadline|촉박한 마감',
    asks: ['Расскажи, как ты успел к очень короткому сроку.|Tell me about a very tight deadline.|아주 촉박한 마감을 맞춘 경험은?', 'Всё срочно. Что ты делаешь первым?|Everything is urgent. What do you do first?|모두 급합니다. 무엇부터 하나요?', 'Когда ты понял, что не успеваешь?|When did you realise you would not make it?|제때 못 끝낼 것을 언제 알았나요?'],
    checks: 'Умеешь ли ты резать объём и предупреждать заранее, а не работать ночами.|Whether you can cut the scope and warn people early instead of working at night.|밤샘이 아니라 범위를 줄이고 미리 알리는지 봅니다.',
    trap: 'Герой, который не спал три ночи. Интервьюер слышит плохое планирование.|The hero who did not sleep for three nights. The interviewer hears poor planning.|사흘 밤을 새운 영웅담. 면접관에게는 나쁜 계획으로 들립니다.',
    next: ['От чего ты отказался и почему?|What did you leave out, and why?|무엇을 뺐고 왜 뺐나요?', 'Кто решал, что важнее?|Who decided what was more important?|무엇이 더 중요한지 누가 정했나요?'],
    recall: 'Какой релиз или показ заказчику был назначен слишком рано? Что ты предложил отложить?|Which release or demo was planned too early? What did you suggest to postpone?|너무 이르게 잡힌 출시나 시연은? 무엇을 미루자고 했나요?',
  },
  {
    id: 'tradeoff', name: 'Трудный выбор|A hard trade-off|어려운 선택',
    asks: ['Расскажи о самом трудном техническом решении.|Tell me about your hardest technical decision.|가장 어려웠던 기술 결정을 말해 주세요.', 'Когда ты выбрал скорость вместо качества, или наоборот?|When did you choose speed over quality, or the other way round?|품질 대신 속도를, 또는 반대로 선택한 적은?', 'Когда ты отложил релиз ради качества?|When did you delay a release for quality?|품질 때문에 출시를 미룬 적은?'],
    checks: 'Видишь ли ты цену каждого варианта и для кого она.|Whether you see the price of every option and who pays it.|각 선택의 대가와 그 부담을 누가 지는지 보는지 확인합니다.',
    trap: '«Мы выбрали лучшее решение». Назови второй вариант и что вы потеряли, отказавшись от него.|“We chose the best solution.” Name the other option and what you lost by dropping it.|"최선을 골랐다". 다른 선택지와 그것을 버려 잃은 것을 말하세요.',
    next: ['При каких условиях ты выбрал бы другое?|Under which conditions would you choose the other one?|어떤 조건이면 다른 쪽을 골랐을까요?', 'Оказалось ли решение верным через полгода?|Was it still right half a year later?|반년 뒤에도 옳은 결정이었나요?'],
    recall: 'Где у тебя было два рабочих варианта: база, протокол, библиотека, переписать или починить?|Where did you have two options that both worked: a database, a protocol, a library, rewrite or repair?|데이터베이스, 프로토콜, 라이브러리, 재작성과 수정처럼 둘 다 가능했던 선택은?',
  },
  {
    id: 'ambiguity', name: 'Непонятная задача|An unclear task|모호한 과제',
    asks: ['Расскажи о задаче, где было непонятно, что делать.|Tell me about a time the goal was unclear.|목표가 불분명했던 경험은?', 'Что ты делаешь, когда требования неполные?|What do you do when requirements are incomplete?|요구사항이 부족하면 어떻게 하나요?', 'Как ты решал, не имея всех данных?|How did you decide without all the data?|자료가 부족할 때 어떻게 결정했나요?'],
    checks: 'Задаёшь ли ты верные вопросы и начинаешь с маленького шага, который можно отменить.|Whether you ask the right questions and start with a small step that can be undone.|올바른 질문을 하고 되돌릴 수 있는 작은 단계부터 시작하는지 봅니다.',
    trap: '«Я подождал, пока уточнят». Покажи, что ты сделал сам, чтобы стало ясно.|“I waited for the details.” Show what you did to make things clear.|"정해질 때까지 기다렸다". 명확하게 만들려고 한 일을 보여 주세요.',
    next: ['Какое твоё предположение оказалось неверным?|Which of your assumptions was wrong?|틀렸던 가정은 무엇인가요?', 'Как ты понял, что пора перестать выяснять и делать?|How did you know it was time to stop asking and start doing?|그만 묻고 시작할 때를 어떻게 알았나요?'],
    recall: 'Когда тебе дали одну фразу вместо задания? Кому ты написал первым и что спросил?|When did you get one sentence instead of a specification? Whom did you write to first and what did you ask?|명세 대신 한 문장만 받은 적은? 누구에게 먼저 무엇을 물었나요?',
  },
  {
    id: 'learning', name: 'Быстро научился новому|Learning something fast|빠르게 배운 경험',
    asks: ['Когда тебе пришлось быстро освоить новую технологию?|When did you have to learn a new technology quickly?|새 기술을 빨리 익혀야 했던 적은?', 'Чему ты научился за последний год?|What have you learned in the last year?|지난 1년 동안 무엇을 배웠나요?', 'Как ты входишь в чужой код?|How do you get into code you do not know?|모르는 코드를 어떻게 파악하나요?'],
    checks: 'Есть ли у тебя способ учиться и доводишь ли ты до работающего результата.|Whether you have a way of learning and take it to a working result.|배우는 방법이 있고 동작하는 결과까지 가는지 봅니다.',
    trap: 'Список курсов. Расскажи, что ты сделал новым знанием через неделю.|A list of courses. Tell what you did with the new knowledge a week later.|강의 목록. 일주일 뒤 그 지식으로 무엇을 했는지 말하세요.',
    next: ['Что было труднее всего понять?|What was the hardest part to understand?|가장 이해하기 어려웠던 것은?', 'Как ты проверил, что понял правильно?|How did you check that you had understood it?|제대로 이해했는지 어떻게 확인했나요?'],
    recall: 'С чем ты впервые столкнулся на работе и через сколько дней это уже работало у пользователей?|What did you meet for the first time at work, and after how many days was it running for users?|일하면서 처음 접한 것은? 며칠 만에 사용자에게 동작했나요?',
  },
  {
    id: 'feedback', name: 'Критика в мой адрес|Critical feedback|비판적인 피드백',
    asks: ['Какой самый неприятный отзыв ты получал?|What is the most painful feedback you have received?|가장 아팠던 피드백은?', 'Что бы твой руководитель посоветовал тебе улучшить?|What would your manager tell you to improve?|상사라면 무엇을 고치라고 할까요?', 'Когда ты сам дал трудный отзыв?|When did you give difficult feedback yourself?|직접 어려운 피드백을 준 적은?'],
    checks: 'Слышишь ли ты критику без обиды и видно ли изменение.|Whether you hear criticism without taking offence and the change is visible.|기분 상하지 않고 듣는지, 변화가 보이는지 확인합니다.',
    trap: 'Объяснять, почему критика была неверной. Скажи, что ты сделал на следующей неделе.|Explaining why the criticism was wrong. Say what you did the next week.|비판이 왜 틀렸는지 설명하는 것. 다음 주에 한 행동을 말하세요.',
    next: ['Как ты узнал, что стало лучше?|How did you know it got better?|나아졌다는 것을 어떻게 알았나요?', 'Кто сказал тебе об этом потом?|Who noticed it later?|나중에 누가 알아봤나요?'],
    recall: 'Какое замечание на ревью или встрече ты помнишь до сих пор? Что ты с тех пор делаешь иначе?|Which remark from a review or a meeting do you still remember? What have you done differently since?|리뷰나 회의에서 아직 기억나는 지적은? 그 뒤로 무엇을 다르게 하나요?',
  },
  {
    id: 'influence', name: 'Убедил без власти|Convincing without authority|권한 없이 설득하기',
    asks: ['Как ты убедил людей, которые тебе не подчиняются?|How did you convince people who do not report to you?|본인 소속이 아닌 사람들을 어떻게 설득했나요?', 'Расскажи о работе с другой командой.|Tell me about working with another team.|다른 팀과 일한 경험을 말해 주세요.', 'Когда твоё предложение приняли?|When was your proposal accepted?|제안이 받아들여진 적은?'],
    checks: 'Начинаешь ли ты с того, что важно другим, а не тебе.|Whether you start with what matters to them, not to you.|자신이 아니라 상대에게 중요한 것에서 시작하는지 봅니다.',
    trap: '«Я объяснил, и все согласились». Расскажи, кто был против и что изменило его мнение.|“I explained and everybody agreed.” Tell who was against it and what changed their mind.|"설명했더니 모두 동의했다". 누가 반대했고 무엇이 생각을 바꿨는지 말하세요.',
    next: ['Кто был против и почему?|Who was against it, and why?|누가 왜 반대했나요?', 'Что ты уступил?|What did you give up?|무엇을 양보했나요?'],
    recall: 'Когда тебе была нужна помощь другой команды или заказчика? Что ты им показал?|When did you need help from another team or a customer? What did you show them?|다른 팀이나 고객의 도움이 필요했던 때는? 무엇을 보여 줬나요?',
  },
  {
    id: 'initiative', name: 'Сделал больше, чем просили|More than you were asked|요청 이상으로 한 일',
    asks: ['Когда ты взялся за то, что не входило в твои обязанности?|When did you take on something outside your responsibilities?|맡은 일이 아닌 것을 한 적은?', 'Что ты улучшил сам, без задания?|What did you improve without being asked?|시키지 않았는데 개선한 것은?', 'Кому и как ты помог вырасти?|Whom did you help to grow, and how?|누구의 성장을 어떻게 도왔나요?'],
    checks: 'Видишь ли ты проблемы сам и выбираешь ли те, что важны людям.|Whether you see problems yourself and choose the ones that matter to people.|스스로 문제를 찾고 사람들에게 중요한 것을 고르는지 봅니다.',
    trap: 'Инициатива, о которой никто не просил и никто не заметил. Назови, кому стало лучше и насколько.|An initiative nobody needed and nobody noticed. Say who was better off and by how much.|아무도 필요로 하지 않은 일. 누가 얼마나 나아졌는지 말하세요.',
    next: ['Как ты нашёл на это время?|How did you find the time?|시간은 어떻게 냈나요?', 'Кто поддерживает это сейчас?|Who maintains it now?|지금은 누가 관리하나요?'],
    recall: 'Что ты автоматизировал, задокументировал или починил, потому что это раздражало всех?|What did you automate, document or repair because it annoyed everybody?|모두가 불편해해서 자동화하거나 문서로 남기거나 고친 것은?',
  },
]
export const themeInfo = (id: Theme) => THEME_INFO.find(theme => theme.id === id)!

export interface Prepared { id: string; name: string; ask: string; seconds: number; plan: string[]; trap: string }
/** Asked in nearly every interview, so they are written down word for word. */
export const PREPARED: Prepared[] = [
  {
    id: 'about-me', name: 'Рассказ о себе|About yourself|자기소개', ask: 'Расскажи о себе.|Tell me about yourself.|자기소개를 해 주세요.', seconds: 90,
    plan: ['Кто ты сейчас: роль, опыт, чем занимаешься.|Who you are now: role, experience, what you work on.|지금의 역할, 경력, 하는 일.', 'Один-два результата с числом, близкие к этой вакансии.|One or two results with a number, close to this job.|이 직무와 가까운 성과 한두 개를 숫자와 함께.', 'Почему ты здесь: чего хочешь дальше и почему именно эта роль.|Why you are here: what you want next and why this role.|왜 지원했는지: 다음 목표와 이 역할을 고른 이유.'],
    trap: 'Пересказ резюме с института. Начинай с сегодняшнего дня.|Retelling the CV from university on. Start with today.|대학 시절부터 이력서를 읊는 것. 현재부터 시작하세요.',
  },
  {
    id: 'why-company', name: 'Почему эта компания|Why this company|지원 동기', ask: 'Почему ты хочешь работать у нас?|Why do you want to work here?|왜 우리 회사인가요?', seconds: 60,
    plan: ['Что у них тебе действительно интересно: продукт, задача, статья их инженеров.|What really interests you there: the product, a problem, an article by their engineers.|제품, 과제, 기술 블로그 등 실제로 관심 있는 것.', 'Как это связано с тем, что ты уже делал.|How it connects with what you have done.|지금까지 한 일과의 연결.', 'Чему ты хочешь научиться и что принесёшь.|What you want to learn and what you will bring.|배우고 싶은 것과 기여할 것.'],
    trap: 'Ответ, который подходит любой компании. Проверь: если заменить название, фраза должна стать неправдой.|An answer that fits any company. Test it: with another name the sentence must become false.|어느 회사에나 맞는 답. 이름을 바꾸면 거짓이 되어야 합니다.',
  },
  {
    id: 'why-leaving', name: 'Почему уходишь|Why you are leaving|이직 사유', ask: 'Почему ты ищешь новую работу?|Why are you looking for a new job?|왜 이직하려고 하나요?', seconds: 40,
    plan: ['Что хорошего дала нынешняя работа.|What the current job has given you.|지금 회사에서 얻은 좋은 점.', 'Чего тебе хочется больше: масштаб, продукт, команда.|What you want more of: scale, product, team.|더 원하는 것: 규모, 제품, 팀.', 'Почему здесь это есть.|Why this place has it.|왜 이곳에 그것이 있는지.'],
    trap: 'Жаловаться на начальника. Говори о том, куда идёшь, а не от чего бежишь.|Complaining about your boss. Talk about where you are going, not what you run from.|상사 험담. 무엇에서 도망치는지가 아니라 어디로 가는지 말하세요.',
  },
  {
    id: 'weakness', name: 'Слабая сторона|Your weakness|약점', ask: 'Какая у тебя слабая сторона?|What is your weakness?|약점이 무엇인가요?', seconds: 45,
    plan: ['Настоящая слабость, которая не мешает главному в этой работе.|A real weakness that does not hurt the core of this job.|이 일의 핵심을 해치지 않는 진짜 약점.', 'Пример, когда она помешала.|An example of when it got in the way.|문제가 되었던 사례.', 'Что ты делаешь с ней сейчас и что уже изменилось.|What you do about it now and what has changed.|지금 하고 있는 노력과 달라진 점.'],
    trap: '«Я перфекционист». Это слышат каждый день и не верят.|“I am a perfectionist.” They hear it every day and do not believe it.|"완벽주의자입니다". 매일 듣는 답이라 믿지 않습니다.',
  },
  {
    id: 'questions-for-them', name: 'Мои вопросы к ним|Your questions for them|역질문', ask: 'Какие у тебя есть вопросы?|Do you have any questions for us?|궁금한 점이 있나요?', seconds: 60,
    plan: ['О работе: что я должен сделать за первые три месяца?|About the work: what should I achieve in the first three months?|업무: 첫 3개월 동안 무엇을 이뤄야 하나요?', 'О команде: как вы решаете технические споры? Как прошла последняя авария?|About the team: how do you settle technical disputes? How did the last outage go?|팀: 기술 논쟁은 어떻게 정하나요? 최근 장애는 어떻게 대응했나요?', 'О самом человеке: что вас здесь удерживает?|About the person: what keeps you here?|면접관: 이곳에 계속 있는 이유는?'],
    trap: 'Сказать «вопросов нет» или спросить то, что написано на главной странице.|Saying “no questions” or asking what is written on the front page.|"없습니다"라고 하거나 홈페이지에 있는 내용을 묻는 것.',
  },
]
