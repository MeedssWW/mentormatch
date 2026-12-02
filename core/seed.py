from django.db import transaction
from .models import (
    Chat, Complaint, MentorProfile, MentorSkill, Message,
    Offer, Order, PaymentNotice, Review, Skill, StudentProfile, User,
)


SEED_MENTORS = [
    {
        'slug': 'anna',
        'first_name': 'Анна',
        'last_name': 'Крылова',
        'email': 'anna@example.ru',
        'specialization': 'Frontend-разработчик',
        'category': 'development',
        'card_description': 'Помогу собрать первое портфолио и разобраться с основами веб-разработки.',
        'description': 'Помогаю начинающим уверенно разобраться в веб-разработке и собрать первое портфолио.',
        'skills': ['HTML', 'CSS', 'JavaScript', 'React', 'Git'],
        'education': 'МГТУ им. Н. Э. Баумана, информационные системы и технологии, 2018.',
        'experience': [
            'Frontend-разработчик в продуктовой IT-команде — 4 года.',
            'Наставник на учебной программе по веб-разработке — 2 года.',
        ],
        'portfolio_link': 'https://github.com/anna-web',
        'github_link': 'https://github.com/anna-web',
        'extra_link': '',
        'certificates': ['Meta Front-End Developer Certificate'],
        'ready_offers': [
            {'id': 'pkg-anna-1', 'title': 'Индивидуальное занятие по HTML, CSS и JavaScript', 'duration': '60 мин', 'price': 15000},
            {'id': 'pkg-anna-2', 'title': 'Код-ревью учебного проекта и план развития', 'duration': '90 мин', 'price': 22000},
        ],
        'base_price': 15000,
        'base_rating': 4.9,
        'base_reviews_count': 16,
    },
    {
        'slug': 'mikhail',
        'first_name': 'Михаил',
        'last_name': 'Лебедев',
        'email': 'mikhail@example.ru',
        'specialization': 'UX/UI дизайнер',
        'category': 'design',
        'card_description': 'Научу превращать идеи в понятные интерфейсы и собирать дизайн-кейсы.',
        'description': 'Помогаю разбираться в интерфейсах, Figma и создавать понятные учебные кейсы.',
        'skills': ['Figma', 'UX', 'UI', 'Прототипы'],
        'education': 'Казахская академия искусств, дизайн среды, 2017.',
        'experience': [
            'UX/UI дизайнер в digital-студии — 5 лет.',
            'Провёл более 40 разборов учебных портфолио.',
        ],
        'portfolio_link': 'https://behance.net/mikhaildesign',
        'github_link': '',
        'extra_link': '',
        'certificates': ['Google UX Design Professional Certificate'],
        'ready_offers': [
            {'id': 'pkg-mikhail-1', 'title': 'Разбор портфолио и улучшение учебного кейса в Figma', 'duration': '60 мин', 'price': 20000},
        ],
        'base_price': 20000,
        'base_rating': 5.0,
        'base_reviews_count': 23,
    },
    {
        'slug': 'elena',
        'first_name': 'Елена',
        'last_name': 'Соколова',
        'email': 'elena@example.ru',
        'specialization': 'Преподаватель английского',
        'category': 'language',
        'card_description': 'Практика разговорного английского для учёбы, путешествий и работы.',
        'description': 'Провожу занятия по разговорному английскому в спокойном темпе и с практикой.',
        'skills': ['English', 'Speaking', 'B2–C1', 'Грамматика'],
        'education': 'КазУМОиМЯ, преподаватель английского языка, 2016.',
        'experience': [
            'Преподаватель английского языка — 8 лет.',
            'Подготовка к собеседованиям и международным экзаменам.',
        ],
        'portfolio_link': 'https://linkedin.com/in/elena-english',
        'github_link': '',
        'extra_link': '',
        'certificates': ['CELTA Cambridge English', 'IELTS 8.5'],
        'ready_offers': [
            {'id': 'pkg-elena-1', 'title': 'Разговорный английский для учёбы, путешествий и работы', 'duration': '60 мин', 'price': 12000},
        ],
        'base_price': 12000,
        'base_rating': 4.8,
        'base_reviews_count': 31,
    },
    {
        'slug': 'danil',
        'first_name': 'Данил',
        'last_name': 'Исаев',
        'email': 'danil@example.ru',
        'specialization': 'Python-разработчик',
        'category': 'development',
        'card_description': 'Подскажу, как писать чистый код и подготовить первые учебные проекты.',
        'description': 'Помогу разобраться в Python, алгоритмах и подготовить первые учебные проекты.',
        'skills': ['Python', 'Алгоритмы', 'Git', 'Django'],
        'education': 'КБТУ, информационные системы, 2019.',
        'experience': [
            'Python-разработчик в IT-компании — 4 года.',
            'Ментор начинающих разработчиков.',
        ],
        'portfolio_link': 'https://github.com/danil-python',
        'github_link': 'https://github.com/danil-python',
        'extra_link': '',
        'certificates': [],
        'ready_offers': [
            {'id': 'pkg-danil-1', 'title': 'Практическое занятие по Python и основам алгоритмов', 'duration': '60 мин', 'price': 18000},
        ],
        'base_price': 18000,
        'base_rating': 4.9,
        'base_reviews_count': 12,
    },
    {
        'slug': 'olga',
        'first_name': 'Ольга',
        'last_name': 'Громова',
        'email': 'olga@example.ru',
        'specialization': 'Графический дизайнер',
        'category': 'design',
        'card_description': 'Помогу освоить базу графического дизайна и подготовить первые работы.',
        'description': 'Помогаю освоить основы графического дизайна и подготовить первые работы в портфолио.',
        'skills': ['Брендинг', 'Illustrator', 'Композиция'],
        'education': 'КазНАИ им. Жургенова, графический дизайн, 2018.',
        'experience': [
            'Графический дизайнер — 6 лет.',
            'Создание визуальных систем для малого бизнеса.',
        ],
        'portfolio_link': 'https://behance.net/olga-graphics',
        'github_link': '',
        'extra_link': '',
        'certificates': [],
        'ready_offers': [
            {'id': 'pkg-olga-1', 'title': 'Основы графического дизайна и работа в Illustrator', 'duration': '60 мин', 'price': 14000},
        ],
        'base_price': 14000,
        'base_rating': 4.7,
        'base_reviews_count': 9,
    },
    {
        'slug': 'roman',
        'first_name': 'Роман',
        'last_name': 'Титов',
        'email': 'roman@example.ru',
        'specialization': 'Преподаватель немецкого',
        'category': 'language',
        'card_description': 'Объясняю грамматику простыми словами и помогаю говорить без страха.',
        'description': 'Объясняю немецкую грамматику простыми словами и помогаю говорить без страха.',
        'skills': ['Deutsch', 'A1–B1', 'Грамматика'],
        'education': 'КазУМОиМЯ, немецкий язык, 2015.',
        'experience': [
            'Преподаватель немецкого языка — 9 лет.',
            'Автор разговорного клуба для начинающих.',
        ],
        'portfolio_link': 'https://roman-deutsch.example',
        'github_link': '',
        'extra_link': '',
        'certificates': ['Goethe-Zertifikat C2'],
        'ready_offers': [
            {'id': 'pkg-roman-1', 'title': 'Индивидуальное занятие по немецкому языку для уровней A1–B1', 'duration': '60 мин', 'price': 11000},
        ],
        'base_price': 11000,
        'base_rating': 4.9,
        'base_reviews_count': 16,
    },
]


def sync_mentor_skills(mentor_profile: MentorProfile, skill_names: list[str]) -> None:
    clean_names = []
    seen = set()
    for raw in skill_names:
        name = str(raw or '').strip()
        if not name or name.lower() in seen:
            continue
        seen.add(name.lower())
        clean_names.append(name)

    MentorSkill.objects.filter(mentor=mentor_profile).delete()
    for name in clean_names:
        skill, _ = Skill.objects.get_or_create(name=name)
        MentorSkill.objects.create(mentor=mentor_profile, skill=skill)


@transaction.atomic
def ensure_seed_data(force_reset: bool = False) -> None:
    if force_reset:
        Complaint.objects.all().delete()
        Review.objects.all().delete()
        Order.objects.all().delete()
        PaymentNotice.objects.all().delete()
        Offer.objects.all().delete()
        Message.objects.all().delete()
        Chat.objects.all().delete()
        MentorSkill.objects.all().delete()
        MentorProfile.objects.all().delete()
        StudentProfile.objects.all().delete()
        Skill.objects.all().delete()
        User.objects.all().delete()

    if User.objects.exists():
        return

    student_user = User(
        first_name='Максим',
        last_name='Сергеев',
        email='maxim@example.ru',
        role='student',
    )
    student_user.set_password('123456')
    student_user.save()
    student_profile = StudentProfile.objects.create(
        user=student_user,
        description='Хочу получить практические знания и собрать сильное портфолио.',
        learning_interests='Веб-разработка, английский',
        preferred_category='all',
    )

    darya_user = User(
        first_name='Дарья',
        last_name='Павлова',
        email='darya@example.ru',
        role='student',
    )
    darya_user.set_password('123456')
    darya_user.save()
    darya_profile = StudentProfile.objects.create(
        user=darya_user,
        description='Изучаю UX/UI дизайн.',
        learning_interests='Figma, UX/UI',
        preferred_category='design',
    )

    admin_user = User(
        first_name='Алия',
        last_name='Нурланова',
        email='admin@mentormatch.ru',
        role='admin',
    )
    admin_user.set_password('admin123')
    admin_user.save()

    mentors_by_slug = {}
    for item in SEED_MENTORS:
        u = User(
            first_name=item['first_name'],
            last_name=item['last_name'],
            email=item['email'],
            role='mentor',
        )
        u.set_password('123456')
        u.save()
        mp = MentorProfile.objects.create(
            slug=item['slug'],
            user=u,
            specialization=item['specialization'],
            category=item['category'],
            card_description=item['card_description'],
            description=item['description'],
            education=item['education'],
            experience=item['experience'],
            portfolio_link=item['portfolio_link'],
            github_link=item['github_link'],
            extra_link=item['extra_link'],
            certificates=item['certificates'],
            ready_offers=item['ready_offers'],
            base_price=item['base_price'],
            base_rating=item['base_rating'],
            base_reviews_count=item['base_reviews_count'],
            published=True,
        )
        sync_mentor_skills(mp, item['skills'])
        mentors_by_slug[item['slug']] = mp

    # Seed chats
    chat_anna = Chat.objects.create(slug='anna', student=student_profile, mentor=mentors_by_slug['anna'])
    Message.objects.create(chat=chat_anna, sender=mentors_by_slug['anna'].user, sender_role='mentor', message_text='Здравствуйте! Чем я могу помочь?')
    Message.objects.create(chat=chat_anna, sender=student_user, sender_role='student', message_text='Хочу начать обучение и узнать условия занятия.')

    chat_mikhail = Chat.objects.create(slug='mikhail', student=darya_profile, mentor=mentors_by_slug['mikhail'])
    Message.objects.create(chat=chat_mikhail, sender=darya_user, sender_role='student', message_text='Здравствуйте! Можно получить разбор портфолио?')
    Message.objects.create(chat=chat_mikhail, sender=mentors_by_slug['mikhail'].user, sender_role='mentor', message_text='Да, присылайте ссылку на работы.')

    # Seed orders
    Order.objects.create(
        student=student_profile,
        mentor=mentors_by_slug['anna'],
        description='Основы JavaScript: переменные, функции и работа с DOM.',
        price=15000,
        status=Order.STATUS_IN_PROGRESS,
    )
    Order.objects.create(
        student=student_profile,
        mentor=mentors_by_slug['elena'],
        description='Разговорный английский для подготовки к собеседованию.',
        price=30000,
        status=Order.STATUS_COMPLETED,
    )
    Order.objects.create(
        student=student_profile,
        mentor=mentors_by_slug['mikhail'],
        description='Разбор портфолио и улучшение учебного кейса в Figma.',
        price=20000,
        status=Order.STATUS_CANCELLED,
    )

    # Seed reviews
    ivan_user = User(first_name='Иван', last_name='П.', email='ivan@example.ru', role='student')
    ivan_user.set_password('123456')
    ivan_user.save()
    ivan_profile = StudentProfile.objects.create(user=ivan_user)

    maria_user = User(first_name='Мария', last_name='К.', email='maria@example.ru', role='student')
    maria_user.set_password('123456')
    maria_user.save()
    maria_profile = StudentProfile.objects.create(user=maria_user)

    Review.objects.create(
        student=ivan_profile,
        mentor=mentors_by_slug['anna'],
        rating=5,
        comment='Анна помогла разобрать JavaScript с самых основ. После занятий стало намного понятнее, как устроен код.',
    )
    Review.objects.create(
        student=maria_profile,
        mentor=mentors_by_slug['anna'],
        rating=5,
        comment='Понравился спокойный темп и много практики. Собрала свой первый лендинг.',
    )
    Review.objects.create(
        student=darya_profile,
        mentor=mentors_by_slug['mikhail'],
        rating=5,
        comment='Получился понятный план, как улучшить портфолио.',
    )
