document.addEventListener('DOMContentLoaded', async function () {
  var CATEGORY_LABELS = {
    development: 'Разработка',
    design: 'Дизайн',
    language: 'Языки'
  };

  var SUGGESTED_SKILLS = [
    'HTML', 'CSS', 'JavaScript', 'React', 'Python', 'Django', 'SQL', 'Git',
    'Алгоритмы', 'Figma', 'UX/UI', 'Прототипы', 'Брендинг', 'Illustrator',
    'English', 'Speaking', 'Deutsch', 'Грамматика'
  ];

  var USE_API = false;
  var apiState = null;

  function getCookie(name) {
    var match = document.cookie.match(new RegExp('(^|; )' + name + '=([^;]*)'));
    return match ? decodeURIComponent(match[2]) : '';
  }

  async function detectBackend() {
    if (window.location.protocol !== 'http:' && window.location.protocol !== 'https:') return;
    if (window.location.hostname.indexOf('github.io') !== -1) return;
    try {
      var res = await fetch('/api/bootstrap/', { credentials: 'same-origin' });
      if (!res.ok) return;
      var data = await res.json();
      if (data && data.backend === 'django') {
        USE_API = true;
        apiState = data;
      }
    } catch (e) {
      USE_API = false;
    }
  }

  async function apiPost(url, payload) {
    var res = await fetch(url, {
      method: 'POST',
      credentials: 'same-origin',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRFToken': getCookie('csrftoken')
      },
      body: JSON.stringify(payload || {})
    });
    var data = {};
    try {
      data = await res.json();
    } catch (e) {
      data = {};
    }
    if (!res.ok) {
      throw new Error(data.error || 'Ошибка сервера.');
    }
    if (data && data.backend === 'django') {
      apiState = data;
    }
    return data;
  }

  function sha256(str) {
    function rightRotate(value, amount) {
      return (value >>> amount) | (value << (32 - amount));
    }
    var mathPow = Math.pow;
    var maxWord = mathPow(2, 32);
    var result = '';
    var words = [];
    var ascii = unescape(encodeURIComponent(str));
    var asciiBitLength = ascii.length * 8;
    var hash = [];
    var k = [];
    var primeCounter = 0;
    var isComposite = {};
    for (var candidate = 2; primeCounter < 64; candidate++) {
      if (!isComposite[candidate]) {
        for (var i = 0; i < 313; i += candidate) isComposite[i] = candidate;
        hash[primeCounter] = (mathPow(candidate, 0.5) * maxWord) | 0;
        k[primeCounter++] = (mathPow(candidate, 1 / 3) * maxWord) | 0;
      }
    }
    ascii += '\x80';
    while (ascii.length % 64 - 56) ascii += '\x00';
    for (i = 0; i < ascii.length; i++) {
      var j = ascii.charCodeAt(i);
      words[i >> 2] |= j << ((3 - i) % 4) * 8;
    }
    words[words.length] = (asciiBitLength / maxWord) | 0;
    words[words.length] = asciiBitLength;
    for (j = 0; j < words.length;) {
      var w = words.slice(j, j += 16);
      var oldHash = hash.slice(0);
      for (i = 0; i < 64; i++) {
        var w15 = w[i - 15];
        var w2 = w[i - 2];
        var a = hash[0];
        var e = hash[4];
        var temp1 = hash[7] +
          (rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25)) +
          ((e & hash[5]) ^ ((~e) & hash[6])) +
          k[i] +
          (w[i] = (i < 16) ? w[i] : (
            w[i - 16] +
            (rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3)) +
            w[i - 7] +
            (rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10))
          ) | 0);
        var temp2 = (rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22)) +
          ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));
        hash = [(temp1 + temp2) | 0].concat(hash);
        hash[4] = (hash[4] + temp1) | 0;
        hash.pop();
      }
      for (i = 0; i < 8; i++) hash[i] = (hash[i] + oldHash[i]) | 0;
    }
    for (i = 0; i < 8; i++) {
      for (j = 3; j + 1; j--) {
        var b = (hash[i] >> (j * 8)) & 255;
        result += ((b < 16) ? '0' : '') + b.toString(16);
      }
    }
    return result;
  }

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatPrice(value) {
    var num = parseInt(String(value).replace(/\D/g, ''), 10);
    if (!num) return '0';
    return num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  }

  function formatUrl(url) {
    var raw = String(url || '').trim();
    if (!raw) return '';
    if (/^https?:\/\//i.test(raw)) return raw;
    return 'https://' + raw;
  }

  function displayHost(url) {
    return String(url || '').replace(/^https?:\/\//i, '').replace(/\/$/, '');
  }

  function makeInitials(firstName, lastName, fallback) {
    var a = String(firstName || '').trim().charAt(0);
    var b = String(lastName || '').trim().charAt(0);
    var res = (a + b).toUpperCase();
    return res || fallback || 'MM';
  }

  function read(key, fallback) {
    try {
      var value = localStorage.getItem(key);
      return value ? JSON.parse(value) : fallback;
    } catch (e) {
      return fallback;
    }
  }

  function save(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
  }

  var SEED_MENTORS = {
    anna: {
      id: 'anna', firstName: 'Анна', lastName: 'Крылова', name: 'Анна Крылова', initials: 'АК',
      role: 'Frontend-разработчик', category: 'development',
      cardDescription: 'Помогу собрать первое портфолио и разобраться с основами веб-разработки.',
      description: 'Помогаю начинающим уверенно разобраться в веб-разработке и собрать первое портфолио.',
      skills: ['HTML', 'CSS', 'JavaScript', 'React', 'Git'],
      education: 'МГТУ им. Н. Э. Баумана, информационные системы и технологии, 2018.',
      experience: ['Frontend-разработчик в продуктовой IT-команде — 4 года.', 'Наставник на учебной программе по веб-разработке — 2 года.'],
      portfolio: 'https://github.com/anna-web', github: 'https://github.com/anna-web', extraLink: '',
      certificates: ['Meta Front-End Developer Certificate'],
      offers: [
        { id: 'pkg-anna-1', title: 'Индивидуальное занятие по HTML, CSS и JavaScript', duration: '60 мин', price: 15000 },
        { id: 'pkg-anna-2', title: 'Код-ревью учебного проекта и план развития', duration: '90 мин', price: 22000 }
      ],
      price: '15 000', baseRating: 4.9, baseReviewsCount: 16, published: true
    },
    mikhail: {
      id: 'mikhail', firstName: 'Михаил', lastName: 'Лебедев', name: 'Михаил Лебедев', initials: 'МЛ',
      role: 'UX/UI дизайнер', category: 'design',
      cardDescription: 'Научу превращать идеи в понятные интерфейсы и собирать дизайн-кейсы.',
      description: 'Помогаю разбираться в интерфейсах, Figma и создавать понятные учебные кейсы.',
      skills: ['Figma', 'UX', 'UI', 'Прототипы'],
      education: 'Казахская академия искусств, дизайн среды, 2017.',
      experience: ['UX/UI дизайнер в digital-студии — 5 лет.', 'Провёл более 40 разборов учебных портфолио.'],
      portfolio: 'https://behance.net/mikhaildesign', github: '', extraLink: '',
      certificates: ['Google UX Design Professional Certificate'],
      offers: [{ id: 'pkg-mikhail-1', title: 'Разбор портфолио и улучшение учебного кейса в Figma', duration: '60 мин', price: 20000 }],
      price: '20 000', baseRating: 5.0, baseReviewsCount: 23, published: true
    },
    elena: {
      id: 'elena', firstName: 'Елена', lastName: 'Соколова', name: 'Елена Соколова', initials: 'ЕС',
      role: 'Преподаватель английского', category: 'language',
      cardDescription: 'Практика разговорного английского для учёбы, путешествий и работы.',
      description: 'Провожу занятия по разговорному английскому в спокойном темпе и с практикой.',
      skills: ['English', 'Speaking', 'B2–C1', 'Грамматика'],
      education: 'КазУМОиМЯ, преподаватель английского языка, 2016.',
      experience: ['Преподаватель английского языка — 8 лет.', 'Подготовка к собеседованиям и международным экзаменам.'],
      portfolio: 'https://linkedin.com/in/elena-english', github: '', extraLink: '',
      certificates: ['CELTA Cambridge English', 'IELTS 8.5'],
      offers: [{ id: 'pkg-elena-1', title: 'Разговорный английский для учёбы, путешествий и работы', duration: '60 мин', price: 12000 }],
      price: '12 000', baseRating: 4.8, baseReviewsCount: 31, published: true
    },
    danil: {
      id: 'danil', firstName: 'Данил', lastName: 'Исаев', name: 'Данил Исаев', initials: 'ДИ',
      role: 'Python-разработчик', category: 'development',
      cardDescription: 'Подскажу, как писать чистый код и подготовить первые учебные проекты.',
      description: 'Помогу разобраться в Python, алгоритмах и подготовить первые учебные проекты.',
      skills: ['Python', 'Алгоритмы', 'Git', 'Django'],
      education: 'КБТУ, информационные системы, 2019.',
      experience: ['Python-разработчик в IT-компании — 4 года.', 'Ментор начинающих разработчиков.'],
      portfolio: 'https://github.com/danil-python', github: 'https://github.com/danil-python', extraLink: '',
      certificates: [],
      offers: [{ id: 'pkg-danil-1', title: 'Практическое занятие по Python и основам алгоритмов', duration: '60 мин', price: 18000 }],
      price: '18 000', baseRating: 4.9, baseReviewsCount: 12, published: true
    },
    olga: {
      id: 'olga', firstName: 'Ольга', lastName: 'Громова', name: 'Ольга Громова', initials: 'ОГ',
      role: 'Графический дизайнер', category: 'design',
      cardDescription: 'Помогу освоить базу графического дизайна и подготовить первые работы.',
      description: 'Помогаю освоить основы графического дизайна и подготовить первые работы в портфолио.',
      skills: ['Брендинг', 'Illustrator', 'Композиция'],
      education: 'КазНАИ им. Жургенова, графический дизайн, 2018.',
      experience: ['Графический дизайнер — 6 лет.', 'Создание визуальных систем для малого бизнеса.'],
      portfolio: 'https://behance.net/olga-graphics', github: '', extraLink: '',
      certificates: [],
      offers: [{ id: 'pkg-olga-1', title: 'Основы графического дизайна и работа в Illustrator', duration: '60 мин', price: 14000 }],
      price: '14 000', baseRating: 4.7, baseReviewsCount: 9, published: true
    },
    roman: {
      id: 'roman', firstName: 'Роман', lastName: 'Титов', name: 'Роман Титов', initials: 'РТ',
      role: 'Преподаватель немецкого', category: 'language',
      cardDescription: 'Объясняю грамматику простыми словами и помогаю говорить без страха.',
      description: 'Объясняю немецкую грамматику простыми словами и помогаю говорить без страха.',
      skills: ['Deutsch', 'A1–B1', 'Грамматика'],
      education: 'КазУМОиМЯ, немецкий язык, 2015.',
      experience: ['Преподаватель немецкого языка — 9 лет.', 'Автор разговорного клуба для начинающих.'],
      portfolio: 'https://roman-deutsch.example', github: '', extraLink: '',
      certificates: ['Goethe-Zertifikat C2'],
      offers: [{ id: 'pkg-roman-1', title: 'Индивидуальное занятие по немецкому языку для уровней A1–B1', duration: '60 мин', price: 11000 }],
      price: '11 000', baseRating: 4.9, baseReviewsCount: 16, published: true
    }
  };

  function buildSeedUsers() {
    return [
      { id: 'u-student', firstName: 'Максим', lastName: 'Сергеев', email: 'maxim@example.ru', passwordHash: sha256('123456'), role: 'student', preferredCategory: 'all', interests: 'Веб-разработка, английский', about: 'Хочу получить практические знания и собрать сильное портфолио.', registered: '12 сентября 2026', blocked: false },
      { id: 'u-mentor-anna', firstName: 'Анна', lastName: 'Крылова', email: 'anna@example.ru', passwordHash: sha256('123456'), role: 'mentor', mentorId: 'anna', preferredCategory: 'all', interests: 'Преподавание frontend', about: 'Помогаю начинающим разработчикам.', registered: '01 сентября 2026', blocked: false },
      { id: 'u-admin', firstName: 'Алия', lastName: 'Нурланова', email: 'admin@mentormatch.ru', passwordHash: sha256('admin123'), role: 'admin', preferredCategory: 'all', interests: 'Модерация платформы', about: 'Администратор платформы MentorMatch.', registered: '01 сентября 2026', blocked: false }
    ];
  }

  function buildSeedChats() {
    return {
      anna: { id: 'anna', mentorId: 'anna', studentName: 'Максим Сергеев', messages: [{ sender: 'mentor', text: 'Здравствуйте! Чем я могу помочь?', time: '10:15' }, { sender: 'student', text: 'Хочу начать обучение и узнать условия занятия.', time: '10:18' }] },
      mikhail: { id: 'mikhail', mentorId: 'mikhail', studentName: 'Дарья Павлова', messages: [{ sender: 'student', text: 'Здравствуйте! Можно получить разбор портфолио?', time: 'Вчера' }, { sender: 'mentor', text: 'Да, присылайте ссылку на работы.', time: 'Вчера' }] }
    };
  }

  function buildSeedOrders() {
    return [
      { id: 'seed-1', mentor: 'anna', mentorName: 'Анна Крылова', student: 'Максим Сергеев', description: 'Основы JavaScript: переменные, функции и работа с DOM.', price: '15 000', status: 'В процессе', createdAt: '22.11.2026', fromOffer: false },
      { id: 'seed-2', mentor: 'elena', mentorName: 'Елена Соколова', student: 'Максим Сергеев', description: 'Разговорный английский для подготовки к собеседованию.', price: '30 000', status: 'Завершён', createdAt: '18.11.2026', fromOffer: false },
      { id: 'seed-3', mentor: 'mikhail', mentorName: 'Михаил Лебедев', student: 'Максим Сергеев', description: 'Разбор портфолио и улучшение учебного кейса в Figma.', price: '20 000', status: 'Отменён', createdAt: '10.11.2026', fromOffer: false }
    ];
  }

  function buildSeedReviews() {
    return [
      { id: 'review-1', mentor: 'anna', author: 'Иван П.', rating: 5, text: 'Анна помогла разобрать JavaScript с самых основ. После занятий стало намного понятнее, как устроен код.', createdAt: '19.11.2026', hidden: false },
      { id: 'review-2', mentor: 'anna', author: 'Мария К.', rating: 5, text: 'Понравился спокойный темп и много практики. Собрала свой первый лендинг.', createdAt: '14.11.2026', hidden: false },
      { id: 'review-3', mentor: 'mikhail', author: 'Дарья П.', rating: 5, text: 'Получился понятный план, как улучшить портфолио.', createdAt: '12.11.2026', hidden: false }
    ];
  }

  function normalizeChats(rawChats) {
    if (!rawChats || typeof rawChats !== 'object') return buildSeedChats();
    var normalized = {};
    Object.keys(rawChats).forEach(function (key) {
      var val = rawChats[key];
      if (Array.isArray(val)) {
        normalized[key] = { id: key, mentorId: key, studentName: key === 'mikhail' ? 'Дарья Павлова' : 'Максим Сергеев', messages: val };
      } else if (val && typeof val === 'object') {
        normalized[key] = { id: val.id || key, mentorId: val.mentorId || key, studentName: val.studentName || 'Максим Сергеев', messages: Array.isArray(val.messages) ? val.messages : [] };
      }
    });
    return Object.keys(normalized).length ? normalized : buildSeedChats();
  }

  function ensureLocalInitialized() {
    if (localStorage.getItem('mmInitV2') === 'true') return;
    if (!localStorage.getItem('mmUsers')) save('mmUsers', buildSeedUsers());
    if (!localStorage.getItem('mmMentors')) save('mmMentors', SEED_MENTORS);
    if (!localStorage.getItem('mmCurrentUserId')) localStorage.setItem('mmCurrentUserId', 'u-student');
    if (!localStorage.getItem('mmLoggedIn')) localStorage.setItem('mmLoggedIn', 'true');
    if (!localStorage.getItem('mentorMatchRole')) localStorage.setItem('mentorMatchRole', 'student');
    if (!localStorage.getItem('mmOrders')) save('mmOrders', buildSeedOrders());
    if (!localStorage.getItem('mmReviews')) save('mmReviews', buildSeedReviews());
    if (!localStorage.getItem('mmOffers')) save('mmOffers', []);
    if (!localStorage.getItem('mmPaymentNotices')) save('mmPaymentNotices', []);
    if (!localStorage.getItem('mmComplaints')) save('mmComplaints', []);
    if (!localStorage.getItem('mmBlockedMentors')) save('mmBlockedMentors', []);
    save('mmChats', normalizeChats(read('mmChats', null)));
    localStorage.setItem('mmInitV2', 'true');
  }

  function resetLocalDemoData() {
    [
      'mmUsers', 'mmMentors', 'mmCurrentUserId', 'mmLoggedIn', 'mentorMatchRole',
      'mmOrders', 'mmReviews', 'mmOffers', 'mmPaymentNotices', 'mmComplaints',
      'mmBlockedMentors', 'mmChats', 'mmMentorInfo', 'mmUser',
      'mentorMatchSelectedMentor', 'mmNotifications', 'mmInitV2'
    ].forEach(function (k) { localStorage.removeItem(k); });
    ensureLocalInitialized();
  }

  await detectBackend();
  if (!USE_API) ensureLocalInitialized();

  // Unified getters (API mode vs localStorage fallback)
  function getUsers() {
    return USE_API ? (apiState.users || []) : read('mmUsers', buildSeedUsers());
  }

  function isLoggedIn() {
    return USE_API ? Boolean(apiState.loggedIn) : localStorage.getItem('mmLoggedIn') !== 'false';
  }

  function getUser() {
    if (USE_API) {
      return apiState.currentUser || { id: '0', firstName: 'Гость', lastName: '', email: '', role: 'student', preferredCategory: 'all', interests: '', about: '', registered: '' };
    }
    var users = getUsers();
    var currentId = localStorage.getItem('mmCurrentUserId');
    return users.find(function (u) { return u.id === currentId; }) || users[0];
  }

  function getRole() {
    if (USE_API) return apiState.activeRole || 'student';
    return localStorage.getItem('mentorMatchRole') || getUser().role || 'student';
  }

  function getMentors() {
    return USE_API ? (apiState.mentors || {}) : read('mmMentors', SEED_MENTORS);
  }

  function getBlocked() {
    return USE_API ? (apiState.blockedMentors || []) : read('mmBlockedMentors', []);
  }

  function getChats() {
    return USE_API ? (apiState.chats || {}) : normalizeChats(read('mmChats', null));
  }

  function getOffers() {
    return USE_API ? (apiState.offers || []) : read('mmOffers', []);
  }

  function getPaymentNotices() {
    return USE_API ? (apiState.paymentNotices || []) : read('mmPaymentNotices', []);
  }

  function getOrders() {
    return USE_API ? (apiState.orders || []) : read('mmOrders', buildSeedOrders());
  }

  function getReviews() {
    return USE_API ? (apiState.reviews || []) : read('mmReviews', buildSeedReviews());
  }

  function getComplaints() {
    return USE_API ? (apiState.complaints || []) : read('mmComplaints', []);
  }

  function getFullName(user) {
    return ((user.firstName || '') + ' ' + (user.lastName || '')).trim();
  }

  function getUserMentorId(user) {
    if (user.mentorId) return user.mentorId;
    return 'mentor-' + user.id;
  }

  function getOrBuildDraftMentorForUser(user) {
    var mentorsMap = getMentors();
    var mId = getUserMentorId(user);
    if (mentorsMap[mId]) return mentorsMap[mId];
    return {
      id: mId,
      firstName: user.firstName,
      lastName: user.lastName,
      name: getFullName(user),
      initials: makeInitials(user.firstName, user.lastName),
      role: 'Ментор',
      category: 'development',
      cardDescription: '',
      description: '',
      skills: ['HTML', 'CSS', 'JavaScript'],
      education: '',
      experience: [],
      portfolio: '',
      github: '',
      extraLink: '',
      certificates: [],
      offers: [],
      price: '15 000',
      baseRating: 5.0,
      baseReviewsCount: 0,
      published: false
    };
  }

  function getMentorStats(mentorId, mentor) {
    if (USE_API && typeof mentor.reviewsCount === 'number' && mentor.rating) {
      var visible = getReviews().filter(function (r) { return r.mentor === mentorId && !r.hidden; });
      return { rating: String(mentor.rating), count: mentor.reviewsCount, visibleReviews: visible };
    }
    var allReviews = getReviews().filter(function (r) { return r.mentor === mentorId && !r.hidden; });
    var seedReviews = getReviews().filter(function (r) {
      return r.mentor === mentorId && (r.id === 'review-1' || r.id === 'review-2' || r.id === 'review-3');
    });
    var extraReviews = allReviews.filter(function (r) {
      return r.id !== 'review-1' && r.id !== 'review-2' && r.id !== 'review-3';
    });
    var baseCount = typeof mentor.baseReviewsCount === 'number' ? mentor.baseReviewsCount : 0;
    var baseRating = typeof mentor.baseRating === 'number' ? mentor.baseRating : 5.0;
    var visibleSeedCount = seedReviews.filter(function (r) { return !r.hidden; }).length;
    var totalCount = baseCount + visibleSeedCount + extraReviews.length;
    var avg = baseRating;
    if (totalCount > 0 && extraReviews.length > 0) {
      var prevSum = (baseCount + visibleSeedCount) * baseRating;
      var extraSum = extraReviews.reduce(function (acc, r) { return acc + Number(r.rating || 5); }, 0);
      avg = (prevSum + extraSum) / totalCount;
    } else if (totalCount === 0) {
      avg = 5.0;
    }
    return { rating: avg.toFixed(1), count: totalCount, visibleReviews: allReviews };
  }

  function addNotice(text, targetSelector) {
    var notice = document.querySelector(targetSelector || '#page-notice');
    if (!notice) return;
    notice.textContent = text;
    notice.classList.add('show');
    clearTimeout(notice._hideTimer);
    notice._hideTimer = setTimeout(function () { notice.classList.remove('show'); }, 4000);
  }

  function setActiveNavigation() {
    var page = document.body.dataset.page;
    var nav = document.querySelector('.main-nav');
    var existingAdmin = nav ? nav.querySelector('[data-page="admin"]') : null;
    if (nav && getRole() === 'admin' && !existingAdmin) {
      var adminLink = document.createElement('a');
      adminLink.href = 'admin.html';
      adminLink.dataset.page = 'admin';
      adminLink.textContent = 'Админ-панель';
      nav.appendChild(adminLink);
    } else if (existingAdmin && getRole() !== 'admin') {
      existingAdmin.remove();
    }
    document.querySelectorAll('.main-nav a').forEach(function (link) {
      link.classList.toggle('active', link.dataset.page === page);
    });
  }

  function setupHeader() {
    var actions = document.querySelector('.header-actions');
    if (!actions) return;
    var page = document.body.dataset.page;

    if (page === 'login' || page === 'register') {
      return;
    }

    if (isLoggedIn()) {
      var user = getUser();
      var role = getRole();
      var roleLabel = role === 'mentor' ? 'Ментор' : role === 'admin' ? 'Админ' : 'Ученик';
      actions.innerHTML =
        '<a class="user-pill" href="' + (role === 'admin' ? 'admin.html' : 'profile.html') + '" title="Открыть кабинет">' +
        '<span class="user-pill-name">' + escapeHtml(user.firstName) + '</span>' +
        '<span class="role-badge role-' + escapeHtml(role) + '">· ' + roleLabel + '</span>' +
        '</a>' +
        '<a class="btn btn-outline btn-small" data-logout href="login.html">Выйти</a>';
    } else {
      actions.innerHTML =
        '<a class="btn btn-outline btn-small" href="login.html">Войти</a>' +
        '<a class="btn btn-small btn-primary" href="register.html">Регистрация</a>';
    }

    document.querySelectorAll('[data-logout]').forEach(function (button) {
      button.addEventListener('click', async function (event) {
        event.preventDefault();
        if (USE_API) {
          await apiPost('/api/auth/logout/', {});
        } else {
          localStorage.setItem('mmLoggedIn', 'false');
        }
        window.location.href = 'login.html';
      });
    });
  }

  function inferCategoryFromInterests(interestsText) {
    var t = String(interestsText || '').toLowerCase();
    if (!t) return null;
    if (/python|js|javascript|html|css|react|веб|разработ|програм|backend|frontend/.test(t)) return 'development';
    if (/дизайн|figma|ux|ui|график|иллюстр|брендинг/.test(t)) return 'design';
    if (/англ|english|немец|deutsch|язык|speaking/.test(t)) return 'language';
    return null;
  }

  function renderCatalogCards() {
    var grid = document.querySelector('.mentor-grid');
    if (!grid) return;
    var mentorsMap = getMentors();
    var blocked = getBlocked();
    var list = Object.keys(mentorsMap)
      .map(function (id) { return mentorsMap[id]; })
      .filter(function (m) { return m && m.published !== false && !m.blocked && blocked.indexOf(m.id) === -1; });

    grid.innerHTML = list.map(function (mentor) {
      var stats = getMentorStats(mentor.id, mentor);
      var skillsHtml = (mentor.skills || []).slice(0, 4).map(function (skill) {
        return '<span class="tag">' + escapeHtml(skill) + '</span>';
      }).join('');
      var shortDesc = mentor.cardDescription || mentor.description || 'Индивидуальное обучение с ментором.';
      if (shortDesc.length > 130) shortDesc = shortDesc.slice(0, 127) + '...';
      var reviewWord = stats.count % 10 === 1 && stats.count % 100 !== 11 ? 'отзыв' :
        (stats.count % 10 >= 2 && stats.count % 10 <= 4 && (stats.count % 100 < 10 || stats.count % 100 >= 20)) ? 'отзыва' : 'отзывов';
      var lowestPrice = mentor.offers && mentor.offers.length
        ? Math.min.apply(null, mentor.offers.map(function (o) { return Number(String(o.price).replace(/\D/g, '')) || 0; }))
        : Number(String(mentor.price || '').replace(/\D/g, ''));
      var priceBadge = lowestPrice ? '<span class="card-price">от ' + formatPrice(lowestPrice) + ' ₸</span>' : '';

      return '<article class="mentor-card" data-mentor="' + escapeHtml(mentor.id) + '" data-category="' + escapeHtml(mentor.category || 'development') + '">' +
        '<div class="card-top-row">' +
          '<div class="avatar">' + escapeHtml(mentor.initials || makeInitials(mentor.firstName, mentor.lastName)) + '</div>' +
          '<span class="category-chip">' + escapeHtml(CATEGORY_LABELS[mentor.category] || 'Менторство') + '</span>' +
        '</div>' +
        '<h3 class="card-name">' + escapeHtml(mentor.name) + '</h3>' +
        '<div class="card-role">' + escapeHtml(mentor.role) + '</div>' +
        '<div class="tags">' + skillsHtml + '</div>' +
        '<p class="card-description">' + escapeHtml(shortDesc) + '</p>' +
        '<div class="card-meta">' +
          '<span class="rating">★ ' + escapeHtml(stats.rating) + ' · ' + stats.count + ' ' + reviewWord + '</span>' +
          priceBadge +
        '</div>' +
        '<div class="card-footer">' +
          '<a class="btn btn-small btn-primary" href="mentor.html?mentor=' + encodeURIComponent(mentor.id) + '">Посмотреть профиль</a>' +
          '<a class="btn btn-small btn-outline" href="chat.html?mentor=' + encodeURIComponent(mentor.id) + '">Написать</a>' +
        '</div>' +
      '</article>';
    }).join('');
  }

  function setupCatalog() {
    var search = document.querySelector('#mentor-search');
    var grid = document.querySelector('.mentor-grid');
    if (!grid) return;

    renderCatalogCards();

    var cards = document.querySelectorAll('.mentor-card');
    var filters = document.querySelectorAll('.filter');
    var empty = document.querySelector('.empty-message');
    var countLabel = document.querySelector('#catalog-count');
    var autoNotice = document.querySelector('#catalog-auto-notice');
    var currentFilter = 'all';

    var user = getUser();
    if (isLoggedIn() && getRole() === 'student' && user.preferredCategory && user.preferredCategory !== 'all' && CATEGORY_LABELS[user.preferredCategory]) {
      currentFilter = user.preferredCategory;
      filters.forEach(function (item) {
        item.classList.toggle('active', item.dataset.filter === currentFilter);
      });
      if (autoNotice) {
        autoNotice.innerHTML = 'Подобрано по направлению из вашего профиля: <b>' + escapeHtml(CATEGORY_LABELS[currentFilter]) + '</b>. <button type="button" class="text-button" id="reset-auto-filter">Показать всех</button>';
        autoNotice.classList.add('show');
        var resetBtn = document.querySelector('#reset-auto-filter');
        if (resetBtn) {
          resetBtn.addEventListener('click', function () {
            currentFilter = 'all';
            filters.forEach(function (item) { item.classList.toggle('active', item.dataset.filter === 'all'); });
            autoNotice.classList.remove('show');
            filterMentors();
          });
        }
      }
    }

    function filterMentors() {
      var query = search ? search.value.toLowerCase().trim() : '';
      var count = 0;
      cards.forEach(function (card) {
        var matches = !query || card.textContent.toLowerCase().indexOf(query) !== -1;
        var category = currentFilter === 'all' || card.dataset.category === currentFilter;
        var visible = matches && category;
        card.classList.toggle('hidden', !visible);
        if (visible) count++;
      });
      if (empty) empty.style.display = count ? 'none' : 'block';
      if (countLabel) countLabel.textContent = 'Найдено менторов: ' + count;
    }

    if (search) {
      search.addEventListener('input', filterMentors);
      search.addEventListener('keydown', function (event) {
        if (event.key === 'Enter') {
          event.preventDefault();
          filterMentors();
        }
      });
    }
    var button = document.querySelector('#search-button');
    if (button) button.addEventListener('click', filterMentors);

    filters.forEach(function (filter) {
      filter.addEventListener('click', function () {
        filters.forEach(function (item) { item.classList.remove('active'); });
        filter.classList.add('active');
        currentFilter = filter.dataset.filter;
        if (autoNotice && currentFilter === 'all') autoNotice.classList.remove('show');
        filterMentors();
      });
    });

    filterMentors();
  }

  function setupAuth() {
    var registerForm = document.querySelector('#register-form');
    if (registerForm) {
      registerForm.addEventListener('submit', async function (event) {
        event.preventDefault();
        var firstName = document.querySelector('#register-first-name').value.trim();
        var lastName = document.querySelector('#register-last-name').value.trim();
        var email = document.querySelector('#register-email').value.trim().toLowerCase();
        var password = document.querySelector('#register-password').value;
        var role = document.querySelector('input[name="role"]:checked').value;
        var errorEl = document.querySelector('#register-error');

        if (USE_API) {
          try {
            await apiPost('/api/auth/register/', { firstName: firstName, lastName: lastName, email: email, password: password, role: role });
            window.location.href = 'profile.html';
          } catch (err) {
            if (errorEl) { errorEl.textContent = err.message; errorEl.classList.add('show'); }
          }
          return;
        }

        var users = getUsers();
        if (users.some(function (u) { return u.email.toLowerCase() === email; })) {
          if (errorEl) {
            errorEl.textContent = 'Пользователь с такой электронной почтой уже зарегистрирован.';
            errorEl.classList.add('show');
          }
          return;
        }

        var userId = 'u-' + Date.now();
        var mentorId = role === 'mentor' ? 'mentor-' + userId : '';
        var newUser = {
          id: userId, firstName: firstName, lastName: lastName, email: email,
          passwordHash: sha256(password), role: role, mentorId: mentorId,
          preferredCategory: 'all', interests: role === 'student' ? 'Пока не указаны' : '',
          about: '', registered: new Date().toLocaleDateString('ru-RU'), blocked: false
        };
        users.push(newUser);
        save('mmUsers', users);

        if (role === 'mentor') {
          var mentorsMap = getMentors();
          mentorsMap[mentorId] = getOrBuildDraftMentorForUser(newUser);
          save('mmMentors', mentorsMap);
        }

        localStorage.setItem('mmCurrentUserId', newUser.id);
        localStorage.setItem('mentorMatchRole', newUser.role);
        localStorage.setItem('mmLoggedIn', 'true');
        window.location.href = 'profile.html';
      });
    }

    var loginForm = document.querySelector('#login-form');
    if (loginForm) {
      loginForm.addEventListener('submit', async function (event) {
        event.preventDefault();
        var email = document.querySelector('#login-email').value.trim().toLowerCase();
        var password = document.querySelector('#login-password').value;
        var error = document.querySelector('#login-error');

        if (USE_API) {
          try {
            var res = await apiPost('/api/auth/login/', { email: email, password: password });
            window.location.href = res.activeRole === 'admin' ? 'admin.html' : 'profile.html';
          } catch (err) {
            error.textContent = err.message;
            error.classList.add('show');
          }
          return;
        }

        var users = getUsers();
        var hash = sha256(password);
        var found = users.find(function (u) { return u.email.toLowerCase() === email && u.passwordHash === hash; });
        if (!found) {
          error.textContent = 'Проверьте электронную почту и пароль.';
          error.classList.add('show');
          return;
        }
        if (found.blocked) {
          error.textContent = 'Учётная запись заблокирована администратором.';
          error.classList.add('show');
          return;
        }
        localStorage.setItem('mmCurrentUserId', found.id);
        localStorage.setItem('mentorMatchRole', found.role);
        localStorage.setItem('mmLoggedIn', 'true');
        window.location.href = found.role === 'admin' ? 'admin.html' : 'profile.html';
      });

      document.querySelectorAll('[data-demo-login]').forEach(function (btn) {
        btn.addEventListener('click', async function () {
          var targetRole = btn.dataset.demoLogin;
          if (USE_API) {
            await apiPost('/api/auth/demo-login/', { role: targetRole });
            window.location.href = targetRole === 'admin' ? 'admin.html' : 'profile.html';
            return;
          }
          var users = getUsers();
          var demoUser = users.find(function (u) { return u.role === targetRole && !u.blocked; }) || users[0];
          localStorage.setItem('mmCurrentUserId', demoUser.id);
          localStorage.setItem('mentorMatchRole', targetRole);
          localStorage.setItem('mmLoggedIn', 'true');
          window.location.href = targetRole === 'admin' ? 'admin.html' : 'profile.html';
        });
      });
    }
  }

  function setupMentorProfile() {
    var holder = document.querySelector('#mentor-profile');
    if (!holder) return;
    var mentorsMap = getMentors();
    var params = new URLSearchParams(window.location.search);
    var requestedId = params.get('mentor') || 'anna';
    var id = mentorsMap[requestedId] ? requestedId : 'anna';
    var mentor = mentorsMap[id];
    var blocked = getBlocked();
    localStorage.setItem('mentorMatchSelectedMentor', id);

    if (!mentor || mentor.blocked || blocked.indexOf(id) !== -1) {
      holder.innerHTML = '<div class="empty-message profile-empty" style="display:block">Профиль этого ментора временно недоступен. <br><br><a class="btn btn-small" href="index.html">Вернуться в каталог</a></div>';
      return;
    }

    var stats = getMentorStats(id, mentor);
    var reviews = stats.visibleReviews;
    var reviewsHtml = reviews.length
      ? reviews.map(function (review) {
          return '<div class="review"><div class="review-head"><span class="review-name">' + escapeHtml(review.author) + ' · ★ ' + escapeHtml(review.rating) + '.0</span>' +
            (review.createdAt ? '<span class="muted">' + escapeHtml(review.createdAt) + '</span>' : '') +
            '</div><p>' + escapeHtml(review.text) + '</p></div>';
        }).join('')
      : '<p class="muted">Отзывов пока нет — вы можете стать первым после завершения занятия.</p>';

    var links = [];
    if (mentor.github) links.push({ label: 'GitHub', url: formatUrl(mentor.github), text: displayHost(mentor.github) });
    if (mentor.portfolio && mentor.portfolio !== mentor.github) links.push({ label: 'Портфолио', url: formatUrl(mentor.portfolio), text: displayHost(mentor.portfolio) });
    if (mentor.extraLink) links.push({ label: 'Ссылка', url: formatUrl(mentor.extraLink), text: displayHost(mentor.extraLink) });

    var linksHtml = links.length
      ? '<div class="links-list">' + links.map(function (l) {
          return '<a class="portfolio-pill" href="' + escapeHtml(l.url) + '" target="_blank" rel="noopener"><b>' + escapeHtml(l.label) + ':</b> ' + escapeHtml(l.text) + ' ↗</a>';
        }).join('') + '</div>'
      : '<p class="muted">Ссылки на портфолио пока не добавлены.</p>';

    var certsHtml = mentor.certificates && mentor.certificates.length
      ? '<div class="cert-block"><h3>Сертификаты</h3><ul class="list">' + mentor.certificates.map(function (c) { return '<li>' + escapeHtml(c) + '</li>'; }).join('') + '</ul></div>'
      : '';

    var offersList = Array.isArray(mentor.offers) && mentor.offers.length
      ? mentor.offers
      : (mentor.offer ? [{ id: 'legacy', title: mentor.offer, duration: '60 мин', price: mentor.price }] : []);

    var offersHtml = offersList.length
      ? '<div class="ready-offers-list">' + offersList.map(function (offer) {
          var priceStr = formatPrice(offer.price || mentor.price || 0);
          return '<div class="ready-offer-card"><div><b>' + escapeHtml(offer.title) + '</b>' +
            (offer.duration ? '<span class="muted">Формат: ' + escapeHtml(offer.duration) + '</span>' : '') +
            '</div><div class="ready-offer-right"><span class="offer-price-tag">' + priceStr + ' ₸</span>' +
            '<a class="btn btn-small btn-outline" href="chat.html?mentor=' + encodeURIComponent(id) + '&topic=' + encodeURIComponent(offer.title) + '">Обсудить</a></div></div>';
        }).join('') + '</div>'
      : '<p class="muted">Ментор не публиковал готовых предложений — условия занятия можно обсудить индивидуально в чате.</p>';

    var expList = Array.isArray(mentor.experience) ? mentor.experience : (mentor.experience ? [mentor.experience] : []);
    var expHtml = expList.length
      ? '<ul class="list">' + expList.map(function (item) { return '<li>' + escapeHtml(item) + '</li>'; }).join('') + '</ul>'
      : '<p class="muted">Информация об опыте работы пока не заполнена.</p>';

    var sidePrice = offersList.length ? formatPrice(offersList[0].price || mentor.price) : formatPrice(mentor.price);

    holder.innerHTML =
      '<article class="profile-main">' +
        '<div class="mentor-cover"></div>' +
        '<div class="mentor-intro">' +
          '<div class="avatar">' + escapeHtml(mentor.initials || makeInitials(mentor.firstName, mentor.lastName)) + '</div>' +
          '<div class="mentor-title">' +
            '<span class="category-chip">' + escapeHtml(CATEGORY_LABELS[mentor.category] || 'Менторство') + '</span>' +
            '<h1>' + escapeHtml(mentor.name) + '</h1>' +
            '<p>' + escapeHtml(mentor.role) + '</p>' +
          '</div>' +
        '</div>' +
        '<div class="profile-content">' +
          '<section><h2>О себе</h2><p>' + escapeHtml(mentor.description || 'Информация пока не указана.') + '</p></section>' +
          '<section><h2>Профессиональные навыки</h2><div class="tags">' +
            ((mentor.skills && mentor.skills.length)
              ? mentor.skills.map(function (skill) { return '<span class="tag">' + escapeHtml(skill) + '</span>'; }).join('')
              : '<span class="muted">Навыки не указаны</span>') +
          '</div></section>' +
          '<section><h2>Образование</h2><p>' + escapeHtml(mentor.education || 'Информация об образовании пока не указана.') + '</p></section>' +
          '<section><h2>Опыт работы</h2>' + expHtml + '</section>' +
          '<section><h2>Портфолио и внешние ссылки</h2>' + linksHtml + certsHtml + '</section>' +
          '<section><h2>Готовые предложения ментора</h2>' + offersHtml + '</section>' +
          '<section><h2>Отзывы учеников (' + reviews.length + ')</h2>' + reviewsHtml + '</section>' +
        '</div>' +
      '</article>' +
      '<aside class="profile-side">' +
        '<h3>Занятия с ' + escapeHtml(mentor.firstName || mentor.name.split(' ')[0]) + '</h3>' +
        '<p>Индивидуальная встреча онлайн. Обсудите удобное расписание и цели в чате.</p>' +
        (sidePrice && sidePrice !== '0' ? '<div class="side-row"><span>Стоимость</span><b>от ' + sidePrice + ' ₸</b></div>' : '') +
        '<div class="side-row"><span>Рейтинг</span><b>★ ' + escapeHtml(stats.rating) + '</b></div>' +
        '<div class="side-row"><span>Отзывов</span><b>' + stats.count + '</b></div>' +
        '<a class="btn btn-primary profile-action" href="chat.html?mentor=' + encodeURIComponent(id) + '">Написать ментору</a>' +
        '<button id="open-complaint-modal" class="text-button" type="button">Пожаловаться на профиль</button>' +
      '</aside>' +
      '<div id="complaint-modal" class="offer-modal">' +
        '<div class="offer-box">' +
          '<div class="offer-head"><h2>Жалоба на профиль</h2><button id="close-complaint" class="close-offer" type="button">×</button></div>' +
          '<form id="complaint-form">' +
            '<label class="field"><span>Причина жалобы</span>' +
              '<select id="complaint-reason">' +
                '<option value="Некорректная информация в профиле">Некорректная информация в профиле</option>' +
                '<option value="Спам или реклама">Спам или реклама</option>' +
                '<option value="Нарушение правил общения">Нарушение правил общения</option>' +
                '<option value="Другое">Другое</option>' +
              '</select>' +
            '</label>' +
            '<label class="field"><span>Комментарий</span><textarea id="complaint-text" required placeholder="Опишите проблему подробнее..."></textarea></label>' +
            '<button class="btn btn-primary" type="submit">Отправить жалобу</button>' +
          '</form>' +
        '</div>' +
      '</div>';

    var openBtn = document.querySelector('#open-complaint-modal');
    var modal = document.querySelector('#complaint-modal');
    var closeBtn = document.querySelector('#close-complaint');
    var complaintForm = document.querySelector('#complaint-form');

    if (openBtn && modal) openBtn.addEventListener('click', function () { modal.classList.add('show'); });
    if (closeBtn && modal) closeBtn.addEventListener('click', function () { modal.classList.remove('show'); });
    if (complaintForm) {
      complaintForm.addEventListener('submit', async function (event) {
        event.preventDefault();
        var reason = document.querySelector('#complaint-reason').value;
        var text = document.querySelector('#complaint-text').value.trim();
        if (USE_API) {
          await apiPost('/api/mentors/' + encodeURIComponent(id) + '/complaint/', { reason: reason, text: text });
        } else {
          var complaints = getComplaints();
          complaints.unshift({
            id: 'complaint-' + Date.now(), mentorId: id, target: mentor.name,
            author: getFullName(getUser()), reason: reason, text: text,
            status: 'Новая', createdAt: new Date().toLocaleDateString('ru-RU')
          });
          save('mmComplaints', complaints);
        }
        modal.classList.remove('show');
        openBtn.textContent = 'Жалоба отправлена администратору';
        openBtn.disabled = true;
      });
    }
  }

  function setupProfile() {
    var root = document.querySelector('#profile-root');
    if (!root) return;
    if (!isLoggedIn()) {
      root.innerHTML = '<div class="personal-card"><h1>Вы не вошли в систему</h1><p class="muted">Войдите или зарегистрируйтесь, чтобы управлять своим профилем.</p><div class="edit-actions"><a class="btn btn-primary" href="login.html">Войти</a><a class="btn btn-outline" href="register.html">Регистрация</a></div></div>';
      return;
    }

    var role = getRole();
    var user = getUser();

    async function switchRole(nextRole) {
      if (USE_API) {
        await apiPost('/api/auth/switch-role/', { role: nextRole });
      } else {
        localStorage.setItem('mentorMatchRole', nextRole);
        localStorage.setItem('mmLoggedIn', 'true');
      }
      if (nextRole === 'admin') window.location.href = 'admin.html';
      else {
        setActiveNavigation();
        setupHeader();
        setupProfile();
      }
    }

    function profileButtons() {
      return '<div class="role-buttons" title="Переключение роли для демонстрации">' +
        '<button class="btn btn-small" data-role="student">Ученик</button>' +
        '<button class="btn btn-small" data-role="mentor">Ментор</button>' +
        '<button class="btn btn-small" data-role="admin">Администратор</button>' +
      '</div>';
    }

    if (role === 'mentor') {
      var mentorsMap = getMentors();
      var defaultTargetId = localStorage.getItem('mmEditingMentorId') || getUserMentorId(user);
      var mentor = mentorsMap[defaultTargetId] || getOrBuildDraftMentorForUser(user);
      if (!USE_API && !mentorsMap[defaultTargetId]) {
        mentorsMap[defaultTargetId] = mentor;
        save('mmMentors', mentorsMap);
      }

      var expItems = Array.isArray(mentor.experience) ? mentor.experience.slice() : (mentor.experience ? [mentor.experience] : []);
      if (!expItems.length) expItems = [''];
      var offersItems = Array.isArray(mentor.offers) ? mentor.offers.slice() : [];
      var skillsList = Array.isArray(mentor.skills) ? mentor.skills.slice() : [];

      var mentorOptionsHtml = Object.keys(mentorsMap).map(function (mId) {
        var m = mentorsMap[mId];
        var label = m.name + (mId === getUserMentorId(user) ? ' (Ваш профиль)' : '');
        return '<option value="' + escapeHtml(mId) + '"' + (mId === mentor.id ? ' selected' : '') + '>' + escapeHtml(label) + '</option>';
      }).join('');
      if (!mentorsMap[mentor.id]) {
        mentorOptionsHtml = '<option value="' + escapeHtml(mentor.id) + '" selected>' + escapeHtml(mentor.name) + ' (Новый профиль)</option>' + mentorOptionsHtml;
      }

      var orders = getOrders();
      var activeOrdersCount = orders.filter(function (o) { return o.status === 'В процессе'; }).length;
      var doneOrdersCount = orders.filter(function (o) { return o.status === 'Завершён'; }).length;
      var stats = getMentorStats(mentor.id, mentor);

      root.innerHTML =
        '<div class="personal-card">' +
          '<div class="personal-head">' +
            '<div class="personal-title">' +
              '<div class="avatar">' + escapeHtml(mentor.initials || makeInitials(mentor.firstName, mentor.lastName)) + '</div>' +
              '<div>' +
                '<h1>' + escapeHtml(mentor.name) + '</h1>' +
                '<p>Кабинет ментора · ' + (mentor.published ? '<span class="status-inline ok">Опубликован в каталоге</span>' : '<span class="status-inline">Черновик (не опубликован)</span>') + '</p>' +
              '</div>' +
            '</div>' +
            profileButtons() +
          '</div>' +
          '<div class="mentor-stats">' +
            '<div><span>Активные заказы</span><b>' + activeOrdersCount + '</b></div>' +
            '<div><span>Завершённые занятия</span><b>' + doneOrdersCount + '</b></div>' +
            '<div><span>Рейтинг (' + stats.count + ' отз.)</span><b>★ ' + escapeHtml(stats.rating) + '</b></div>' +
          '</div>' +
          '<div class="mentor-toolbar">' +
            '<label class="field-inline"><span>Редактируемый профиль:</span><select id="editing-mentor-select">' + mentorOptionsHtml + '</select></label>' +
            '<div class="mentor-toolbar-actions">' +
              '<a class="btn btn-small btn-outline" href="mentor.html?mentor=' + encodeURIComponent(mentor.id) + '">Открыть публичный профиль ↗</a>' +
              '<a class="btn btn-small btn-outline" href="orders.html">Заказы учеников</a>' +
            '</div>' +
          '</div>' +
          '<form id="mentor-info-form" class="profile-form mentor-editor-form">' +
            '<h2>Основная информация</h2>' +
            '<div class="form-row-2">' +
              '<label class="field"><span>Имя</span><input id="mentor-first-name" value="' + escapeHtml(mentor.firstName || user.firstName) + '" required></label>' +
              '<label class="field"><span>Фамилия</span><input id="mentor-last-name" value="' + escapeHtml(mentor.lastName || user.lastName) + '" required></label>' +
            '</div>' +
            '<div class="form-row-2">' +
              '<label class="field"><span>Специализация / должность</span><input id="mentor-role-input" value="' + escapeHtml(mentor.role || '') + '" placeholder="Например: Python-разработчик" required></label>' +
              '<label class="field"><span>Направление в каталоге</span>' +
                '<select id="mentor-category-input">' +
                  '<option value="development"' + (mentor.category === 'development' ? ' selected' : '') + '>Разработка</option>' +
                  '<option value="design"' + (mentor.category === 'design' ? ' selected' : '') + '>Дизайн</option>' +
                  '<option value="language"' + (mentor.category === 'language' ? ' selected' : '') + '>Языки</option>' +
                '</select>' +
              '</label>' +
            '</div>' +
            '<label class="field"><span>Краткое описание (для карточки в каталоге)</span><input id="mentor-card-desc-input" maxlength="160" value="' + escapeHtml(mentor.cardDescription || '') + '" placeholder="Чем вы помогаете ученикам в 1–2 предложениях"></label>' +
            '<label class="field"><span>Подробно о себе</span><textarea id="mentor-description-input" required placeholder="Расскажите о подходе к обучению и опыте...">' + escapeHtml(mentor.description || '') + '</textarea></label>' +

            '<h2>Профессиональные навыки</h2>' +
            '<div class="skill-editor">' +
              '<div id="mentor-skills-chips" class="tags editor-chips"></div>' +
              '<div class="skill-add-row">' +
                '<input id="mentor-skill-new" type="text" placeholder="Добавить навык (например, TypeScript) и нажать Enter">' +
                '<button id="add-skill-btn" class="btn btn-small btn-outline" type="button">+ Добавить</button>' +
              '</div>' +
              '<div class="suggested-skills">' +
                '<span class="muted">Быстрый выбор:</span>' +
                SUGGESTED_SKILLS.map(function (s) {
                  return '<button type="button" class="suggest-chip" data-suggest-skill="' + escapeHtml(s) + '">' + escapeHtml(s) + '</button>';
                }).join('') +
              '</div>' +
            '</div>' +

            '<h2>Образование и опыт работы</h2>' +
            '<label class="field"><span>Образование</span><input id="mentor-education-input" value="' + escapeHtml(mentor.education || '') + '" placeholder="ВУЗ, специальность, год окончания"></label>' +
            '<div class="field"><span>Опыт работы</span><div id="experience-list" class="dynamic-list"></div><button id="add-experience-btn" class="btn btn-small btn-outline" type="button">+ Добавить место работы</button></div>' +

            '<h2>Портфолио, ссылки и сертификаты</h2>' +
            '<div class="form-row-2">' +
              '<label class="field"><span>GitHub</span><input id="mentor-github-input" type="text" value="' + escapeHtml(mentor.github || '') + '" placeholder="https://github.com/username"></label>' +
              '<label class="field"><span>Портфолио / Behance / сайт</span><input id="mentor-portfolio-input" type="text" value="' + escapeHtml(mentor.portfolio || '') + '" placeholder="https://behance.net/username"></label>' +
            '</div>' +
            '<div class="form-row-2">' +
              '<label class="field"><span>Дополнительная ссылка (LinkedIn, резюме)</span><input id="mentor-extra-link-input" type="text" value="' + escapeHtml(mentor.extraLink || '') + '" placeholder="https://linkedin.com/in/..."></label>' +
              '<label class="field"><span>Сертификаты (через запятую)</span><input id="mentor-certificates-input" type="text" value="' + escapeHtml((mentor.certificates || []).join(', ')) + '" placeholder="IELTS 8.0, AWS Certified..."></label>' +
            '</div>' +

            '<h2>Готовые предложения ментора <span class="optional-label">(необязательно)</span></h2>' +
            '<p class="muted section-hint">Добавьте готовые форматы занятий и их стоимость в тенге. Если оставить пустым, ученики смогут договориться об условиях в чате.</p>' +
            '<div id="ready-offers-editor" class="dynamic-list"></div>' +
            '<button id="add-ready-offer-btn" class="btn btn-small btn-outline" type="button">+ Добавить предложение</button>' +

            '<div class="publish-bar">' +
              '<label class="check-line"><input id="mentor-published-input" type="checkbox"' + (mentor.published !== false ? ' checked' : '') + '> Опубликовать профиль в каталоге менторов</label>' +
              '<div class="edit-actions">' +
                '<button class="btn btn-primary" type="submit">Сохранить профиль</button>' +
                '<a class="btn btn-outline" href="index.html">Перейти в каталог</a>' +
              '</div>' +
            '</div>' +
          '</form>' +
        '</div>';

      var selectMentorEl = document.querySelector('#editing-mentor-select');
      if (selectMentorEl) {
        selectMentorEl.addEventListener('change', function () {
          localStorage.setItem('mmEditingMentorId', selectMentorEl.value);
          setupProfile();
        });
      }

      function renderSkillsEditor() {
        var holder = document.querySelector('#mentor-skills-chips');
        holder.innerHTML = skillsList.length
          ? skillsList.map(function (skill, idx) {
              return '<span class="tag tag-removable">' + escapeHtml(skill) + '<button type="button" data-remove-skill="' + idx + '" aria-label="Удалить навык">×</button></span>';
            }).join('')
          : '<span class="muted">Пока не добавлено ни одного навыка</span>';
        holder.querySelectorAll('[data-remove-skill]').forEach(function (btn) {
          btn.addEventListener('click', function () {
            skillsList.splice(Number(btn.dataset.removeSkill), 1);
            renderSkillsEditor();
          });
        });
        document.querySelectorAll('[data-suggest-skill]').forEach(function (chip) {
          var s = chip.dataset.suggestSkill;
          chip.classList.toggle('active', skillsList.some(function (item) { return item.toLowerCase() === s.toLowerCase(); }));
        });
      }

      function addSkillValue(val) {
        String(val || '').split(',').forEach(function (part) {
          var clean = part.trim();
          if (!clean) return;
          if (!skillsList.some(function (item) { return item.toLowerCase() === clean.toLowerCase(); })) {
            skillsList.push(clean);
          }
        });
        renderSkillsEditor();
      }

      var newSkillInput = document.querySelector('#mentor-skill-new');
      document.querySelector('#add-skill-btn').addEventListener('click', function () {
        addSkillValue(newSkillInput.value);
        newSkillInput.value = '';
        newSkillInput.focus();
      });
      newSkillInput.addEventListener('keydown', function (event) {
        if (event.key === 'Enter') {
          event.preventDefault();
          addSkillValue(newSkillInput.value);
          newSkillInput.value = '';
        }
      });
      document.querySelectorAll('[data-suggest-skill]').forEach(function (chip) {
        chip.addEventListener('click', function () {
          var s = chip.dataset.suggestSkill;
          var idx = skillsList.findIndex(function (item) { return item.toLowerCase() === s.toLowerCase(); });
          if (idx === -1) skillsList.push(s);
          else skillsList.splice(idx, 1);
          renderSkillsEditor();
        });
      });
      renderSkillsEditor();

      function renderExperienceEditor() {
        var box = document.querySelector('#experience-list');
        box.innerHTML = expItems.map(function (val, idx) {
          return '<div class="dynamic-row">' +
            '<input type="text" data-exp-index="' + idx + '" value="' + escapeHtml(val) + '" placeholder="Например: Frontend-разработчик в компании — 3 года">' +
            '<button type="button" class="btn btn-small btn-outline" data-remove-exp="' + idx + '">Удалить</button>' +
          '</div>';
        }).join('');
        box.querySelectorAll('[data-exp-index]').forEach(function (inp) {
          inp.addEventListener('input', function () { expItems[Number(inp.dataset.expIndex)] = inp.value; });
        });
        box.querySelectorAll('[data-remove-exp]').forEach(function (btn) {
          btn.addEventListener('click', function () {
            expItems.splice(Number(btn.dataset.removeExp), 1);
            if (!expItems.length) expItems.push('');
            renderExperienceEditor();
          });
        });
      }
      document.querySelector('#add-experience-btn').addEventListener('click', function () {
        expItems.push('');
        renderExperienceEditor();
      });
      renderExperienceEditor();

      function renderOffersEditor() {
        var box = document.querySelector('#ready-offers-editor');
        if (!offersItems.length) {
          box.innerHTML = '<p class="muted">Готовых предложений пока нет.</p>';
          return;
        }
        box.innerHTML = offersItems.map(function (offer, idx) {
          return '<div class="dynamic-offer-row">' +
            '<input type="text" data-offer-field="title" data-idx="' + idx + '" value="' + escapeHtml(offer.title || '') + '" placeholder="Название / описание занятия">' +
            '<input type="text" data-offer-field="duration" data-idx="' + idx + '" value="' + escapeHtml(offer.duration || '60 мин') + '" placeholder="60 мин">' +
            '<input type="number" min="1" data-offer-field="price" data-idx="' + idx + '" value="' + escapeHtml(String(offer.price || '').replace(/\D/g, '')) + '" placeholder="Цена в ₸">' +
            '<button type="button" class="btn btn-small btn-outline" data-remove-offer="' + idx + '">Удалить</button>' +
          '</div>';
        }).join('');
        box.querySelectorAll('[data-offer-field]').forEach(function (inp) {
          inp.addEventListener('input', function () {
            offersItems[Number(inp.dataset.idx)][inp.dataset.offerField] = inp.value;
          });
        });
        box.querySelectorAll('[data-remove-offer]').forEach(function (btn) {
          btn.addEventListener('click', function () {
            offersItems.splice(Number(btn.dataset.removeOffer), 1);
            renderOffersEditor();
          });
        });
      }
      document.querySelector('#add-ready-offer-btn').addEventListener('click', function () {
        offersItems.push({ id: 'pkg-' + Date.now(), title: '', duration: '60 мин', price: '' });
        renderOffersEditor();
      });
      renderOffersEditor();

      document.querySelector('#mentor-info-form').addEventListener('submit', async function (event) {
        event.preventDefault();
        if (newSkillInput.value.trim()) {
          addSkillValue(newSkillInput.value);
          newSkillInput.value = '';
        }

        var fName = document.querySelector('#mentor-first-name').value.trim();
        var lName = document.querySelector('#mentor-last-name').value.trim();
        var roleTitle = document.querySelector('#mentor-role-input').value.trim();
        var category = document.querySelector('#mentor-category-input').value;
        var cardDesc = document.querySelector('#mentor-card-desc-input').value.trim();
        var fullDesc = document.querySelector('#mentor-description-input').value.trim();
        var education = document.querySelector('#mentor-education-input').value.trim();
        var github = document.querySelector('#mentor-github-input').value.trim();
        var portfolio = document.querySelector('#mentor-portfolio-input').value.trim();
        var extraLink = document.querySelector('#mentor-extra-link-input').value.trim();
        var certsRaw = document.querySelector('#mentor-certificates-input').value;
        var published = document.querySelector('#mentor-published-input').checked;

        var cleanExp = expItems.map(function (s) { return s.trim(); }).filter(Boolean);
        var cleanCerts = certsRaw.split(',').map(function (s) { return s.trim(); }).filter(Boolean);
        var cleanOffers = offersItems
          .map(function (o, i) {
            return {
              id: o.id || ('pkg-' + Date.now() + '-' + i),
              title: String(o.title || '').trim(),
              duration: String(o.duration || '60 мин').trim(),
              price: Number(String(o.price || '').replace(/\D/g, '')) || 0
            };
          })
          .filter(function (o) { return o.title && o.price > 0; });

        if (USE_API) {
          await apiPost('/api/profile/mentor/', {
            mentorId: mentor.id, firstName: fName, lastName: lName, role: roleTitle, category: category,
            cardDescription: cardDesc || fullDesc, description: fullDesc, skills: skillsList.slice(),
            education: education, experience: cleanExp, github: github, portfolio: portfolio || github,
            extraLink: extraLink, certificates: cleanCerts, offers: cleanOffers, published: published
          });
          localStorage.setItem('mmEditingMentorId', mentor.id);
          setupHeader();
          setupProfile();
          addNotice('Профиль ментора сохранён в базу данных и ' + (published ? 'обновлён в каталоге.' : 'сохранён как черновик.'));
          return;
        }

        var updatedMentor = Object.assign({}, mentor, {
          firstName: fName, lastName: lName, name: (fName + ' ' + lName).trim(),
          initials: makeInitials(fName, lName), role: roleTitle, category: category,
          cardDescription: cardDesc || fullDesc, description: fullDesc, skills: skillsList.slice(),
          education: education, experience: cleanExp, github: github, portfolio: portfolio || github,
          extraLink: extraLink, certificates: cleanCerts, offers: cleanOffers,
          price: cleanOffers.length ? formatPrice(cleanOffers[0].price) : (mentor.price || '15 000'),
          published: published
        });
        var allMentors = getMentors();
        allMentors[mentor.id] = updatedMentor;
        save('mmMentors', allMentors);
        if (mentor.id === getUserMentorId(user)) {
          user.firstName = fName; user.lastName = lName; user.mentorId = mentor.id;
          var users = getUsers();
          var uIdx = users.findIndex(function (u) { return u.id === user.id; });
          if (uIdx !== -1) { users[uIdx] = user; save('mmUsers', users); }
        }
        setupHeader();
        addNotice('Профиль ментора сохранён и ' + (published ? 'обновлён в каталоге.' : 'сохранён как черновик.'));
      });
    } else {
      var preferredCat = user.preferredCategory || 'all';
      var notifChecked = USE_API ? Boolean(user.notificationsEnabled) : localStorage.getItem('mmNotifications') === 'true';
      root.innerHTML =
        '<div class="personal-card">' +
          '<div class="personal-head">' +
            '<div class="personal-title">' +
              '<div class="avatar">' + escapeHtml(makeInitials(user.firstName, user.lastName)) + '</div>' +
              '<div><h1>' + escapeHtml(getFullName(user)) + '</h1><p>Ученик на платформе MentorMatch</p></div>' +
            '</div>' +
            profileButtons() +
          '</div>' +
          '<div class="info-grid">' +
            '<div class="info-item"><span>Дата регистрации</span><b>' + escapeHtml(user.registered) + '</b></div>' +
            '<div class="info-item"><span>Электронная почта</span><b>' + escapeHtml(user.email) + '</b></div>' +
            '<div class="info-item"><span>Направление обучения</span><b>' + escapeHtml(CATEGORY_LABELS[preferredCat] || 'Все направления') + '</b></div>' +
          '</div>' +
          '<form id="student-profile-form" class="profile-form">' +
            '<h2>Личные данные и цели обучения</h2>' +
            '<div class="form-row-2">' +
              '<label class="field"><span>Имя</span><input id="profile-first-name" value="' + escapeHtml(user.firstName) + '" required></label>' +
              '<label class="field"><span>Фамилия</span><input id="profile-last-name" value="' + escapeHtml(user.lastName) + '" required></label>' +
            '</div>' +
            '<label class="field"><span>Основное направление (автофильтр в каталоге)</span>' +
              '<select id="profile-direction">' +
                '<option value="all"' + (preferredCat === 'all' ? ' selected' : '') + '>Все направления (не выбрано)</option>' +
                '<option value="development"' + (preferredCat === 'development' ? ' selected' : '') + '>Разработка</option>' +
                '<option value="design"' + (preferredCat === 'design' ? ' selected' : '') + '>Дизайн</option>' +
                '<option value="language"' + (preferredCat === 'language' ? ' selected' : '') + '>Языки</option>' +
              '</select>' +
            '</label>' +
            '<label class="field"><span>Интересы и цели обучения</span><input id="profile-interests" value="' + escapeHtml(user.interests || '') + '" placeholder="Например: Python, подготовка портфолио, разговорный английский"></label>' +
            '<label class="field"><span>О себе</span><textarea id="profile-about" placeholder="Расскажите менторам о вашем уровне и задачах">' + escapeHtml(user.about || '') + '</textarea></label>' +
            '<div class="edit-actions">' +
              '<button class="btn btn-primary" type="submit">Сохранить изменения</button>' +
              '<a class="btn btn-outline" href="index.html">Подобрать ментора</a>' +
            '</div>' +
          '</form>' +
          '<section class="account-settings">' +
            '<h2>Настройки аккаунта</h2>' +
            '<label class="check-line"><input id="notification-setting" type="checkbox" ' + (notifChecked ? 'checked' : '') + '> Получать уведомления о новых сообщениях и офферах</label>' +
            '<h3>Заблокированные менторы</h3>' +
            '<div id="blocked-list"></div>' +
          '</section>' +
        '</div>';

      document.querySelector('#student-profile-form').addEventListener('submit', async function (event) {
        event.preventDefault();
        var firstName = document.querySelector('#profile-first-name').value.trim();
        var lastName = document.querySelector('#profile-last-name').value.trim();
        var dirSelect = document.querySelector('#profile-direction').value;
        var interestsVal = document.querySelector('#profile-interests').value.trim();
        if (dirSelect === 'all' && interestsVal && interestsVal !== 'Пока не указаны') {
          var inferred = inferCategoryFromInterests(interestsVal);
          if (inferred) dirSelect = inferred;
        }
        var aboutVal = document.querySelector('#profile-about').value.trim();
        var notif = document.querySelector('#notification-setting').checked;

        if (USE_API) {
          await apiPost('/api/profile/student/', {
            firstName: firstName, lastName: lastName, preferredCategory: dirSelect,
            interests: interestsVal || 'Пока не указаны', about: aboutVal, notificationsEnabled: notif
          });
          setupProfile();
          setupHeader();
          addNotice('Личные данные сохранены в базу данных. В каталоге будет подобрано выбранное направление.');
          return;
        }

        user.firstName = firstName;
        user.lastName = lastName;
        user.preferredCategory = dirSelect;
        user.interests = interestsVal || 'Пока не указаны';
        user.about = aboutVal;
        var users = getUsers();
        var uIdx = users.findIndex(function (u) { return u.id === user.id; });
        if (uIdx !== -1) { users[uIdx] = user; save('mmUsers', users); }
        setupProfile();
        setupHeader();
        addNotice('Личные данные сохранены. В каталоге будет подобрано выбранное направление.');
      });

      document.querySelector('#notification-setting').addEventListener('change', async function (event) {
        if (USE_API) {
          await apiPost('/api/profile/student/', { notificationsEnabled: event.target.checked });
        } else {
          localStorage.setItem('mmNotifications', event.target.checked);
        }
      });
      renderBlockedList();
    }

    document.querySelectorAll('[data-role]').forEach(function (button) {
      button.classList.toggle('selected', button.dataset.role === role);
      button.addEventListener('click', function () { switchRole(button.dataset.role); });
    });
  }

  function renderBlockedList() {
    var list = document.querySelector('#blocked-list');
    if (!list) return;
    var mentorsMap = getMentors();
    var blocked = getBlocked();
    if (!blocked.length) {
      list.innerHTML = '<p class="settings-note">Заблокированных пользователей нет.</p>';
      return;
    }
    list.innerHTML = blocked.map(function (id) {
      var name = mentorsMap[id] ? mentorsMap[id].name : id;
      return '<div class="blocked-user"><span>' + escapeHtml(name) + '</span>' +
        (USE_API ? '<span class="muted">Заблокирован модератором</span>' : '<button class="btn btn-small unblock-button" data-unblock="' + escapeHtml(id) + '">Разблокировать</button>') +
        '</div>';
    }).join('');
    document.querySelectorAll('[data-unblock]').forEach(function (button) {
      button.addEventListener('click', function () {
        var next = getBlocked().filter(function (id) { return id !== button.dataset.unblock; });
        save('mmBlockedMentors', next);
        renderBlockedList();
      });
    });
  }

  async function setupChat() {
    var root = document.querySelector('#chat-root');
    if (!root) return;
    if (!isLoggedIn()) {
      root.innerHTML = '<div class="personal-card"><h1>Доступ к чатам</h1><p class="muted">Войдите в аккаунт, чтобы переписываться с менторами и учениками.</p><div class="edit-actions"><a class="btn btn-primary" href="login.html">Войти</a><a class="btn btn-outline" href="register.html">Регистрация</a></div></div>';
      return;
    }

    var mentorsMap = getMentors();
    var role = getRole();
    var params = new URLSearchParams(window.location.search);
    var requestedMentor = params.get('mentor');
    var topicParam = params.get('topic') || '';
    var selected = requestedMentor || localStorage.getItem('mentorMatchSelectedMentor') || 'anna';
    if (!mentorsMap[selected]) selected = 'anna';
    localStorage.setItem('mentorMatchSelectedMentor', selected);

    if (USE_API) {
      if (!getChats()[selected]) {
        await apiPost('/api/chats/' + encodeURIComponent(selected) + '/ensure/', {});
      }
    } else {
      var chats = getChats();
      if (!chats[selected]) {
        chats[selected] = { id: selected, mentorId: selected, studentName: getFullName(getUser()), messages: [] };
        save('mmChats', chats);
      }
    }

    function render() {
      var user = getUser();
      var allChats = getChats();
      var ids = Object.keys(allChats);

      var allOffers = getOffers();
      var listHtml = ids.map(function (id) {
        var thread = allChats[id];
        var m = mentorsMap[thread.mentorId] || mentorsMap.anna;
        var lastMsg = thread.messages.slice(-1)[0];
        var threadOffer = allOffers.filter(function (o) { return o.chat === id; }).slice(-1)[0];
        var peer = role === 'mentor' ? (thread.studentName || 'Ученик') : m.name;
        var subtitle = role === 'mentor' ? ('для ' + m.name) : '';
        var preview = threadOffer
          ? ('Оффер: ' + formatPrice(threadOffer.amount) + ' ₸ (' + threadOffer.status + ')')
          : (lastMsg ? lastMsg.text : 'Новый диалог');
        var initials = role === 'mentor'
          ? makeInitials(peer.split(' ')[0], peer.split(' ')[1])
          : (m.initials || makeInitials(m.firstName, m.lastName));
        return '<a class="dialog ' + (id === selected ? 'active' : '') + '" href="chat.html?mentor=' + encodeURIComponent(id) + '">' +
          '<span class="avatar">' + escapeHtml(initials) + '</span>' +
          '<span class="dialog-meta"><b class="dialog-name">' + escapeHtml(peer) + '</b>' +
          (subtitle ? '<span class="dialog-sub">' + escapeHtml(subtitle) + '</span>' : '') +
          '<span class="dialog-last">' + escapeHtml(preview) + '</span></span></a>';
      }).join('');

      var activeThread = allChats[selected];
      var activeMentor = mentorsMap[activeThread.mentorId] || mentorsMap.anna;
      var peerName = role === 'mentor' ? (activeThread.studentName || 'Ученик') : activeMentor.name;
      var peerSub = role === 'mentor' ? ('Ученик · диалог с ментором ' + activeMentor.name) : (activeMentor.role || 'Ментор');
      var peerInitials = role === 'mentor'
        ? makeInitials(peerName.split(' ')[0], peerName.split(' ')[1])
        : (activeMentor.initials || makeInitials(activeMentor.firstName, activeMentor.lastName));

      var messageHtml = activeThread.messages.map(function (message) {
        var mine = (role === 'mentor' && message.sender === 'mentor') || (role !== 'mentor' && message.sender === 'student');
        return '<div class="message ' + (mine ? 'mine' : '') + '">' +
          escapeHtml(message.text) +
          '<span class="message-time">' + escapeHtml(message.time) + '</span></div>';
      }).join('');

      var toolbarBtn = role === 'mentor'
        ? '<button id="create-offer" class="btn btn-small btn-primary offer-button" type="button">Создать оффер</button>'
        : '';

      root.innerHTML =
        '<div class="chat-shell">' +
          '<aside class="dialog-list"><h2>Диалоги</h2>' + listHtml + '</aside>' +
          '<section class="chat-area">' +
            '<div class="chat-top">' +
              '<div class="avatar">' + escapeHtml(peerInitials) + '</div>' +
              '<div><b>' + escapeHtml(peerName) + '</b><span>' + escapeHtml(peerSub) + '</span></div>' +
              toolbarBtn +
            '</div>' +
            '<div id="chat-notice" class="order-notice"></div>' +
            '<div id="messages" class="messages">' + messageHtml + '</div>' +
            '<form id="chat-form" class="chat-form">' +
              '<input id="chat-input" maxlength="500" required value="' + escapeHtml(topicParam ? 'Здравствуйте! Хочу обсудить предложение: «' + topicParam + '»' : '') + '" placeholder="Напишите сообщение...">' +
              '<button class="btn btn-primary" type="submit">Отправить</button>' +
            '</form>' +
          '</section>' +
        '</div>' +
        '<p class="chat-back"><a href="index.html">← Вернуться в каталог менторов</a> · <a href="orders.html">Перейти в «Мои заказы»</a></p>' +
        (role === 'mentor' ? offerModal(activeMentor) : '');

      topicParam = '';
      renderTimelineItems();
      bindChat(activeThread, activeMentor, user);
      var msgBox = document.querySelector('#messages');
      if (msgBox) msgBox.scrollTop = msgBox.scrollHeight;
    }

    function offerModal(activeMentor) {
      var defaultPrice = String(activeMentor.price || '15000').replace(/\D/g, '') || '15000';
      return '<div id="offer-modal" class="offer-modal">' +
        '<div class="offer-box">' +
          '<div class="offer-head"><h2>Создать оффер</h2><button id="close-offer" class="close-offer" type="button">×</button></div>' +
          '<form id="offer-form">' +
            '<label class="field"><span>Описание занятия (3–500 символов)</span><input id="offer-description" value="Индивидуальное обучение" minlength="3" maxlength="500" required></label>' +
            '<label class="field"><span>Сумма в тенге</span><input id="offer-amount" type="number" min="1" value="' + escapeHtml(defaultPrice) + '" placeholder="Например, 15000" required></label>' +
            '<label class="field"><span>Номер карты для оплаты (16 цифр)</span><input id="offer-card" type="text" inputmode="numeric" maxlength="19" placeholder="0000 0000 0000 0000" required></label>' +
            '<p id="offer-error" class="form-error"></p>' +
            '<p class="form-help">Оплата проходит напрямую ментору вне платформы (учебный макет).</p>' +
            '<button class="btn btn-primary" type="submit">Отправить оффер</button>' +
          '</form>' +
        '</div>' +
      '</div>';
    }

    function paymentModal(activeMentor) {
      var offers = getOffers().filter(function (o) { return o.chat === selected && (o.status === 'Принят' || o.status === 'Отправлен'); });
      var latest = offers[offers.length - 1];
      var defaultDesc = latest ? latest.description : 'Индивидуальное обучение с ментором';
      var defaultAmount = latest ? String(latest.amount).replace(/\D/g, '') : String(activeMentor.price || '15000').replace(/\D/g, '');
      return '<div id="payment-modal" class="offer-modal">' +
        '<div class="offer-box">' +
          '<div class="offer-head"><h2>Уведомление об оплате</h2><button id="close-payment" class="close-offer" type="button">×</button></div>' +
          '<form id="payment-form">' +
            '<label class="field"><span>Согласованная услуга</span><input id="payment-description" value="' + escapeHtml(defaultDesc) + '" required></label>' +
            '<label class="field"><span>Переведённая сумма (₸)</span><input id="payment-amount" type="number" min="1" value="' + escapeHtml(defaultAmount || '15000') + '" required></label>' +
            '<p class="form-help">После отправки ментор проверит поступление средств и нажмёт «Деньги получены».</p>' +
            '<button class="btn btn-primary" type="submit">Подтвердить: я оплатил</button>' +
          '</form>' +
        '</div>' +
      '</div>';
    }

    function renderTimelineItems() {
      var messages = document.querySelector('#messages');
      if (!messages) return;

      getOffers().filter(function (offer) { return offer.chat === selected; }).forEach(function (offer) {
        var card = document.createElement('div');
        card.className = 'offer-message';
        var statusClass = offer.status === 'Принят' ? 'ok' : offer.status === 'Отклонён' || offer.status === 'Отозван' ? 'muted' : 'pending';
        card.innerHTML =
          '<b>Оффер от ментора</b>' +
          '<span>' + escapeHtml(offer.description) + '</span>' +
          '<span>Стоимость: <b>' + formatPrice(offer.amount) + ' ₸</b></span>' +
          '<span>Карта для оплаты: ' + escapeHtml(offer.card) + '</span>' +
          '<span class="offer-status status-' + statusClass + '">Статус: ' + escapeHtml(offer.status) + '</span>';
        if (role === 'student' && offer.status === 'Отправлен') {
          card.innerHTML += '<div class="offer-actions">' +
            '<button class="btn btn-small btn-primary" data-offer="accept" data-id="' + escapeHtml(offer.id) + '">Принять</button>' +
            '<button class="btn btn-small btn-outline" data-offer="reject" data-id="' + escapeHtml(offer.id) + '">Отклонить</button>' +
          '</div>';
        }
        if (role === 'mentor' && offer.status === 'Отправлен') {
          card.innerHTML += '<div class="offer-actions"><button class="btn btn-small btn-outline" data-offer="withdraw" data-id="' + escapeHtml(offer.id) + '">Отозвать</button></div>';
        }
        messages.appendChild(card);
      });

      getPaymentNotices().filter(function (p) { return p.chat === selected; }).forEach(function (p) {
        var card = document.createElement('div');
        card.className = 'offer-message payment-card';
        card.innerHTML =
          '<b>Уведомление об оплате</b>' +
          '<span>' + escapeHtml(p.studentName) + ' сообщил(а) о переводе <b>' + formatPrice(p.amount) + ' ₸</b></span>' +
          '<span>Услуга: ' + escapeHtml(p.description) + '</span>' +
          '<span class="offer-status">Статус: ' + escapeHtml(p.status) + '</span>';
        if (role === 'mentor' && p.status === 'Ожидает подтверждения') {
          card.innerHTML += '<div class="offer-actions">' +
            '<button class="btn btn-small btn-primary" data-pay-action="confirm" data-id="' + escapeHtml(p.id) + '">Деньги получены</button>' +
            '<button class="btn btn-small btn-outline" data-pay-action="deny" data-id="' + escapeHtml(p.id) + '">Деньги не получены</button>' +
          '</div>';
        }
        messages.appendChild(card);
      });

      document.querySelectorAll('[data-offer]').forEach(function (button) {
        button.addEventListener('click', function () { changeOffer(button.dataset.id, button.dataset.offer); });
      });
      document.querySelectorAll('[data-pay-action]').forEach(function (button) {
        button.addEventListener('click', function () { handlePaymentAction(button.dataset.id, button.dataset.payAction); });
      });
    }

    async function changeOffer(id, action) {
      if (USE_API) {
        await apiPost('/api/offers/' + encodeURIComponent(id) + '/action/', { action: action });
      } else {
        var offers = getOffers();
        var offer = offers.find(function (item) { return item.id === id; });
        if (!offer || offer.status !== 'Отправлен') return;
        var activeThread = getChats()[selected];
        var activeMentor = mentorsMap[activeThread.mentorId] || mentorsMap.anna;
        if (action === 'accept') {
          offer.status = 'Принят';
          var orders = getOrders();
          if (!orders.some(function (order) { return order.offerId === id; })) {
            orders.unshift({
              id: 'order-' + Date.now(), offerId: id, mentor: activeMentor.id, mentorName: activeMentor.name,
              student: activeThread.studentName || getFullName(getUser()), description: offer.description,
              price: formatPrice(offer.amount), status: 'В процессе', createdAt: new Date().toLocaleDateString('ru-RU'), fromOffer: true
            });
            save('mmOrders', orders);
          }
        }
        if (action === 'reject') offer.status = 'Отклонён';
        if (action === 'withdraw') offer.status = 'Отозван';
        save('mmOffers', offers);
      }
      render();
      var notice = document.querySelector('#chat-notice');
      if (action === 'accept') { notice.textContent = 'Оффер принят! Заказ создан со статусом «В процессе» и добавлен в «Мои заказы».'; notice.classList.add('show'); }
      if (action === 'reject') { notice.textContent = 'Оффер отклонён. Заказ не создан — ментор может отправить новый оффер.'; notice.classList.add('show'); }
      if (action === 'withdraw') { notice.textContent = 'Оффер отозван.'; notice.classList.add('show'); }
    }

    async function handlePaymentAction(id, action) {
      if (USE_API) {
        await apiPost('/api/payments/' + encodeURIComponent(id) + '/action/', { action: action });
      } else {
        var list = getPaymentNotices();
        var item = list.find(function (p) { return p.id === id; });
        if (!item || item.status !== 'Ожидает подтверждения') return;
        var activeThread = getChats()[selected];
        var activeMentor = mentorsMap[activeThread.mentorId] || mentorsMap.anna;
        if (action === 'confirm') {
          item.status = 'Подтверждена';
          var orders = getOrders();
          if (!orders.some(function (o) { return o.paymentId === id; })) {
            orders.unshift({
              id: 'order-' + Date.now(), paymentId: id, mentor: activeMentor.id, mentorName: activeMentor.name,
              student: item.studentName, description: item.description, price: formatPrice(item.amount),
              status: 'В процессе', createdAt: new Date().toLocaleDateString('ru-RU'), fromOffer: false
            });
            save('mmOrders', orders);
          }
        } else {
          item.status = 'Не подтверждена';
        }
        save('mmPaymentNotices', list);
      }
      render();
      var notice = document.querySelector('#chat-notice');
      notice.textContent = action === 'confirm'
        ? 'Оплата подтверждена! Заказ доступен в разделе «Мои заказы».'
        : 'Получение средств не подтверждено. Заказ не создан — уточните детали в чате.';
      notice.classList.add('show');
    }

    function bindChat(activeThread, activeMentor, user) {
      document.querySelector('#chat-form').addEventListener('submit', async function (event) {
        event.preventDefault();
        var input = document.querySelector('#chat-input');
        var text = input.value.trim();
        if (!text) return;
        if (USE_API) {
          await apiPost('/api/chats/' + encodeURIComponent(selected) + '/messages/', { text: text });
        } else {
          var allChats = getChats();
          allChats[selected].messages.push({
            sender: role === 'mentor' ? 'mentor' : 'student',
            text: text,
            time: new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })
          });
          save('mmChats', allChats);
        }
        render();
      });

      var create = document.querySelector('#create-offer');
      if (create) create.addEventListener('click', function () { document.querySelector('#offer-modal').classList.add('show'); });
      var closeOffer = document.querySelector('#close-offer');
      if (closeOffer) closeOffer.addEventListener('click', function () { document.querySelector('#offer-modal').classList.remove('show'); });

      var cardInput = document.querySelector('#offer-card');
      if (cardInput) {
        cardInput.addEventListener('input', function () {
          var digits = cardInput.value.replace(/\D/g, '').slice(0, 16);
          cardInput.value = digits.replace(/(\d{4})(?=\d)/g, '$1 ');
        });
      }

      var offerForm = document.querySelector('#offer-form');
      if (offerForm) offerForm.addEventListener('submit', async function (event) {
        event.preventDefault();
        var desc = document.querySelector('#offer-description').value.trim();
        var amount = Number(document.querySelector('#offer-amount').value);
        var cardRaw = document.querySelector('#offer-card').value.trim();
        var digits = cardRaw.replace(/\D/g, '');
        var errorEl = document.querySelector('#offer-error');

        if (desc.length < 3 || desc.length > 500) {
          errorEl.textContent = 'Описание должно содержать от 3 до 500 символов.';
          errorEl.classList.add('show');
          return;
        }
        if (!amount || amount <= 0) {
          errorEl.textContent = 'Укажите сумму больше 0.';
          errorEl.classList.add('show');
          return;
        }
        if (digits.length !== 16) {
          errorEl.textContent = 'Введите корректный 16-значный номер карты.';
          errorEl.classList.add('show');
          return;
        }

        if (USE_API) {
          try {
            await apiPost('/api/chats/' + encodeURIComponent(selected) + '/offers/', {
              description: desc, amount: amount, card: digits
            });
            render();
            var noticeApi = document.querySelector('#chat-notice');
            if (noticeApi) { noticeApi.textContent = 'Оффер отправлен ученику.'; noticeApi.classList.add('show'); }
          } catch (err) {
            errorEl.textContent = err.message;
            errorEl.classList.add('show');
          }
          return;
        }

        var offers = getOffers();
        if (offers.some(function (o) { return o.chat === selected && o.status === 'Отправлен'; })) {
          errorEl.textContent = 'В этом чате уже есть активный оффер в статусе «Отправлен». Дождитесь ответа ученика или отзовите его.';
          errorEl.classList.add('show');
          return;
        }
        offers.push({
          id: 'offer-' + Date.now(), chat: selected, mentorId: activeMentor.id,
          description: desc, amount: formatPrice(amount), card: digits.replace(/(\d{4})(?=\d)/g, '$1 '),
          status: 'Отправлен', createdAt: new Date().toLocaleDateString('ru-RU')
        });
        save('mmOffers', offers);
        render();
        var noticeLocal = document.querySelector('#chat-notice');
        if (noticeLocal) { noticeLocal.textContent = 'Оффер отправлен ученику.'; noticeLocal.classList.add('show'); }
      });

      var notifyBtn = document.querySelector('#notify-payment');
      if (notifyBtn) notifyBtn.addEventListener('click', function () { document.querySelector('#payment-modal').classList.add('show'); });
      var closePay = document.querySelector('#close-payment');
      if (closePay) closePay.addEventListener('click', function () { document.querySelector('#payment-modal').classList.remove('show'); });

      var paymentForm = document.querySelector('#payment-form');
      if (paymentForm) paymentForm.addEventListener('submit', async function (event) {
        event.preventDefault();
        var desc = document.querySelector('#payment-description').value.trim();
        var amount = document.querySelector('#payment-amount').value.trim();
        if (USE_API) {
          await apiPost('/api/chats/' + encodeURIComponent(selected) + '/payments/', { description: desc, amount: amount });
        } else {
          var payments = getPaymentNotices();
          payments.push({
            id: 'pay-' + Date.now(), chat: selected, mentorId: activeMentor.id,
            studentName: activeThread.studentName || getFullName(user), description: desc,
            amount: formatPrice(amount), status: 'Ожидает подтверждения', createdAt: new Date().toLocaleDateString('ru-RU')
          });
          save('mmPaymentNotices', payments);
        }
        render();
        var notice = document.querySelector('#chat-notice');
        if (notice) {
          notice.textContent = 'Уведомление об оплате отправлено ментору. Ожидайте подтверждения.';
          notice.classList.add('show');
        }
      });
    }

    render();
  }

  function setupOrders() {
    var root = document.querySelector('#orders-root');
    if (!root) return;
    if (!isLoggedIn()) {
      root.innerHTML = '<div class="personal-card"><h1>Доступ к заказам</h1><p class="muted">Войдите в аккаунт, чтобы просматривать свои заказы.</p><div class="edit-actions"><a class="btn btn-primary" href="login.html">Войти</a></div></div>';
      return;
    }

    var mentorsMap = getMentors();
    var role = getRole();
    var orders = getOrders();
    var user = getUser();
    var reviews = getReviews();
    var statusFilter = localStorage.getItem('mmOrderFilter') || 'all';

    var filteredOrders = orders.filter(function (order) {
      return statusFilter === 'all' || order.status === statusFilter;
    });

    var title = role === 'mentor' ? 'Заказы учеников' : 'Мои заказы';
    var description = role === 'mentor' ? 'Занятия, которые вы проводите как ментор.' : 'История занятий и текущих договорённостей с менторами.';

    var cards = filteredOrders.length
      ? filteredOrders.map(function (order) {
          var mentorObj = mentorsMap[order.mentor];
          var person = role === 'mentor' ? (order.student || 'Ученик') : (mentorObj ? mentorObj.name : (order.mentorName || 'Ментор'));
          var statusClass = order.status === 'Завершён' ? 'done' : order.status === 'Отменён' ? 'cancelled' : 'progress';
          var existingReview = reviews.find(function (r) { return r.orderId === order.id; });
          var actions = '';
          if (order.status === 'В процессе') {
            actions = role === 'mentor'
              ? '<button class="btn btn-small btn-primary" data-order="complete" data-id="' + escapeHtml(order.id) + '">Завершить</button>' +
                '<button class="text-button" data-order="cancel" data-id="' + escapeHtml(order.id) + '">Отменить</button>'
              : '<button class="text-button" data-order="cancel" data-id="' + escapeHtml(order.id) + '">Отменить заказ</button>';
          }
          if (role === 'student' && order.status === 'Завершён' && !existingReview) {
            actions += '<button class="btn btn-small btn-primary" data-review-order="' + escapeHtml(order.id) + '">Оставить отзыв</button>';
          }
          if (existingReview) {
            actions += '<span class="muted">Отзыв оставлен: ★ ' + escapeHtml(existingReview.rating) + '/5</span>';
          }
          actions += '<a class="btn btn-small btn-outline" href="chat.html?mentor=' + encodeURIComponent(order.mentor || 'anna') + '">Открыть чат</a>';

          return '<article class="order-card">' +
            '<div>' +
              '<h3>' + escapeHtml(person) + '</h3>' +
              '<span class="status ' + statusClass + '">' + escapeHtml(order.status) + '</span>' +
              (order.createdAt ? '<span class="order-date"> · от ' + escapeHtml(order.createdAt) + '</span>' : '') +
            '</div>' +
            '<p>' + escapeHtml(order.description) + '</p>' +
            '<div class="order-side"><b class="order-price">' + formatPrice(order.price) + ' ₸</b><div class="order-actions">' + actions + '</div></div>' +
          '</article>';
        }).join('')
      : '<div class="empty-message" style="display:block">Заказов с таким статусом пока нет. Вы можете обсудить обучение с ментором в чате.</div>';

    root.innerHTML =
      '<div class="section-top"><div><h2>' + title + '</h2><p>' + description + '</p></div></div>' +
      '<div class="filter-row">' +
        ['all', 'В процессе', 'Завершён', 'Отменён'].map(function (st) {
          var label = st === 'all' ? 'Все заказы' : st;
          return '<button class="filter' + (statusFilter === st ? ' active' : '') + '" data-order-filter="' + escapeHtml(st) + '">' + escapeHtml(label) + '</button>';
        }).join('') +
      '</div>' +
      '<div class="orders-list">' + cards + '</div>' +
      '<form id="review-form" class="review-form">' +
        '<h2>Отзыв о менторе</h2>' +
        '<input id="review-order-id" type="hidden">' +
        '<label class="field"><span>Оценка</span>' +
          '<select id="review-rating">' +
            '<option value="5">5 — Отлично</option>' +
            '<option value="4">4 — Хорошо</option>' +
            '<option value="3">3 — Нормально</option>' +
            '<option value="2">2 — Слабо</option>' +
            '<option value="1">1 — Плохо</option>' +
          '</select>' +
        '</label>' +
        '<label class="field"><span>Текст отзыва</span><textarea id="review-text" required placeholder="Поделитесь впечатлениями о занятии..."></textarea></label>' +
        '<div class="edit-actions">' +
          '<button class="btn btn-primary" type="submit">Опубликовать отзыв</button>' +
          '<button id="cancel-review" class="btn btn-outline" type="button">Отмена</button>' +
        '</div>' +
      '</form>';

    document.querySelectorAll('[data-order-filter]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        localStorage.setItem('mmOrderFilter', btn.dataset.orderFilter);
        setupOrders();
      });
    });

    document.querySelectorAll('[data-order]').forEach(function (button) {
      button.addEventListener('click', async function () {
        var action = button.dataset.order;
        if (USE_API) {
          await apiPost('/api/orders/' + encodeURIComponent(button.dataset.id) + '/status/', { action: action });
        } else {
          var list = getOrders();
          var order = list.find(function (item) { return item.id === button.dataset.id; });
          if (!order || order.status !== 'В процессе') return;
          order.status = action === 'complete' ? 'Завершён' : 'Отменён';
          save('mmOrders', list);
        }
        addNotice(action === 'complete' ? 'Заказ завершён.' : 'Заказ отменён.');
        setupOrders();
      });
    });

    document.querySelectorAll('[data-review-order]').forEach(function (button) {
      button.addEventListener('click', function () {
        document.querySelector('#review-order-id').value = button.dataset.reviewOrder;
        document.querySelector('#review-form').classList.add('show');
        document.querySelector('#review-text').focus();
      });
    });

    var cancelReviewBtn = document.querySelector('#cancel-review');
    if (cancelReviewBtn) {
      cancelReviewBtn.addEventListener('click', function () {
        document.querySelector('#review-form').classList.remove('show');
      });
    }

    document.querySelector('#review-form').addEventListener('submit', async function (event) {
      event.preventDefault();
      var orderId = document.querySelector('#review-order-id').value;
      var rating = Number(document.querySelector('#review-rating').value);
      var text = document.querySelector('#review-text').value.trim();

      if (USE_API) {
        await apiPost('/api/orders/' + encodeURIComponent(orderId) + '/review/', { rating: rating, text: text });
      } else {
        var order = getOrders().find(function (item) { return item.id === orderId; });
        if (!order) return;
        var list = getReviews();
        list.unshift({
          id: 'review-' + Date.now(), orderId: order.id, mentor: order.mentor,
          author: getFullName(user), rating: rating, text: text,
          createdAt: new Date().toLocaleDateString('ru-RU'), hidden: false
        });
        save('mmReviews', list);
      }
      document.querySelector('#review-form').classList.remove('show');
      addNotice('Отзыв опубликован и добавлен в профиль ментора.');
      setupOrders();
    });
  }

  function setupAdmin() {
    var root = document.querySelector('#admin-root');
    if (!root) return;

    if (getRole() !== 'admin') {
      root.innerHTML =
        '<div class="personal-card admin-card">' +
          '<h1>Доступ ограничен</h1>' +
          '<p class="muted">Панель администратора доступна только пользователям с ролью «Администратор».</p>' +
          '<div class="edit-actions" style="margin-top:16px">' +
            '<button id="switch-to-admin" class="btn btn-primary" type="button">Войти как администратор (демо)</button>' +
            '<a class="btn btn-outline" href="index.html">На главную</a>' +
          '</div>' +
        '</div>';
      document.querySelector('#switch-to-admin').addEventListener('click', async function () {
        if (USE_API) {
          await apiPost('/api/auth/switch-role/', { role: 'admin' });
        } else {
          localStorage.setItem('mentorMatchRole', 'admin');
          localStorage.setItem('mmLoggedIn', 'true');
        }
        window.location.reload();
      });
      return;
    }

    var mentorsMap = getMentors();
    var users = getUsers();
    var blocked = getBlocked();
    var reviews = getReviews();
    var complaints = getComplaints();
    var orders = getOrders();
    var currentUser = getUser();

    root.innerHTML =
      '<div class="personal-card admin-card">' +
        '<div class="personal-head">' +
          '<div><h1>Панель администратора</h1><p>Управление пользователями, модерация профилей, отзывов и жалоб.</p></div>' +
          '<div class="role-buttons">' +
            '<button id="reset-demo-btn" class="btn btn-small btn-outline" type="button">Сбросить демо-данные</button>' +
            '<button id="exit-admin" class="btn btn-small btn-primary" type="button">Режим ученика</button>' +
          '</div>' +
        '</div>' +
        '<div class="admin-stats">' +
          '<div><span>Пользователи</span><b>' + users.length + '</b></div>' +
          '<div><span>Менторы</span><b>' + Object.keys(mentorsMap).length + '</b></div>' +
          '<div><span>Заказы</span><b>' + orders.length + '</b></div>' +
          '<div><span>Открытые жалобы</span><b>' + complaints.filter(function (c) { return c.status === 'Новая'; }).length + '</b></div>' +
        '</div>' +

        '<section class="admin-section">' +
          '<h2>Пользователи платформы</h2>' +
          '<div class="admin-list">' +
            users.map(function (u) {
              var roleText = u.role === 'mentor' ? 'Ментор' : u.role === 'admin' ? 'Администратор' : 'Ученик';
              return '<div class="admin-row">' +
                '<span><b>' + escapeHtml(getFullName(u)) + (u.blocked ? ' <span class="badge-danger">Заблокирован</span>' : '') + '</b>' +
                '<small>' + escapeHtml(u.email) + ' · ' + roleText + ' · с ' + escapeHtml(u.registered) + '</small></span>' +
                (u.id !== currentUser.id
                  ? '<button class="btn btn-small btn-outline" data-admin-user="' + escapeHtml(u.id) + '">' + (u.blocked ? 'Разблокировать' : 'Заблокировать') + '</button>'
                  : '<span class="muted">Текущий аккаунт</span>') +
              '</div>';
            }).join('') +
          '</div>' +
        '</section>' +

        '<section class="admin-section">' +
          '<h2>Модерация профилей менторов</h2>' +
          '<div class="admin-list">' +
            Object.keys(mentorsMap).map(function (id) {
              var m = mentorsMap[id];
              var isBlocked = Boolean(m.blocked) || blocked.indexOf(id) !== -1;
              return '<div class="admin-row">' +
                '<span><b>' + escapeHtml(m.name) + (isBlocked ? ' <span class="badge-danger">Скрыт / заблокирован</span>' : '') + '</b>' +
                '<small>' + escapeHtml(m.role) + ' · ' + escapeHtml(CATEGORY_LABELS[m.category] || 'Ментор') + '</small></span>' +
                '<div class="admin-row-actions">' +
                  '<a class="btn btn-small btn-outline" href="mentor.html?mentor=' + encodeURIComponent(id) + '">Профиль</a>' +
                  '<button class="btn btn-small ' + (isBlocked ? 'btn-primary' : 'btn-outline') + '" data-admin-block="' + escapeHtml(id) + '">' + (isBlocked ? 'Разблокировать' : 'Заблокировать') + '</button>' +
                '</div>' +
              '</div>';
            }).join('') +
          '</div>' +
        '</section>' +

        '<section class="admin-section">' +
          '<h2>Модерация отзывов</h2>' +
          '<div class="admin-list">' +
            (reviews.length ? reviews.map(function (review) {
              var mentorName = mentorsMap[review.mentor] ? mentorsMap[review.mentor].name : review.mentor;
              return '<div class="admin-row">' +
                '<span><b>' + escapeHtml(review.author) + ' → ' + escapeHtml(mentorName) + ' · ★ ' + escapeHtml(review.rating) + '/5' + (review.hidden ? ' <span class="badge-danger">Скрыт</span>' : '') + '</b>' +
                '<small>' + escapeHtml(review.text) + '</small></span>' +
                '<button class="btn btn-small btn-outline" data-admin-review="' + escapeHtml(review.id) + '">' + (review.hidden ? 'Восстановить' : 'Скрыть') + '</button>' +
              '</div>';
            }).join('') : '<p class="muted">Отзывов пока нет.</p>') +
          '</div>' +
        '</section>' +

        '<section class="admin-section">' +
          '<h2>Жалобы пользователей</h2>' +
          '<div class="admin-list">' +
            (complaints.length ? complaints.map(function (complaint) {
              return '<div class="admin-row">' +
                '<span><b>' + escapeHtml(complaint.target) + ' · ' + escapeHtml(complaint.status) + '</b>' +
                '<small>' + escapeHtml(complaint.reason ? complaint.reason + ': ' : '') + escapeHtml(complaint.text) + (complaint.author ? ' (от ' + escapeHtml(complaint.author) + ')' : '') + '</small></span>' +
                '<div class="admin-row-actions">' +
                  (complaint.status === 'Новая'
                    ? '<button class="btn btn-small btn-primary" data-admin-complaint="' + escapeHtml(complaint.id) + '" data-action="Рассмотрена">Рассмотрено</button>' +
                      '<button class="btn btn-small btn-outline" data-admin-complaint="' + escapeHtml(complaint.id) + '" data-action="Отклонена">Отклонить</button>'
                    : '<span class="muted">' + escapeHtml(complaint.status) + '</span>') +
                '</div>' +
              '</div>';
            }).join('') : '<p class="muted">Новых жалоб нет.</p>') +
          '</div>' +
        '</section>' +
      '</div>';

    document.querySelector('#exit-admin').addEventListener('click', async function () {
      if (USE_API) await apiPost('/api/auth/switch-role/', { role: 'student' });
      else localStorage.setItem('mentorMatchRole', 'student');
      window.location.href = 'profile.html';
    });

    document.querySelector('#reset-demo-btn').addEventListener('click', async function () {
      if (USE_API) {
        await apiPost('/api/admin/reset/', {});
      } else {
        resetLocalDemoData();
        localStorage.setItem('mentorMatchRole', 'admin');
      }
      addNotice('Демо-данные сброшены к исходному состоянию.');
      setupAdmin();
    });

    document.querySelectorAll('[data-admin-user]').forEach(function (button) {
      button.addEventListener('click', async function () {
        if (USE_API) {
          await apiPost('/api/admin/users/' + encodeURIComponent(button.dataset.adminUser) + '/toggle-block/', {});
        } else {
          var list = getUsers();
          var target = list.find(function (u) { return u.id === button.dataset.adminUser; });
          if (target) target.blocked = !target.blocked;
          save('mmUsers', list);
        }
        setupAdmin();
      });
    });

    document.querySelectorAll('[data-admin-block]').forEach(function (button) {
      button.addEventListener('click', async function () {
        var id = button.dataset.adminBlock;
        if (USE_API) {
          await apiPost('/api/admin/mentors/' + encodeURIComponent(id) + '/toggle-block/', {});
        } else {
          var next = getBlocked();
          if (next.indexOf(id) === -1) next.push(id);
          else next = next.filter(function (item) { return item !== id; });
          save('mmBlockedMentors', next);
        }
        setupAdmin();
      });
    });

    document.querySelectorAll('[data-admin-review]').forEach(function (button) {
      button.addEventListener('click', async function () {
        if (USE_API) {
          await apiPost('/api/admin/reviews/' + encodeURIComponent(button.dataset.adminReview) + '/toggle-hide/', {});
        } else {
          var list = getReviews();
          var item = list.find(function (review) { return review.id === button.dataset.adminReview; });
          if (item) item.hidden = !item.hidden;
          save('mmReviews', list);
        }
        setupAdmin();
      });
    });

    document.querySelectorAll('[data-admin-complaint]').forEach(function (button) {
      button.addEventListener('click', async function () {
        var actionStatus = button.dataset.action || 'Рассмотрена';
        if (USE_API) {
          await apiPost('/api/admin/complaints/' + encodeURIComponent(button.dataset.adminComplaint) + '/resolve/', { status: actionStatus });
        } else {
          var list = getComplaints();
          var item = list.find(function (c) { return c.id === button.dataset.adminComplaint; });
          if (item) item.status = actionStatus;
          save('mmComplaints', list);
        }
        setupAdmin();
      });
    });
  }

  setActiveNavigation();
  setupHeader();
  setupCatalog();
  setupAuth();
  setupMentorProfile();
  setupProfile();
  await setupChat();
  setupOrders();
  setupAdmin();
});
