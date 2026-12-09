/*!
 * EduYoung 2027 — local demo consultation engine (shared by all five concepts)
 * --------------------------------------------------------------------------
 * A deterministic, rule-based stand-in for an AI service. It is NOT connected
 * to any model or server and sends nothing anywhere. Every concept must label
 * the experience as a demo (e.g. "데모 · 실제 AI가 아닌 예시 응답").
 *
 * What it does
 *   parse(text, profile)      → merges facts found in free Korean/English text
 *   respond(text, state)      → { profile, detected, changed, intents, ask, ready, notes[] }
 *   nextQuestion(profile)     → the most useful missing-information question
 *   buildPlan(profile)        → a personal itinerary (goal, options, comparison,
 *                               timeline, uncertainties, next steps)
 *   shareItems(state)         → items a student may choose to share with an adviser
 *   portal(plan)              → portal tasks: documents, comparison review, appointment
 *   store(ns)                 → localStorage persistence per concept
 *
 * Content rules baked in (from the brief): no real fees, entry requirements,
 * visa outcomes or adviser credentials. Figures are labelled 샘플 수치. Anything
 * personal or legal is routed to a human adviser.
 *
 * Usage: <script src="vendor/ey-engine.js"></script> → window.EYEngine
 * Do not edit the vendored copy inside a concept; wrap it in your own code.
 */
(function (root) {
  'use strict';

  // ---------------------------------------------------------------- labels
  var CITY = {
    melbourne: { ko: '멜버른', en: 'Melbourne', state: 'VIC' },
    sydney: { ko: '시드니', en: 'Sydney', state: 'NSW' },
    brisbane: { ko: '브리즈번', en: 'Brisbane', state: 'QLD' },
    goldcoast: { ko: '골드코스트', en: 'Gold Coast', state: 'QLD' },
    perth: { ko: '퍼스', en: 'Perth', state: 'WA' },
    adelaide: { ko: '애들레이드', en: 'Adelaide', state: 'SA' },
    hobart: { ko: '호바트', en: 'Hobart', state: 'TAS' },
    canberra: { ko: '캔버라', en: 'Canberra', state: 'ACT' },
    cairns: { ko: '케언즈', en: 'Cairns', state: 'QLD' },
    sunshinecoast: { ko: '선샤인코스트', en: 'Sunshine Coast', state: 'QLD' }
  };
  var FIELD = {
    accounting: { ko: '회계', en: 'Accounting', level: 'higher' },
    nursing: { ko: '간호', en: 'Nursing', level: 'higher' },
    secondary: { ko: '중·고등학교', en: 'Secondary school', level: 'school' },
    primary: { ko: '초등학교', en: 'Primary school', level: 'school' },
    english: { ko: '영어 과정', en: 'English', level: 'english' },
    it: { ko: 'IT', en: 'IT', level: 'higher' },
    business: { ko: '경영', en: 'Business', level: 'higher' },
    hospitality: { ko: '호스피탈리티·요리', en: 'Hospitality & Cookery', level: 'vet' },
    design: { ko: '디자인', en: 'Design', level: 'higher' },
    earlychildhood: { ko: '유아교육', en: 'Early childhood education', level: 'vet' },
    engineering: { ko: '공학', en: 'Engineering', level: 'higher' },
    socialwork: { ko: '사회복지', en: 'Social work', level: 'higher' }
  };
  var APPLICANT = {
    graduate: { ko: '대학 졸업자' },
    student: { ko: '학생' },
    highschool: { ko: '고등학생' },
    professional: { ko: '직장인' },
    parent: { ko: '학부모' }
  };
  var ENGLISH_LEVEL = { none: '영어 점수 없음', low: '기초', mid: '중급', high: '상급' };

  // ---------------------------------------------------------------- clock
  var api = {};
  api.today = function () { return api._today ? new Date(api._today) : new Date(); };
  api.setToday = function (iso) { api._today = iso; };

  function monthsBetween(a, b) { return (b.getFullYear() - a.getFullYear()) * 12 + (b.getMonth() - a.getMonth()); }
  function addMonths(y, m, delta) { var d = new Date(y, m - 1 + delta, 1); return { year: d.getFullYear(), month: d.getMonth() + 1 }; }
  function ym(o) { return o.year + '년 ' + o.month + '월'; }
  api.formatStart = function (s) { return s ? ym(s) : '미정'; };

  // ---------------------------------------------------------------- parsing
  var RX = {
    city: [
      ['goldcoast', /골드\s*코스트|골코|gold\s*coast/i],
      ['sunshinecoast', /선샤인\s*코스트|sunshine\s*coast/i],
      ['melbourne', /멜버른|멜번|멜본|melbourne/i],
      ['sydney', /시드니|sydney/i],
      ['brisbane', /브리즈번|브리즈베인|브리스번|brisbane/i],
      ['perth', /퍼스|perth/i],
      ['adelaide', /애들레이드|에들레이드|adelaide/i],
      ['hobart', /호바트|태즈매니아|타즈매니아|hobart|tasmania/i],
      ['canberra', /캔버라|canberra/i],
      ['cairns', /케언즈|cairns/i]
    ],
    field: [
      ['nursing', /간호|널싱|너싱|nursing|\bRN\b/i],
      ['accounting', /회계|어카운팅|accounting|\bCPA\b|세무/i],
      ['earlychildhood', /유아\s*교육|보육|차일드\s*케어|childcare|early\s*childhood/i],
      ['secondary', /중학|고등학교|(?:^|[^가-힣])(?:중|고)\s*[1-3](?!\d)|중고등|세컨더리|secondary|high\s*school|year\s*(7|8|9|10|11|12)\b|조기\s*유학/i],
      ['primary', /초등|primary\s*school|초\s*[1-6]학년/i],
      ['it', /\bIT\b|아이티|컴퓨터|프로그래밍|소프트웨어|개발자|데이터|사이버|computer|software|data\s*science/i],
      ['hospitality', /요리|쿠커리|셰프|cookery|chef|호스피탈리티|hospitality|호텔/i],
      ['design', /디자인|design/i],
      ['engineering', /공학|엔지니어|engineering/i],
      ['socialwork', /사회\s*복지|social\s*work/i],
      ['business', /경영|MBA|비즈니스|마케팅|business|marketing/i],
      ['english', /어학\s*연수|어학원|영어\s*(과정|공부|코스|만)|ELICOS|general\s*english|어학/i]
    ],
    parent: /학부모|부모(?!님)|우리\s*(아이|애|딸|아들)|자녀|딸(이|을|의|아이|\s)|아들(이|을|의|\s)|아이가|아이를|아이의|애가|child|my\s*(son|daughter|kid)/i,
    graduate: /졸업(했|생|자|하고|한|예정)|대졸|학사\s*(학위|졸업|있)|학부\s*졸업|전공했|graduat/i,
    professional: /직장|회사|경력|직장인|퇴사|일하고\s*있|근무/i,
    highschool: /고등학생|고3|고2|수능/i,
    student: /대학생|휴학|재학/i,
    englishPrep: /영어\s*(과정|준비|코스|먼저|부터)|어학\s*(과정|연수|먼저)|ELICOS|패스웨이|pathway|foundation|파운데이션/i,
    directEntry: /바로\s*(입학|진학|들어|시작)|직접\s*(입학|진학)|다이렉트|direct\s*entry/i,
    budget: /비용|학비|예산|돈|저렴|싸|비싸|장학|생활비|cost|fee|budget/i,
    visa: /비자|visa|영주권|이민|PR\b|체류/i,
    work: /알바|아르바이트|일\s*할\s*수|일도\s*하|일하면서|일을\s*하|파트\s*타임|part[\s-]*time|워홀|워킹\s*홀리데이/i,
    human: /상담사|사람(이랑|과|하고)|직접\s*상담|전화|통화|카톡|카카오|바로\s*상담|counsel|advis/i,
    accompany: /같이\s*(가|살|지내)|동반|함께\s*(가|살)|엄마도|아빠도|가디언|guardian/i,
    homestay: /홈스테이|homestay|기숙사|boarding/i,
    unsure: /모르겠|잘\s*몰라|아직\s*(모|안\s*정)|고민|막막|어디서부터/i
  };

  function parseStart(text, now) {
    var t = text.replace(/\s+/g, ' ');
    var month = null, year = null, m;
    var EN = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
    if ((m = t.match(/(1[0-2]|[1-9])\s*월/))) month = +m[1];
    else if ((m = t.match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*/i))) month = EN[m[1].toLowerCase()];
    else if (/상반기|봄\s*학기|1\s*학기|semester\s*1/i.test(t)) month = 2;
    else if (/하반기|가을\s*학기|2\s*학기|semester\s*2|중반/i.test(t)) month = 7;
    if ((m = t.match(/(20[2-3]\d)\s*년?/))) year = +m[1];
    else if ((m = t.match(/(?:^|[^\d])(2[6-9]|3[0-2])\s*년/))) year = 2000 + +m[1];
    else if (/내후년/.test(t)) year = now.getFullYear() + 2;
    else if (/내년|next\s*year/i.test(t)) year = now.getFullYear() + 1;
    else if (/올해|이번\s*년|this\s*year/i.test(t)) year = now.getFullYear();
    else if (month && /작년\s*(1[0-2]|[1-9])\s*월|지난\s*해\s*(1[0-2]|[1-9])\s*월|last\s*year/i.test(t)) year = now.getFullYear() - 1;
    if (!month && !year) {
      if (/최대한\s*빨리|빨리|당장|asap|곧/i.test(t)) return { asap: true };
      return null;
    }
    if (!month && year) {
      if (/초|초반|연초|상반기/.test(t)) return { year: year, month: 2 };
      if (/중반|여름|하반기/.test(t)) return { year: year, month: 7 };
      return { year: year, month: null };
    }
    if (!year) {
      var cm = now.getMonth() + 1;
      year = month > cm ? now.getFullYear() : now.getFullYear() + 1;
    }
    return { year: year, month: month };
  }

  function parseEnglish(text) {
    var m;
    if ((m = text.match(/(?:아이엘츠|ielts|아엘)[^0-9\n]{0,14}?([4-9](?:\.[05])?)(?![\d.]*\s*(?:월|년|살|세|주|개|번|회))/i))) return { test: 'IELTS', score: +m[1], level: +m[1] >= 7 ? 'high' : +m[1] >= 6 ? 'mid' : 'low' };
    if ((m = text.match(/(?:pte)\s*(?:은|는|점수(?:가|는)?)?\s*(\d{2})/i))) { var s = +m[1]; return { test: 'PTE', score: s, level: s >= 65 ? 'high' : s >= 50 ? 'mid' : 'low' }; }
    if ((m = text.match(/(?:토플|toefl)\s*(?:은|는|점수(?:가|는)?)?\s*(\d{2,3})/i))) { var t = +m[1]; return { test: 'TOEFL iBT', score: t, level: t >= 94 ? 'high' : t >= 79 ? 'mid' : 'low' }; }
    if (/점수\s*(는\s*)?(없|아직)|시험\s*(안|못)\s*봤|영어\s*점수\s*없/i.test(text)) return { test: null, score: null, level: 'none' };
    if (/영어(를|는|가)?\s*(잘\s*못|많이\s*부족|약|자신\s*없|초급|기초)/i.test(text)) return { test: null, score: null, level: 'low' };
    if (/영어(를|는|가)?\s*(중급|보통|어느\s*정도)/i.test(text)) return { test: null, score: null, level: 'mid' };
    if (/영어(를|는|가)?\s*(잘\s*해|유창|고급|자신\s*있)|원어민/i.test(text)) return { test: null, score: null, level: 'high' };
    return null;
  }

  function parseChild(text) {
    var m, out = {};
    if ((m = text.match(/(?:^|[^가-힣])(초|중|고)\s*([1-6])(?!\d)(?:\s*학년)?/))) {
      var stage = m[1], n = +m[2];
      if (!(stage !== '초' && n > 3)) {
        out.grade = { stage: stage, n: n, ko: (stage === '초' ? '초등학교 ' : stage === '중' ? '중학교 ' : '고등학교 ') + n + '학년' };
      }
    } else if ((m = text.match(/(중학교|고등학교|초등학교)\s*([1-6])\s*학년/))) {
      var st = m[1][0]; out.grade = { stage: st, n: +m[2], ko: m[1] + ' ' + m[2] + '학년' };
    } else if ((m = text.match(/year\s*(\d{1,2})/i))) {
      out.grade = { stage: 'AU', n: +m[1], ko: 'Year ' + m[1] };
    }
    if ((m = text.match(/(\d{1,2})\s*(살|세)/))) out.age = +m[1];
    return (out.grade || out.age) ? out : null;
  }

  function parsePriorDegree(text) {
    if (/(회계|경영|경제|무역|세무)(학)?(과|학과|전공)?\s*(을|를)?\s*(졸업|전공)|경영학과|경제학과|회계학과|상경/.test(text)) {
      if (/회계(학)?(과|전공)|회계학과/.test(text) && !/회계\s*전공(은|이)?\s*아니/.test(text)) return 'accounting';
      return 'business';
    }
    if (/회계\s*전공(은|이)?\s*아니|비\s*전공|전공(이|은)?\s*달라|전혀\s*다른\s*전공|문과|이과|공대|인문/.test(text)) return 'other';
    return null;
  }

  api.parse = function (text, prev) {
    var now = api.today();
    var p = clone(prev || {});
    var d = {};
    text = String(text || '');
    var i, r;
    var cities = RX.city.filter(function (c) { return c[1].test(text); }).map(function (c) { return c[0]; });
    if (cities.length === 1) d.city = cities[0];
    else if (cities.length > 1) { d.cityCandidates = cities; if (p.city && cities.indexOf(p.city) < 0) delete p.city; }
    for (i = 0; i < RX.field.length; i++) {
      r = RX.field[i];
      if (r[1].test(text)) {
        // "영어 과정 먼저" inside a nursing question is a comparison, not the field
        if (r[0] === 'english' && (d.field || p.field)) continue;
        if (r[0] === 'business' && /경영학과|경영\s*전공|경영학\s*(을|를)?\s*전공|경영학과를|상경/.test(text) && RX.field.some(function (x) { return x[0] !== 'business' && x[0] !== 'english' && x[1].test(text); })) continue;
        d.field = r[0]; break;
      }
    }
    if (RX.parent.test(text) && !/부모님(이|께서)?\s*(반대|걱정|지원)/.test(text)) d.applicant = 'parent';
    else if (RX.highschool.test(text)) d.applicant = 'highschool';
    else if (RX.professional.test(text)) d.applicant = 'professional';
    else if (RX.graduate.test(text)) d.applicant = 'graduate';
    else if (RX.student.test(text)) d.applicant = 'student';
    var s = parseStart(text, now); if (s) d.start = s;
    var e = parseEnglish(text); if (e) d.english = e;
    var c = parseChild(text); if (c) { d.child = c; if (!d.applicant && !p.applicant) d.applicant = 'parent'; if (!d.field && !p.field && c.grade) d.field = c.grade.stage === '초' ? 'primary' : 'secondary'; }
    var pd = parsePriorDegree(text); if (pd) { d.priorDegree = pd; if (!d.applicant && !p.applicant) d.applicant = 'graduate'; }
    if (RX.englishPrep.test(text) && RX.directEntry.test(text)) d.compare = ['englishPrep', 'directEntry'];
    else if (RX.englishPrep.test(text) && (d.field || p.field) && (d.field || p.field) !== 'english') d.compare = ['englishPrep', 'directEntry'];
    if (RX.budget.test(text)) d.budgetConcern = true;
    if (RX.accompany.test(text)) d.accompany = true;
    if (RX.homestay.test(text)) d.homestay = true;
    if (/혼자\s*(보내|가|지내)|홈스테이로/.test(text)) d.accompany = false;

    var changed = [];
    Object.keys(d).forEach(function (k) {
      if (JSON.stringify(p[k]) !== JSON.stringify(d[k])) {
        if (k === 'start' && d.start && p.start && d.start.month == null && p.start.month) { d.start.month = p.start.month; }
        p[k] = d[k]; changed.push(k);
      }
    });
    if (d.city) delete p.cityCandidates;
    if (p.field && FIELD[p.field].level === 'school' && !p.applicant) p.applicant = 'parent';
    var intents = [];
    if (RX.visa.test(text)) intents.push('visa');
    if (RX.work.test(text)) intents.push('work');
    if (RX.budget.test(text)) intents.push('cost');
    if (RX.human.test(text)) intents.push('human');
    if (RX.unsure.test(text)) intents.push('unsure');
    return { profile: p, detected: d, changed: changed, intents: intents };
  };

  // Apply a structured edit from a form control ("change an input").
  api.edit = function (profile, key, value) {
    var p = clone(profile || {});
    if (value === '' || value == null) { delete p[key]; return p; }
    if (key === 'start' && typeof value === 'string') { var a = value.split('-'); value = { year: +a[0], month: +a[1] }; }
    if (key === 'english' && typeof value === 'string') {
      var n = parseFloat(value);
      value = isNaN(n) ? { test: null, score: null, level: value } : { test: 'IELTS', score: n, level: n >= 7 ? 'high' : n >= 6 ? 'mid' : 'low' };
    }
    if (key === 'child' && typeof value === 'string') { value = parseChild(value) || { grade: { stage: '?', n: 0, ko: value } }; }
    p[key] = value;
    if (key === 'city') delete p.cityCandidates;
    if (key === 'field' && FIELD[value] && FIELD[value].level === 'school') p.applicant = 'parent';
    return p;
  };

  // ---------------------------------------------------------------- questions
  var Q = {
    field: { key: 'field', ko: '어떤 공부를 생각하고 있어요? 분야가 아직 넓어도 괜찮아요.', options: ['회계', '간호', 'IT', '경영', '영어 과정', '중·고등학교(자녀)', '아직 모르겠어요'] },
    city: { key: 'city', ko: '생각해 둔 도시가 있어요? 정하지 않았다면 생활 분위기부터 비교해 드릴게요.', options: ['멜버른', '시드니', '브리즈번', '골드코스트', '퍼스', '아직 미정'] },
    start: { key: 'start', ko: '언제쯤 시작하고 싶어요? 대략적인 시기만 알려 주셔도 준비 일정을 거꾸로 계산해 볼게요.', options: ['2027년 3월', '2027년 7월', '2028년 2월', '최대한 빨리'] },
    startChild: { key: 'start', ko: '자녀가 언제쯤 학교를 시작하면 좋을까요? 호주 학년은 보통 1월 말~2월 초에 시작해요(학교 확인 필요).', options: ['2027년 1~2월', '2027년 7월', '2028년 1~2월', '아직 미정'] },
    english: { key: 'english', ko: '현재 영어 점수가 있어요? 없으면 체감 수준만 알려 주셔도 돼요.', options: ['IELTS 5.5', 'IELTS 6.0', 'IELTS 6.5', 'IELTS 7.0 이상', '점수 없음'] },
    child: { key: 'child', ko: '자녀가 지금 몇 학년이에요? 학년에 따라 배정 학년과 학교 선택이 달라져요.', options: ['초등학교 6학년', '중학교 1학년', '중학교 2학년', '중학교 3학년', '고등학교 1학년'] },
    priorDegree: { key: 'priorDegree', ko: '학부 전공이 회계나 경영 쪽이에요? 전공에 따라 맞는 과정 종류가 달라져요.', options: ['회계 전공', '경영·경제 전공', '다른 전공'] },
    accompany: { key: 'accompany', ko: '자녀 혼자 지내나요, 아니면 부모님 한 분이 함께 지낼 계획이에요?', options: ['홈스테이로 혼자', '부모 동반', '아직 고민 중'] },
    applicant: { key: 'applicant', ko: '지금 어떤 상황인지 알려 주세요. 졸업생, 재학생, 직장인, 학부모 중 어디에 가까워요?', options: ['대학 졸업자', '대학생', '직장인', '학부모'] }
  };
  api.questions = Q;

  api.missing = function (p) {
    p = p || {};
    var out = [];
    var sk = p.skipped || {};
    if (!p.field) out.push('field');
    if (!p.city) out.push('city');
    if (!p.start || (!p.start.month && !p.start.asap)) out.push('start');
    var lvl = p.field && FIELD[p.field] ? FIELD[p.field].level : null;
    if (lvl === 'school') {
      if (!p.child) out.push('child');
      if (p.accompany == null) out.push('accompany');
    } else if (p.field) {
      if (!p.applicant && p.field !== 'nursing' && p.field !== 'english') out.push('applicant');
      if (p.field !== 'english' && !p.english) out.push('english');
      if (p.field === 'accounting' && !p.priorDegree && (p.applicant === 'graduate' || p.applicant === 'professional')) out.push('priorDegree');
    }
    return out.filter(function (k) { return !sk[k]; });
  };

  // Mark a question as deliberately skipped ("아직 미정") so it is not asked again;
  // the plan lists it under uncertainties instead.
  api.skip = function (profile, key) { var p = clone(profile || {}); p.skipped = p.skipped || {}; p.skipped[key] = true; return p; };
  api.isSkipOption = function (option) { return /^(아직 미정|아직 모르겠어요|아직 고민 중)$/.test(option); };

  // Essential = needed before a useful itinerary can be built.
  api.essentialMissing = function (p) {
    return api.missing(p).filter(function (k) { return k === 'field' || k === 'city' || k === 'start' || k === 'child'; });
  };

  api.nextQuestion = function (p) {
    var m = api.missing(p);
    if (!m.length) return null;
    var k = m[0];
    if (k === 'start' && p.field && FIELD[p.field] && FIELD[p.field].level === 'school') return Q.startChild;
    if (k === 'city' && p.cityCandidates && p.cityCandidates.length > 1) {
      var names = p.cityCandidates.map(function (c) { return CITY[c].ko; });
      return { key: 'city', ko: names.slice(0, -1).map(function (n) { return n + josa(n, '과', '와'); }).join(' ') + ' ' + names[names.length - 1] + ' 중에 고민 중이군요. 어느 도시로 먼저 여정표를 만들까요? 나중에 바꿔서 비교할 수 있어요.', options: names };
    }
    return Q[k] || null;
  };

  // Map a quick-reply option back to text the parser understands.
  api.optionToText = function (key, option) {
    var map = {
      '회계 전공': '회계학과 졸업', '경영·경제 전공': '경영학과 졸업', '다른 전공': '다른 전공',
      '홈스테이로 혼자': '홈스테이로 혼자 보내요', '부모 동반': '엄마도 같이 가요', '아직 고민 중': '아직 고민',
      '점수 없음': '영어 점수 없음', 'IELTS 7.0 이상': 'IELTS 7.0', '중·고등학교(자녀)': '자녀 중고등학교',
      '대학 졸업자': '대학 졸업했어요', '대학생': '대학생이에요', '직장인': '직장인이에요', '학부모': '학부모예요',
      '2027년 1~2월': '2027년 1월', '2028년 1~2월': '2028년 1월', '아직 미정': '', '아직 모르겠어요': ''
    };
    return map[option] != null ? map[option] : option;
  };

  // ---------------------------------------------------------------- respond
  // A complete conversational turn. Returns structured parts plus default text.
  api.respond = function (text, state) {
    state = state || {};
    var r = api.parse(text, state.profile);
    var p = r.profile;
    var notes = [];
    var understood = [];
    if (r.detected.applicant) understood.push(APPLICANT[r.detected.applicant].ko);
    if (r.detected.field) understood.push(FIELD[r.detected.field].ko);
    if (r.detected.city) understood.push(CITY[r.detected.city].ko);
    if (r.detected.start) understood.push(r.detected.start.asap ? '가능한 빨리 시작' : r.detected.start.month ? ym(r.detected.start) + ' 시작' : r.detected.start.year + '년 중 시작');
    if (r.detected.english) understood.push(engLabel(r.detected.english));
    if (r.detected.child) understood.push(r.detected.child.grade ? r.detected.child.grade.ko : '자녀 ' + r.detected.child.age + '세');
    if (r.detected.priorDegree) understood.push({ accounting: '회계 전공', business: '경영·경제 계열 전공', other: '비상경 전공' }[r.detected.priorDegree]);
    if (r.detected.compare) understood.push('영어 과정 먼저 vs 바로 입학 비교');
    if (r.detected.accompany === true) understood.push('부모 동반 희망');
    if (r.detected.accompany === false) understood.push('자녀 단독(홈스테이 등)');

    if (r.intents.indexOf('visa') > -1) notes.push({ type: 'route', ko: '비자 가능 여부나 조건은 이 데모가 판단하지 않아요. 질문을 기록해 두고, 상담을 요청하면 이민 담당 상담사가 직접 확인해요.' });
    if (r.intents.indexOf('work') > -1) notes.push({ type: 'route', ko: '학업 중 일할 수 있는 범위는 비자 조건에 따라 달라서 상담사가 최신 기준으로 안내해요. 질문으로 남겨 둘게요.' });
    if (r.intents.indexOf('cost') > -1) notes.push({ type: 'info', ko: '비용은 학교·과정·도시마다 차이가 커요. 여정표에는 비교용 샘플 수치만 보여 드리고, 실제 학비는 학교 확인 후 상담사가 알려 드려요.' });
    if (r.intents.indexOf('human') > -1) notes.push({ type: 'human', ko: '지금 바로 상담사와 이야기할 수도 있어요. 지금까지 나눈 내용 중 공유할 부분만 고르면 돼요.' });
    if (state.profile && state.profile.start && r.detected.start && JSON.stringify(state.profile.start) !== JSON.stringify(r.detected.start)) notes.push({ type: 'update', ko: '시작 시기를 바꿨어요. 준비 일정도 다시 계산했어요.' });

    var start = p.start && p.start.month ? p.start : null;
    if (start) {
      var mu = monthsBetween(api.today(), new Date(start.year, start.month - 1, 1));
      if (mu < 0) notes.push({ type: 'warn', ko: ym(start) + '은 이미 지났어요. 다음 입학 시기로 볼까요?' });
      else if (mu <= 4 && FIELD[p.field || 'business'].level !== 'english') notes.push({ type: 'warn', repeat: !!(state.profile && JSON.stringify(state.profile.start) === JSON.stringify(p.start) && state.profile.field === p.field), ko: ym(start) + '까지 약 ' + mu + '개월 남아 일정이 빠듯해요. 지원·서류·비자 준비 기간을 고려해 다음 입학 시기도 함께 비교할게요.' });
    }

    var essential = api.essentialMissing(p);
    var ask = api.nextQuestion(p);
    var ready = essential.length === 0;
    var questionsForAdviser = (state.questionsForAdviser || []).slice();
    if (r.intents.indexOf('visa') > -1 || r.intents.indexOf('work') > -1) questionsForAdviser.push(text);

    var lead;
    if (r.detected.cityCandidates) understood.push(r.detected.cityCandidates.map(function (c) { return CITY[c].ko; }).join('·') + ' 비교');
    if (!understood.length && (!r.intents.length || r.intents.indexOf('unsure') > -1)) lead = '아직 정하지 않은 게 많아도 괜찮아요. 몇 가지만 같이 정리해 볼게요.';
    else if (understood.length) lead = understood.join(' · ') + ' — 이렇게 이해했어요.';
    else lead = '좋은 질문이에요.';
    var textOut = lead;
    notes.forEach(function (n) { textOut += '\n' + n.ko; });
    if (ask) textOut += '\n' + ask.ko;
    else if (ready) textOut += '\n필요한 정보가 모였어요. 여정표를 열어 확인해 보세요.';

    return {
      profile: p, detected: r.detected, changed: r.changed, intents: r.intents,
      understood: understood, notes: notes, ask: ask, ready: ready,
      canDraft: !!p.field, // a partial itinerary can be shown with gaps marked
      questionsForAdviser: questionsForAdviser, text: textOut
    };
  };

  // ---------------------------------------------------------------- plan
  var SAMPLE = '샘플 수치 · 실제 학비 아님';
  var CHECK = '학교 확인 필요';

  function higherEdOptions(p) {
    var f = FIELD[p.field] || FIELD.business;
    var lvl = p.english ? p.english.level : null;
    var weak = !lvl || lvl === 'none' || lvl === 'low';
    var mid = lvl === 'mid';
    var opts = [];
    if (p.field === 'nursing') {
      opts.push({
        id: 'pathway', name: '영어 과정 → 간호학 학사', short: '영어 먼저',
        kind: 'pathway',
        duration: { ko: '영어 과정(진단 후 결정, 예: 10~30주) + 학사 과정', months: [39, 44] },
        steps: ['영어 수준 진단', '학교 연계 영어 과정(진학 영어) 수료', '간호학 학사 진학', '졸업 후 등록 요건 별도 확인'],
        pros: ['지금 점수로 시작할 수 있는 길', '현지 수업 방식에 먼저 적응', '연계 과정이면 영어 시험 재응시 부담이 줄 수 있음(' + CHECK + ')'],
        cons: ['전체 기간과 비용이 늘어남', '영어 과정 수료 기준·연계 조건은 학교마다 다름'],
        sampleCost: { ko: '영어 과정 주당 A$4xx~5xx + 학사 연간 A$3x,xxx~4x,xxx', note: SAMPLE },
        fit: weak || mid ? 'recommended' : 'possible'
      });
      opts.push({
        id: 'direct', name: '간호학 학사 바로 입학', short: '바로 입학',
        kind: 'direct',
        duration: { ko: '학사 과정만(일반적으로 3년 내외, ' + CHECK + ')', months: [36, 36] },
        steps: ['입학 영어 점수 충족', '학교 지원·오퍼', '간호학 학사 시작'],
        pros: ['가장 짧은 경로', '영어 과정 비용이 들지 않음'],
        cons: ['간호 과정은 영어 요건이 높은 편 — 정확한 점수는 ' + CHECK, '현지 수업 적응을 바로 해야 함'],
        sampleCost: { ko: '학사 연간 A$3x,xxx~4x,xxx', note: SAMPLE },
        fit: lvl === 'high' ? 'recommended' : weak ? 'stretch' : 'possible'
      });
      opts.push({
        id: 'diploma', name: '간호 디플로마 → 학사 연계', short: '디플로마 연계',
        kind: 'vet',
        duration: { ko: '디플로마 + 학사(학점 인정 범위에 따라 달라짐)', months: [30, 48] },
        steps: ['디플로마 과정 입학', '수료 후 학사 편입 지원', '학점 인정 범위 확인'],
        pros: ['입학 문턱이 상대적으로 낮을 수 있음(' + CHECK + ')', '실무 중심으로 시작'],
        cons: ['학사 연계·학점 인정은 학교마다 크게 다름', '전체 기간이 길어질 수 있음'],
        sampleCost: { ko: '디플로마 연간 A$1x,xxx~2x,xxx', note: SAMPLE },
        fit: 'alternative'
      });
      return opts;
    }
    var masterName = p.field === 'accounting' ? '회계 석사(전문회계 석사 계열)' : f.ko + ' 석사';
    var gdName = p.field === 'accounting' ? '회계 대학원 디플로마' : f.ko + ' 대학원 디플로마';
    if (p.applicant === 'graduate' || p.applicant === 'professional' || p.priorDegree) {
      opts.push({
        id: 'master', name: masterName, short: '석사',
        kind: 'master',
        duration: { ko: '일반적으로 1.5~2년(전공·학점 인정에 따라 달라짐, ' + CHECK + ')', months: [18, 24] },
        steps: ['학부 성적·졸업 서류 준비', '입학 영어 점수 충족', '석사 지원·오퍼', '과정 시작'],
        pros: p.field === 'accounting'
          ? ['비회계 전공자를 위한 과정이 많은 편', p.priorDegree === 'business' || p.priorDegree === 'accounting' ? '상경 계열 전공이면 학점 인정 가능성(' + CHECK + ')' : '전공 전환에 맞는 구조', '전문 회계 단체 인증 여부는 과정별 확인 가능']
          : ['학위 수준의 깊이', '졸업 후 선택지가 넓은 편'],
        cons: ['기간·비용이 가장 큼', '영어 요건 미달 시 영어 과정이 추가될 수 있음'],
        sampleCost: { ko: '연간 A$4x,xxx~5x,xxx', note: SAMPLE },
        fit: weak ? 'possible' : 'recommended'
      });
      opts.push({
        id: 'gradcert', name: gdName, short: '대학원 디플로마',
        kind: 'graddip',
        duration: { ko: '1년 내외(' + CHECK + ')', months: [6, 12] },
        steps: ['지원 서류 준비', '디플로마 시작', '석사 연계 여부 확인'],
        pros: ['짧고 집중적', '일부 학교는 석사 학점으로 연계(' + CHECK + ')'],
        cons: ['석사보다 학위 수준이 낮음', '연계 조건이 학교마다 다름'],
        sampleCost: { ko: '과정 전체 A$2x,xxx~3x,xxx', note: SAMPLE },
        fit: 'alternative'
      });
    } else {
      opts.push({
        id: 'bachelor', name: f.ko + ' 학사', short: '학사', kind: 'bachelor',
        duration: { ko: '일반적으로 3년 내외(' + CHECK + ')', months: [36, 36] },
        steps: ['고교·대학 성적 준비', '영어 점수 충족', '지원·오퍼', '과정 시작'],
        pros: ['학위 취득', '진로 선택지가 넓음'], cons: ['기간·비용이 큼'],
        sampleCost: { ko: '연간 A$3x,xxx~4x,xxx', note: SAMPLE }, fit: weak ? 'possible' : 'recommended'
      });
      opts.push({
        id: 'diploma', name: f.ko + ' 디플로마 → 학사 연계', short: '디플로마 연계', kind: 'vet',
        duration: { ko: '디플로마 1년 내외 + 학사(학점 인정에 따라)', months: [24, 42] },
        steps: ['디플로마 입학', '수료 후 학사 편입 지원'],
        pros: ['입학 문턱이 상대적으로 낮을 수 있음(' + CHECK + ')'], cons: ['연계 조건은 학교마다 다름'],
        sampleCost: { ko: '디플로마 연간 A$1x,xxx~2x,xxx', note: SAMPLE }, fit: 'alternative'
      });
    }
    if (weak || mid || (p.compare && p.compare.indexOf('englishPrep') > -1)) {
      opts.push({
        id: 'pathway', name: '영어 과정 → ' + opts[0].name + ' 연계', short: '영어 먼저', kind: 'pathway',
        duration: { ko: '영어 과정(진단 후 결정) + 본 과정', months: [opts[0].duration.months[0] + 3, opts[0].duration.months[1] + 8] },
        steps: ['영어 수준 진단', '연계 영어 과정 수료', opts[0].name + ' 진학'],
        pros: ['점수가 부족해도 시작 가능', '현지 학업 방식에 먼저 적응'], cons: ['전체 기간·비용 증가'],
        sampleCost: { ko: '영어 과정 주당 A$4xx~5xx 추가', note: SAMPLE }, fit: weak ? 'recommended' : 'possible'
      });
    }
    return opts;
  }

  function schoolOptions(p) {
    var accompany = p.accompany;
    return [
      {
        id: 'state', name: '공립학교 국제학생 프로그램', short: '공립', kind: 'state',
        duration: { ko: '학기(텀) 단위 등록, 기간은 가족 계획에 맞춤', months: [6, 36] },
        steps: ['학년·영어 수준 확인', '희망 지역 학교 목록 비교', '입학 신청', '숙소·보호 방식 확정'],
        pros: ['지역 학생과 같은 교실', '사립보다 학비 부담이 낮은 편(' + SAMPLE + ')'],
        cons: ['학교 배정·정원은 시기마다 다름', '학교별 국제학생 지원 수준 차이'],
        sampleCost: { ko: '연간 A$1x,xxx~2x,xxx', note: SAMPLE }, fit: 'recommended'
      },
      {
        id: 'independent', name: '사립학교(독립·가톨릭 계열)', short: '사립', kind: 'independent',
        duration: { ko: '학년 단위 등록이 일반적(' + CHECK + ')', months: [12, 36] },
        steps: ['학교 방문·온라인 설명회', '입학 신청·면담', '숙소·보호 방식 확정'],
        pros: ['학교별 특색(기숙사, 예체능 등) 선택 폭', '일부 학교는 국제학생 전담 지원'],
        cons: ['학비가 높은 편(' + SAMPLE + ')', '입학 절차·대기 기간이 학교마다 다름'],
        sampleCost: { ko: '연간 A$2x,xxx~4x,xxx', note: SAMPLE }, fit: 'alternative'
      },
      {
        id: 'living', name: accompany ? '부모 동반 거주' : '홈스테이(학교·기관 배정)', short: accompany ? '부모 동반' : '홈스테이', kind: 'living',
        duration: { ko: '학교 기간과 함께', months: [6, 36] },
        steps: accompany ? ['동반 가능 여부 상담사 확인', '거주지·통학 거리 비교', '생활 준비'] : ['홈스테이 배정 절차 확인', '보호·연락 체계 확인', '생활 규칙 안내'],
        pros: accompany ? ['아이 곁에서 적응을 도울 수 있음'] : ['영어 환경에 더 깊이 노출', '학교·기관이 관리하는 숙소'],
        cons: accompany ? ['부모 체류 조건은 상담사 확인 필요', '가족 생활비 증가'] : ['만 18세 미만은 숙소·보호 관련 요건이 있어 상담사 확인 필요'],
        sampleCost: { ko: accompany ? '가족 거주비 별도' : '홈스테이 주당 A$3xx~4xx', note: SAMPLE }, fit: 'living'
      }
    ];
  }

  function englishOptions(p) {
    return [
      { id: 'general', name: '일반 영어', short: '일반 영어', kind: 'english', duration: { ko: '주 단위 등록(예: 12~24주)', months: [3, 6] }, steps: ['레벨 테스트', '과정 시작', '중간 레벨 점검'], pros: ['생활 영어·적응에 집중', '시작일이 잦은 편'], cons: ['시험 점수 목표에는 별도 준비 필요'], sampleCost: { ko: '주당 A$3xx~4xx', note: SAMPLE }, fit: 'recommended' },
      { id: 'exam', name: '시험 대비(IELTS 등)', short: '시험 대비', kind: 'english', duration: { ko: '목표 점수에 따라(예: 10~20주)', months: [3, 5] }, steps: ['목표 점수 설정', '시험 대비 과정', '공인 시험 응시'], pros: ['진학·자격 목표가 분명할 때 효율적'], cons: ['레벨 기준이 있어 바로 시작 못 할 수 있음'], sampleCost: { ko: '주당 A$3xx~4xx', note: SAMPLE }, fit: 'possible' },
      { id: 'eap', name: '진학 영어(EAP) → 본 과정 연계', short: '진학 영어', kind: 'pathway', duration: { ko: '진단 후 결정', months: [3, 9] }, steps: ['진학할 학교 연계 과정 확인', 'EAP 수료', '본 과정 진학'], pros: ['진학 계획이 있다면 시험 부담을 줄일 수 있음(' + CHECK + ')'], cons: ['연계 학교로 선택이 좁아짐'], sampleCost: { ko: '주당 A$4xx~5xx', note: SAMPLE }, fit: 'alternative' }
    ];
  }

  function vetOptions(p) {
    var f = FIELD[p.field];
    return [
      { id: 'diploma', name: f.ko + ' 디플로마(직업교육)', short: '디플로마', kind: 'vet', duration: { ko: '1~2년(' + CHECK + ')', months: [12, 24] }, steps: ['과정·학교 비교', '지원·오퍼', '과정 시작', '현장 실습 여부 확인'], pros: ['실무 중심', '입학 문턱이 상대적으로 낮을 수 있음'], cons: ['과정 품질·실습 연계는 학교마다 차이'], sampleCost: { ko: '연간 A$1x,xxx~2x,xxx', note: SAMPLE }, fit: 'recommended' },
      { id: 'bachelor', name: f.ko + ' 학사', short: '학사', kind: 'bachelor', duration: { ko: '3년 내외(' + CHECK + ')', months: [36, 36] }, steps: ['영어 점수 충족', '지원·오퍼', '과정 시작'], pros: ['학위 취득'], cons: ['기간·비용이 큼'], sampleCost: { ko: '연간 A$3x,xxx~4x,xxx', note: SAMPLE }, fit: 'alternative' },
      { id: 'pathway', name: '영어 과정 → 디플로마', short: '영어 먼저', kind: 'pathway', duration: { ko: '영어 과정 + 디플로마', months: [15, 30] }, steps: ['영어 진단', '영어 과정', '디플로마 진학'], pros: ['점수 없이 시작 가능'], cons: ['기간 증가'], sampleCost: { ko: '영어 과정 주당 A$3xx~5xx 추가', note: SAMPLE }, fit: p.english && p.english.level === 'high' ? 'possible' : 'possible' }
    ];
  }

  function timeline(p, level) {
    var now = api.today();
    var start = p.start && p.start.month ? p.start : null;
    if (!start && p.start && p.start.asap) start = addMonths(now.getFullYear(), now.getMonth() + 1, 4);
    if (!start) return { start: null, monthsUntil: null, tight: false, milestones: [], alternatives: [] };
    var mu = monthsBetween(now, new Date(start.year, start.month - 1, 1));
    var plan;
    if (level === 'school') {
      plan = [
        [-6, '학교 유형·지역 비교', '공립/사립, 통학 거리, 국제학생 지원'],
        [-5, '자녀 서류 준비', '최근 성적표·재학증명서 영문본, 여권'],
        [-4, '입학 신청', '학교별 접수 시기와 정원 ' + CHECK],
        [-3, '숙소·보호 방식 확정', '홈스테이 또는 부모 동반 — 요건은 상담사 확인'],
        [-2, '비자 준비', '조건·서류는 이민 담당 상담사와 확인'],
        [-1, '출국·생활 준비', '교복, 학용품, 항공, 보험'],
        [0, '입학·적응', '오리엔테이션, 첫 주 점검']
      ];
    } else if (level === 'english') {
      plan = [
        [-3, '목표와 기간 정하기', '생활 영어인지 진학 준비인지'],
        [-2, '어학원 비교·등록', '시작일은 대개 자주 열림(' + CHECK + ')'],
        [-1, '비자·숙소·항공', '조건은 상담사 확인'],
        [0, '레벨 테스트·수업 시작', '']
      ];
    } else {
      plan = [
        [-8, '과정·학교 비교', '여정표의 선택지를 좁히기'],
        [-7, '영어 점수 준비', p.english && p.english.level === 'high' ? '점수 유효기간 확인' : '시험 일정 또는 연계 영어 과정 확인'],
        [-6, '서류 준비', '졸업·성적 증명 영문본, 여권, CV'],
        [-5, '입학 지원', '학교별 마감과 처리 기간 ' + CHECK],
        [-3, '오퍼 수락·등록 확인서(CoE)', '보증금·서류는 학교 안내 기준'],
        [-2, '학생비자 신청', '조건·처리 기간은 개인별로 달라 이민 담당 확인'],
        [-1, '출국 준비', '숙소, 항공, 유학생 보험(OSHC)'],
        [0, '오리엔테이션·개강', '']
      ];
    }
    var milestones = plan.map(function (row) {
      var at = addMonths(start.year, start.month, row[0]);
      var monthsFromNow = monthsBetween(now, new Date(at.year, at.month - 1, 1));
      return { offset: row[0], at: at, label: ym(at), title: row[1], note: row[2], overdue: monthsFromNow < 0, thisMonth: monthsFromNow === 0 };
    });
    var lead = level === 'school' ? 5 : level === 'english' ? 2 : 6;
    var tight = mu < lead;
    var alternatives = [];
    if (tight && level !== 'english') {
      var candidates = level === 'school' ? [1, 4, 7, 10] : [2, 3, 7];
      for (var y = start.year; y <= start.year + 1 && alternatives.length < 2; y++) {
        candidates.forEach(function (m) {
          if (alternatives.length >= 2) return;
          var mm = monthsBetween(now, new Date(y, m - 1, 1));
          if (mm >= lead && !(y === start.year && m === start.month)) alternatives.push({ year: y, month: m, label: ym({ year: y, month: m }), monthsUntil: mm });
        });
      }
    }
    return { start: start, startLabel: ym(start), monthsUntil: mu, tight: tight, lead: lead, milestones: milestones, alternatives: alternatives, note: '일반적인 준비 순서예요. 실제 일정은 학교와 개인 상황에 따라 달라요.' };
  }

  api.buildPlan = function (p) {
    p = clone(p || {});
    var f = p.field ? FIELD[p.field] : null;
    var level = f ? f.level : 'higher';
    var city = p.city ? CITY[p.city] : null;
    var options = !f ? [] : level === 'school' ? schoolOptions(p) : level === 'english' ? englishOptions(p) : level === 'vet' ? vetOptions(p) : higherEdOptions(p);
    var tl = timeline(p, level);

    // recommended first, then possible, then the rest — keep living option last
    var rank = { recommended: 0, possible: 1, stretch: 2, alternative: 3, living: 9 };
    options.sort(function (a, b) { return (rank[a.fit] != null ? rank[a.fit] : 5) - (rank[b.fit] != null ? rank[b.fit] : 5); });

    var who = level === 'school' ? (p.child && p.child.grade ? p.child.grade.ko + ' 자녀' : '자녀') : (p.applicant ? APPLICANT[p.applicant].ko : '');
    var goalKo = [
      city ? city.ko + '에서' : '도시 미정 ·',
      f ? (level === 'school' ? f.ko + ' 유학' : f.ko + ' 공부') : '분야 미정',
      p.start && p.start.asap ? '· 가능한 빨리 시작 희망' : tl.start ? '· ' + ym(tl.start) + ' 시작 희망' : '· 시작 시기 미정'
    ].join(' ');

    var dims;
    if (level === 'school') {
      dims = [
        { key: 'duration', ko: '등록 단위' },
        { key: 'fitNote', ko: '이런 가족에게' },
        { key: 'sampleCost', ko: '샘플 비용' },
        { key: 'watch', ko: '확인할 점' }
      ];
    } else {
      dims = [
        { key: 'duration', ko: '기간' },
        { key: 'earliest', ko: '가장 빠른 시작' },
        { key: 'english', ko: '영어 조건' },
        { key: 'sampleCost', ko: '샘플 비용' },
        { key: 'watch', ko: '확인할 점' }
      ];
    }
    var comparison = options.filter(function (o) { return o.kind !== 'living'; }).map(function (o) {
      var earliest = '—';
      if (tl.start) {
        if (o.kind === 'pathway') earliest = '영어 과정은 ' + ym(addMonths(tl.start.year, tl.start.month, tl.tight ? 0 : -3)) + '부터 가능할 수 있음';
        else earliest = tl.tight ? ym(tl.start) + '은 빠듯함 → ' + (tl.alternatives[0] ? tl.alternatives[0].label : '다음 입학 시기') + ' 검토' : ym(tl.start) + ' 지원 가능성 검토';
      }
      var eng = o.kind === 'pathway' ? '연계 과정 수료로 대체 가능성(' + CHECK + ')' : o.kind === 'state' || o.kind === 'independent' ? '학교별 영어 지원' : '입학 점수 충족 필요(' + CHECK + ')';
      return {
        id: o.id, name: o.name, short: o.short, fit: o.fit,
        duration: o.duration.ko, earliest: earliest, english: eng,
        sampleCost: o.sampleCost.ko + ' (' + o.sampleCost.note + ')',
        fitNote: o.pros[0], watch: o.cons[0]
      };
    });

    var uncertainties = [];
    uncertainties.push({ ko: '학비와 생활비 — 여정표의 금액은 비교용 샘플이에요.', who: 'school' });
    if (level !== 'school' && level !== 'english') uncertainties.push({ ko: '과정별 입학 영어 점수와 학업 요건', who: 'school' });
    if (tl.start) uncertainties.push({ ko: ym(tl.start) + ' 입학 가능 여부와 지원 마감', who: 'school' });
    uncertainties.push({ ko: '비자 조건과 처리 기간 — 개인 상황에 따라 달라서 이민 담당 상담사가 확인해요.', who: 'migration' });
    if (level === 'school') uncertainties.push({ ko: '만 18세 미만 학생의 숙소·보호 요건과 부모 동반 가능 여부', who: 'migration' });
    if (p.field === 'nursing') uncertainties.push({ ko: '졸업 후 간호사 등록 요건은 별도 기관 기준이라 상담에서 확인해요.', who: 'adviser' });
    if (p.field === 'accounting') uncertainties.push({ ko: '전문 회계 단체 인증 여부는 과정별로 확인해요.', who: 'school' });
    api.missing(p).concat(Object.keys(p.skipped || {})).forEach(function (k) {
      var m = { field: '공부할 분야를 아직 정하지 않았어요.', city: '도시를 정하지 않아 학교 목록은 넓게 잡았어요.', start: '시작 시기를 정하지 않아 준비 일정을 계산하지 못했어요.', english: '영어 점수를 몰라 영어 과정 필요 여부가 불확실해요.', child: '자녀 학년을 몰라 배정 학년을 확인하지 못했어요.', accompany: '부모 동반 여부에 따라 숙소·비자 준비가 달라져요.', priorDegree: '학부 전공에 따라 학점 인정 여부가 달라져요.', applicant: '현재 상황(졸업·재학·직장)에 따라 맞는 과정이 달라져요.' }[k];
      if (m) uncertainties.push({ ko: m, who: 'student', missing: k });
    });

    var nextSteps = [];
    if (level === 'school') {
      nextSteps.push({ ko: '자녀 최근 성적표와 재학증명서 영문본 준비', owner: 'student' });
      nextSteps.push({ ko: '공립·사립 중 가족에게 맞는 방향 정하기', owner: 'student' });
      nextSteps.push({ ko: (city ? city.ko + ' ' : '') + '학교 후보 목록과 통학 거리 비교', owner: 'adviser' });
      nextSteps.push({ ko: '숙소·보호 방식과 비자 조건 확인', owner: 'adviser' });
    } else {
      if (!p.english || p.english.level !== 'high') nextSteps.push({ ko: '영어 시험 일정 확인 또는 레벨 진단 받기', owner: 'student' });
      nextSteps.push({ ko: '졸업·성적 증명서 영문본 준비', owner: 'student' });
      nextSteps.push({ ko: (city ? city.ko + ' ' : '') + '학교별 입학 요건·마감 확인', owner: 'adviser' });
      if (tl.tight) nextSteps.push({ ko: ym(tl.start) + '이 어렵다면 ' + (tl.alternatives[0] ? tl.alternatives[0].label : '다음 입학') + ' 기준 일정 비교', owner: 'adviser' });
      nextSteps.push({ ko: '비자 조건 상담(이민 담당)', owner: 'adviser' });
    }

    var feel = feelings(p, level);

    return {
      id: 'plan-' + hash(JSON.stringify(p)),
      createdAt: api.today().toISOString(),
      demo: true,
      disclaimer: '데모 여정표예요. 금액은 샘플 수치이고, 입학·비자 요건은 학교와 상담사가 확인해요.',
      profile: p,
      who: who,
      goal: { ko: goalKo, field: f ? f.ko : null, city: city ? city.ko : null, start: tl.start ? ym(tl.start) : null, applicant: p.applicant ? APPLICANT[p.applicant].ko : null },
      complete: api.essentialMissing(p).length === 0,
      missing: api.missing(p),
      options: options,
      comparison: { dimensions: dims, rows: comparison },
      timeline: tl,
      uncertainties: uncertainties,
      nextSteps: nextSteps,
      life: feel
    };
  };

  // "What might it feel like" — neutral, non-claiming lived-experience prompts.
  function feelings(p, level) {
    var c = p.city;
    var cityLine = {
      melbourne: '트램으로 수업 가는 아침, 하루에도 날씨가 몇 번씩 바뀌는 도시',
      sydney: '바다와 도심이 가까운 도시, 출퇴근 인파 속의 첫 학기',
      brisbane: '강을 따라 걷는 저녁, 대부분의 날이 따뜻한 도시',
      goldcoast: '해변이 생활권 안에 있는 도시, 아이의 등굣길이 짧은 동네',
      perth: '여유로운 속도, 한국과 시차가 가장 적은 편인 도시(서머타임 기간 제외)',
      adelaide: '도심이 작아 걸어서 다니기 좋은 도시',
      hobart: '산과 항구가 가까운 조용한 도시',
      canberra: '계획도시의 넓은 공원과 조용한 캠퍼스'
    }[c] || '아직 도시를 정하지 않았다면, 생활 속도부터 비교해 보세요';
    var weeks = level === 'school'
      ? ['첫 주: 교복과 시간표, 낯선 영어 억양에 익숙해지기', '첫 학기: 친구 한두 명, 방과 후 활동 하나', '학년 말: 혼자 버스 타고 등교하기']
      : level === 'english'
        ? ['첫 주: 레벨 테스트와 반 배정, 세계 각국에서 온 반 친구들', '한 달 뒤: 장보기와 은행 업무는 영어로 혼자', '과정 끝: 다음 계획을 영어로 상담받기']
        : ['첫 주: 오리엔테이션, 학생증, 교통카드, 첫 장보기', '첫 과제: 인용 방식과 토론식 수업에 적응하기', '첫 학기 말: 스터디 그룹과 생활 리듬이 생기는 시기'];
    return { city: cityLine, moments: weeks, note: '분위기를 상상하기 위한 묘사예요. 실제 경험은 사람마다 달라요.' };
  }

  // ---------------------------------------------------------------- handover
  api.shareItems = function (state) {
    state = state || {};
    var p = state.profile || {};
    var plan = state.plan;
    var items = [];
    if (plan) items.push({ key: 'goal', label: '목표', value: plan.goal.ko, def: true });
    if (p.applicant) items.push({ key: 'applicant', label: '현재 상황', value: APPLICANT[p.applicant].ko, def: true });
    if (p.field) items.push({ key: 'field', label: '분야', value: FIELD[p.field].ko, def: true });
    if (p.city) items.push({ key: 'city', label: '도시', value: CITY[p.city].ko, def: true });
    if (p.start) items.push({ key: 'start', label: '시작 희망 시기', value: p.start.asap ? '가능한 빨리' : p.start.month ? ym(p.start) : p.start.year + '년', def: true });
    if (p.english) items.push({ key: 'english', label: '영어', value: engLabel(p.english), def: true });
    if (p.child) items.push({ key: 'child', label: '자녀 학년', value: p.child.grade ? p.child.grade.ko : p.child.age + '세', def: true });
    if (p.accompany != null) items.push({ key: 'accompany', label: '거주 방식', value: p.accompany ? '부모 동반 희망' : '자녀 단독(홈스테이 등)', def: true });
    if (p.priorDegree) items.push({ key: 'priorDegree', label: '학부 전공', value: { accounting: '회계', business: '경영·경제 계열', other: '비상경 계열' }[p.priorDegree], def: true });
    if (plan) items.push({ key: 'plan', label: '여정표(선택지·비교·일정)', value: plan.options.length + '개 선택지', def: true });
    if (state.questionsForAdviser && state.questionsForAdviser.length) items.push({ key: 'questions', label: '상담사에게 남긴 질문', value: state.questionsForAdviser.length + '개', def: true });
    if (state.messages && state.messages.length) items.push({ key: 'chat', label: '대화 기록 전체', value: state.messages.length + '개 메시지', def: false });
    return items;
  };

  api.whatHappensNext = function (channel) {
    var ch = { kakao: '카카오톡', phone: '전화', email: '이메일', video: '화상' }[channel] || '선택한 방법';
    return [
      { ko: '상담사는 체크한 항목만 볼 수 있어요. 체크하지 않은 내용은 공유되지 않아요.' },
      { ko: '담당 상담사가 여정표를 먼저 읽고, ' + ch + roJosa(ch) + ' 연락할 시간을 제안해요.' },
      { ko: '첫 상담에서는 여정표의 확인 필요 항목부터 함께 정리해요. 상담과 학교 지원은 무료예요.' },
      { ko: '등록하면 같은 여정표가 학생 포털로 이어져요.' }
    ];
  };
  api.DEMO_NOTICE = '데모라서 실제로 전송되지 않아요. 상담사가 이 내용을 받지 않았어요.';

  // ---------------------------------------------------------------- portal
  api.portal = function (plan) {
    plan = plan || api.buildPlan({});
    var p = plan.profile || {};
    var lvl = p.field && FIELD[p.field] ? FIELD[p.field].level : 'higher';
    var docs;
    if (lvl === 'school') {
      docs = [
        { id: 'passport', ko: '자녀 여권 사본', status: 'done' },
        { id: 'report', ko: '최근 2년 성적표(영문)', status: 'todo', why: '학년 배정과 입학 심사에 쓰여요' },
        { id: 'enrol', ko: '재학증명서(영문)', status: 'todo' },
        { id: 'immun', ko: '예방접종 기록(학교 요청 시)', status: 'optional' },
        { id: 'guardian', ko: '숙소·보호 관련 서류', status: 'waiting', why: '상담사가 방식 확정 후 안내해요' }
      ];
    } else {
      docs = [
        { id: 'passport', ko: '여권 사본', status: 'done' },
        { id: 'degree', ko: p.applicant === 'graduate' || p.applicant === 'professional' ? '학위·졸업증명서(영문)' : '최종 학교 성적·졸업 서류(영문)', status: 'review', why: '상담사가 검토 중이에요' },
        { id: 'transcript', ko: '성적증명서(영문)', status: 'todo', why: '학교 지원에 필요해요' },
        { id: 'english', ko: p.english && p.english.score ? '영어 성적표(' + engLabel(p.english) + ')' : '영어 성적표', status: p.english && p.english.score ? 'todo' : 'blocked', why: p.english && p.english.score ? '성적표 원본 업로드' : '시험 응시 또는 연계 영어 과정 결정 후' },
        { id: 'cv', ko: 'CV(경력이 있다면)', status: p.applicant === 'professional' || p.applicant === 'graduate' ? 'todo' : 'optional' }
      ];
    }
    var outstanding = docs.filter(function (d) { return d.status === 'todo' || d.status === 'blocked'; });
    var tl = plan.timeline || {};
    var nextMilestone = (tl.milestones || []).filter(function (m) { return !m.overdue; })[0] || null;
    return {
      planId: plan.id,
      goal: plan.goal,
      documents: docs,
      outstanding: outstanding,
      comparisonReview: { ko: '선택지 비교 검토', rows: plan.comparison.rows, decided: null },
      appointment: { status: 'proposed', ko: '첫 상담 시간 제안', slots: demoSlots(), note: '데모 시간이에요. 실제 예약이 아니에요.' },
      nextMilestone: nextMilestone,
      messages: [{ from: 'adviser', ko: '공유해 주신 여정표 잘 봤어요. 확인 필요 항목부터 같이 정리해요.', demo: true }]
    };
  };

  function demoSlots() {
    var now = api.today();
    var out = [];
    var d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    var hours = [10, 14, 19];
    while (out.length < 6) {
      d.setDate(d.getDate() + 1);
      var day = d.getDay();
      if (day === 0 || day === 6) continue;
      var h = hours[out.length % 3];
      out.push({ iso: new Date(d.getFullYear(), d.getMonth(), d.getDate(), h).toISOString(), ko: (d.getMonth() + 1) + '월 ' + d.getDate() + '일(' + '일월화수목금토'[day] + ') ' + (h < 12 ? '오전 ' + h : '오후 ' + (h - 12)) + '시 · 한국 시간 기준' });
    }
    return out;
  }
  api.demoSlots = demoSlots;

  // ---------------------------------------------------------------- storage
  api.store = function (ns) {
    var key = 'ey27:' + (ns || 'default');
    return {
      key: key,
      load: function () { try { return JSON.parse(localStorage.getItem(key)) || {}; } catch (e) { return {}; } },
      save: function (state) { try { localStorage.setItem(key, JSON.stringify(state)); } catch (e) {} return state; },
      patch: function (part) { var s = this.load(); Object.keys(part).forEach(function (k) { s[k] = part[k]; }); return this.save(s); },
      clear: function () { try { localStorage.removeItem(key); } catch (e) {} }
    };
  };

  // ---------------------------------------------------------------- fixtures
  api.scenarios = [
    { id: 'accounting-melbourne', label: '회계 · 멜버른 · 3월', text: '경영학과 졸업했는데 멜버른에서 회계 공부하고 싶어요. 3월에 시작할 수 있을까요?', expect: { applicant: 'graduate', field: 'accounting', city: 'melbourne', startMonth: 3 } },
    { id: 'parent-goldcoast', label: '학부모 · 골드코스트 · 중학생', text: '중학교 2학년 딸이 골드코스트에서 학교 다니는 걸 알아보고 있어요.', expect: { applicant: 'parent', field: 'secondary', city: 'goldcoast' } },
    { id: 'nursing-brisbane', label: '간호 · 브리즈번 · 영어 먼저 vs 바로 입학', text: '브리즈번에서 간호학 공부하고 싶은데 영어 과정을 먼저 할지 바로 입학할지 고민이에요. 아이엘츠는 6.0이에요.', expect: { field: 'nursing', city: 'brisbane', compare: true } }
  ];

  api.labels = { CITY: CITY, FIELD: FIELD, APPLICANT: APPLICANT, ENGLISH_LEVEL: ENGLISH_LEVEL };
  api.version = '2027.1.1';

  // ---------------------------------------------------------------- utils
  function josa(word, withBatchim, without) {
    var c = word.charCodeAt(word.length - 1);
    if (c < 0xAC00 || c > 0xD7A3) return without;
    return (c - 0xAC00) % 28 ? withBatchim : without;
  }
  api.josa = josa;
  function roJosa(word) { var c = word.charCodeAt(word.length - 1); if (c < 0xAC00 || c > 0xD7A3) return '으로'; var b = (c - 0xAC00) % 28; return b === 0 || b === 8 ? '로' : '으로'; }
  api.roJosa = roJosa;
  function engLabel(e) { if (!e) return ''; if (e.score != null) return e.test + ' ' + (e.test === 'IELTS' ? Number(e.score).toFixed(1) : e.score); return ENGLISH_LEVEL[e.level]; }
  api.engLabel = engLabel;
  function clone(o) { return o == null ? o : JSON.parse(JSON.stringify(o)); }
  function hash(s) { var h = 0; for (var i = 0; i < s.length; i++) { h = (h * 31 + s.charCodeAt(i)) | 0; } return (h >>> 0).toString(36); }

  root.EYEngine = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
