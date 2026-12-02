import json
import re
from pathlib import Path

from django.conf import settings
from django.db import transaction
from django.http import FileResponse, Http404, JsonResponse
from django.utils import timezone
from django.views.decorators.csrf import ensure_csrf_cookie
from django.views.decorators.http import require_GET, require_POST

from .models import (
    Chat, Complaint, MentorProfile, Message, Offer, Order,
    PaymentNotice, Review, StudentProfile, User,
)
from .seed import ensure_seed_data, sync_mentor_skills


ALLOWED_PAGES = {
    'index.html', 'mentor.html', 'chat.html', 'orders.html',
    'profile.html', 'admin.html', 'login.html', 'register.html',
}
ALLOWED_ASSETS = {'style.css', 'script.js'}


def _format_price(num: int) -> str:
    return f'{int(num):,}'.replace(',', ' ')


def _initials(first_name: str, last_name: str) -> str:
    a = (first_name or '').strip()[:1]
    b = (last_name or '').strip()[:1]
    return (a + b).upper() or 'MM'


def _parse_json(request) -> dict:
    try:
        return json.loads(request.body.decode('utf-8') or '{}')
    except (ValueError, UnicodeDecodeError):
        return {}


def _get_session_context(request):
    ensure_seed_data()
    if request.session.get('logged_in') is False:
        return None, 'student', False

    user_id = request.session.get('user_id')
    user = User.objects.filter(user_id=user_id).first() if user_id else None
    if not user:
        user = User.objects.filter(email='maxim@example.ru').first() or User.objects.first()
        if user:
            request.session['user_id'] = user.user_id
            request.session['logged_in'] = True
            request.session['active_role'] = user.role
    if not user:
        return None, 'student', False

    active_role = request.session.get('active_role') or user.role
    return user, active_role, True


def _ensure_student_profile(user: User) -> StudentProfile:
    sp = getattr(user, 'student_profile', None)
    if sp:
        return sp
    sp, _ = StudentProfile.objects.get_or_create(user=user)
    return sp


def _serialize_mentor(mp: MentorProfile) -> dict:
    skills = [ms.skill.name for ms in mp.mentor_skills.select_related('skill').all()]
    all_reviews = list(mp.reviews.all())
    visible_reviews = [r for r in all_reviews if not r.hidden]
    seed_comments_count = len([r for r in all_reviews if r.order_id is None])
    visible_seed_count = len([r for r in visible_reviews if r.order_id is None])
    extra_reviews = [r for r in visible_reviews if r.order_id is not None]

    total_count = mp.base_reviews_count + visible_seed_count + len(extra_reviews)
    avg = mp.base_rating
    if total_count > 0 and extra_reviews:
        prev_sum = (mp.base_reviews_count + visible_seed_count) * mp.base_rating
        extra_sum = sum(r.rating for r in extra_reviews)
        avg = (prev_sum + extra_sum) / total_count
    elif total_count == 0:
        avg = 5.0

    return {
        'id': mp.slug,
        'dbId': mp.mentor_id,
        'firstName': mp.user.first_name,
        'lastName': mp.user.last_name,
        'name': mp.user.full_name,
        'initials': _initials(mp.user.first_name, mp.user.last_name),
        'role': mp.specialization,
        'category': mp.category,
        'cardDescription': mp.card_description or mp.description,
        'description': mp.description,
        'skills': skills,
        'education': mp.education,
        'experience': mp.experience or [],
        'portfolio': mp.portfolio_link,
        'github': mp.github_link,
        'extraLink': mp.extra_link,
        'certificates': mp.certificates or [],
        'offers': mp.ready_offers or [],
        'price': _format_price(mp.base_price),
        'baseRating': mp.base_rating,
        'baseReviewsCount': mp.base_reviews_count,
        'rating': f'{avg:.1f}',
        'reviewsCount': total_count,
        'published': mp.published,
        'blocked': mp.is_blocked,
    }


def _serialize_user(user: User) -> dict:
    sp = getattr(user, 'student_profile', None)
    mp = getattr(user, 'mentor_profile', None)
    return {
        'id': str(user.user_id),
        'firstName': user.first_name,
        'lastName': user.last_name,
        'email': user.email,
        'role': user.role,
        'mentorId': mp.slug if mp else f'mentor-u-{user.user_id}',
        'preferredCategory': sp.preferred_category if sp else 'all',
        'interests': sp.learning_interests if sp else '',
        'about': sp.description if sp else '',
        'registered': timezone.localtime(user.created_at).strftime('%d.%m.%Y'),
        'blocked': user.is_blocked,
        'notificationsEnabled': user.notifications_enabled,
    }


def _serialize_state(request) -> dict:
    user, active_role, logged_in = _get_session_context(request)

    mentors_qs = MentorProfile.objects.select_related('user').prefetch_related('mentor_skills__skill', 'reviews').all()
    mentors_map = {}
    blocked_mentors = []
    for mp in mentors_qs:
        mentors_map[mp.slug] = _serialize_mentor(mp)
        if mp.is_blocked:
            blocked_mentors.append(mp.slug)

    reviews_qs = Review.objects.select_related('student__user', 'mentor').all()
    reviews_list = [
        {
            'id': str(r.review_id),
            'orderId': str(r.order_id) if r.order_id else None,
            'mentor': r.mentor.slug,
            'author': r.student.user.full_name,
            'rating': r.rating,
            'text': r.comment,
            'createdAt': timezone.localtime(r.created_at).strftime('%d.%m.%Y'),
            'hidden': r.hidden,
        }
        for r in reviews_qs
    ]

    chats_map = {}
    offers_list = []
    payments_list = []
    orders_list = []

    if logged_in and user:
        chats_qs = Chat.objects.select_related('student__user', 'mentor__user').prefetch_related('messages', 'offers', 'payment_notices').all()
        for ch in chats_qs:
            chats_map[ch.slug] = {
                'id': ch.slug,
                'mentorId': ch.mentor.slug,
                'studentName': ch.student.user.full_name,
                'messages': [
                    {
                        'sender': msg.sender_role,
                        'text': msg.message_text,
                        'time': timezone.localtime(msg.sent_at).strftime('%H:%M'),
                    }
                    for msg in ch.messages.all()
                ],
            }
            for of in ch.offers.all():
                offers_list.append({
                    'id': str(of.offer_id),
                    'chat': ch.slug,
                    'mentorId': of.mentor.slug,
                    'description': of.description,
                    'amount': _format_price(of.amount),
                    'card': of.card_number,
                    'status': of.status,
                    'createdAt': timezone.localtime(of.created_at).strftime('%d.%m.%Y'),
                })
            for pn in ch.payment_notices.all():
                payments_list.append({
                    'id': str(pn.payment_id),
                    'chat': ch.slug,
                    'mentorId': pn.mentor.slug,
                    'studentName': pn.student.user.full_name,
                    'description': pn.description,
                    'amount': _format_price(pn.amount),
                    'status': pn.status,
                    'createdAt': timezone.localtime(pn.created_at).strftime('%d.%m.%Y'),
                })

        orders_qs = Order.objects.select_related('student__user', 'mentor__user').all()
        for ord_obj in orders_qs:
            orders_list.append({
                'id': str(ord_obj.order_id),
                'offerId': str(ord_obj.offer_id) if ord_obj.offer_id else None,
                'paymentId': str(ord_obj.payment_notice_id) if ord_obj.payment_notice_id else None,
                'mentor': ord_obj.mentor.slug,
                'mentorName': ord_obj.mentor.user.full_name,
                'student': ord_obj.student.user.full_name,
                'description': ord_obj.description,
                'price': _format_price(ord_obj.price),
                'status': ord_obj.status,
                'createdAt': timezone.localtime(ord_obj.created_at).strftime('%d.%m.%Y'),
                'fromOffer': bool(ord_obj.offer_id),
            })

    payload = {
        'backend': 'django',
        'loggedIn': logged_in,
        'activeRole': active_role,
        'currentUser': _serialize_user(user) if (logged_in and user) else None,
        'mentors': mentors_map,
        'blockedMentors': blocked_mentors,
        'chats': chats_map,
        'offers': offers_list,
        'paymentNotices': payments_list,
        'orders': orders_list,
        'reviews': reviews_list,
    }

    # NFR-04: restrict sensitive user list and complaints strictly to admin role
    if logged_in and active_role == 'admin':
        payload['users'] = [_serialize_user(u) for u in User.objects.select_related('student_profile', 'mentor_profile').all()]
        payload['complaints'] = [
            {
                'id': str(c.complaint_id),
                'mentorId': c.mentor.slug,
                'target': c.mentor.user.full_name,
                'author': c.author.full_name if c.author else 'Аноним',
                'reason': c.reason,
                'text': c.text,
                'status': c.status,
                'createdAt': timezone.localtime(c.created_at).strftime('%d.%m.%Y'),
            }
            for c in Complaint.objects.select_related('mentor__user', 'author').all()
        ]

    return payload


@ensure_csrf_cookie
@require_GET
def serve_page(request, page: str = 'index.html'):
    if page not in ALLOWED_PAGES:
        raise Http404('Страница не найдена')
    file_path = Path(settings.BASE_DIR) / page
    if not file_path.is_file():
        raise Http404('Файл не найден')
    return FileResponse(open(file_path, 'rb'), content_type='text/html; charset=utf-8')


@require_GET
def serve_asset(request, filename: str):
    if filename not in ALLOWED_ASSETS:
        raise Http404('Файл не найден')
    file_path = Path(settings.BASE_DIR) / filename
    if not file_path.is_file():
        raise Http404('Файл не найден')
    ct = 'text/css; charset=utf-8' if filename.endswith('.css') else 'application/javascript; charset=utf-8'
    return FileResponse(open(file_path, 'rb'), content_type=ct)


@ensure_csrf_cookie
@require_GET
def api_bootstrap(request):
    return JsonResponse(_serialize_state(request))


@require_POST
def api_register(request):
    ensure_seed_data()
    data = _parse_json(request)
    first_name = str(data.get('firstName', '')).strip()
    last_name = str(data.get('lastName', '')).strip()
    email = str(data.get('email', '')).strip().lower()
    password = str(data.get('password', ''))
    role = data.get('role', 'student')
    if role not in ('student', 'mentor'):
        role = 'student'

    if not first_name or not last_name or not email or len(password) < 6:
        return JsonResponse({'error': 'Заполните все поля. Пароль — от 6 символов.'}, status=400)
    if User.objects.filter(email__iexact=email).exists():
        return JsonResponse({'error': 'Пользователь с такой электронной почтой уже зарегистрирован.'}, status=400)

    with transaction.atomic():
        user = User(first_name=first_name, last_name=last_name, email=email, role=role)
        user.set_password(password)
        user.save()

        if role == 'mentor':
            mp = MentorProfile.objects.create(
                slug=f'mentor-u-{user.user_id}',
                user=user,
                specialization='Ментор',
                category='development',
                published=False,
            )
            sync_mentor_skills(mp, ['HTML', 'CSS', 'JavaScript'])
        else:
            StudentProfile.objects.create(user=user, learning_interests='Пока не указаны')

    request.session['user_id'] = user.user_id
    request.session['logged_in'] = True
    request.session['active_role'] = user.role
    return JsonResponse(_serialize_state(request))


@require_POST
def api_login(request):
    ensure_seed_data()
    data = _parse_json(request)
    email = str(data.get('email', '')).strip().lower()
    password = str(data.get('password', ''))
    user = User.objects.filter(email__iexact=email).first()
    if not user or not user.verify_password(password):
        return JsonResponse({'error': 'Проверьте электронную почту и пароль.'}, status=400)
    if user.is_blocked:
        return JsonResponse({'error': 'Учётная запись заблокирована администратором.'}, status=403)

    request.session['user_id'] = user.user_id
    request.session['logged_in'] = True
    request.session['active_role'] = user.role
    return JsonResponse(_serialize_state(request))


@require_POST
def api_logout(request):
    request.session['logged_in'] = False
    return JsonResponse({'ok': True})


@require_POST
def api_demo_login(request):
    ensure_seed_data()
    data = _parse_json(request)
    target_role = data.get('role', 'student')
    if target_role not in ('student', 'mentor', 'admin'):
        target_role = 'student'
    user = User.objects.filter(role=target_role, is_blocked=False).first() or User.objects.first()
    request.session['user_id'] = user.user_id
    request.session['logged_in'] = True
    request.session['active_role'] = target_role
    return JsonResponse(_serialize_state(request))


@require_POST
def api_switch_role(request):
    user, _, _ = _get_session_context(request)
    if not user:
        return JsonResponse({'error': 'Требуется вход в систему.'}, status=401)
    data = _parse_json(request)
    next_role = data.get('role', 'student')
    if next_role not in ('student', 'mentor', 'admin'):
        return JsonResponse({'error': 'Недопустимая роль.'}, status=400)
    request.session['active_role'] = next_role
    request.session['logged_in'] = True
    return JsonResponse(_serialize_state(request))


@require_POST
def api_save_student_profile(request):
    user, _, logged_in = _get_session_context(request)
    if not logged_in or not user:
        return JsonResponse({'error': 'Требуется вход в систему.'}, status=401)
    data = _parse_json(request)
    user.first_name = str(data.get('firstName', user.first_name)).strip() or user.first_name
    user.last_name = str(data.get('lastName', user.last_name)).strip() or user.last_name
    if 'notificationsEnabled' in data:
        user.notifications_enabled = bool(data['notificationsEnabled'])
    user.save()

    sp = _ensure_student_profile(user)
    sp.preferred_category = str(data.get('preferredCategory', sp.preferred_category))
    sp.learning_interests = str(data.get('interests', sp.learning_interests)).strip() or 'Пока не указаны'
    sp.description = str(data.get('about', sp.description)).strip()
    sp.save()
    return JsonResponse(_serialize_state(request))


@require_POST
def api_save_mentor_profile(request):
    user, _, logged_in = _get_session_context(request)
    if not logged_in or not user:
        return JsonResponse({'error': 'Требуется вход в систему.'}, status=401)
    data = _parse_json(request)
    slug = str(data.get('mentorId', '')).strip()

    with transaction.atomic():
        mp = MentorProfile.objects.select_related('user').filter(slug=slug).first() if slug else None
        if not mp:
            target_slug = slug or f'mentor-u-{user.user_id}'
            mp, _ = MentorProfile.objects.get_or_create(
                user=user,
                defaults={'slug': target_slug},
            )

        target_user = mp.user
        f_name = str(data.get('firstName', target_user.first_name)).strip()
        l_name = str(data.get('lastName', target_user.last_name)).strip()
        if f_name:
            target_user.first_name = f_name
        if l_name:
            target_user.last_name = l_name
        target_user.save()

        mp.specialization = str(data.get('role', mp.specialization)).strip() or 'Ментор'
        category = str(data.get('category', mp.category))
        mp.category = category if category in ('development', 'design', 'language') else 'development'
        mp.card_description = str(data.get('cardDescription', '')).strip()[:200]
        mp.description = str(data.get('description', '')).strip()
        mp.education = str(data.get('education', '')).strip()
        mp.experience = [str(x).strip() for x in (data.get('experience') or []) if str(x).strip()]
        mp.github_link = str(data.get('github', '')).strip()
        mp.portfolio_link = str(data.get('portfolio', '')).strip() or mp.github_link
        mp.extra_link = str(data.get('extraLink', '')).strip()
        mp.certificates = [str(x).strip() for x in (data.get('certificates') or []) if str(x).strip()]

        raw_offers = data.get('offers') or []
        clean_offers = []
        for idx, o in enumerate(raw_offers):
            title = str(o.get('title', '')).strip()
            price_digits = re.sub(r'\D', '', str(o.get('price', '')))
            price_val = int(price_digits) if price_digits else 0
            if title and price_val > 0:
                clean_offers.append({
                    'id': str(o.get('id') or f'pkg-{mp.mentor_id}-{idx}'),
                    'title': title,
                    'duration': str(o.get('duration') or '60 мин').strip(),
                    'price': price_val,
                })
        mp.ready_offers = clean_offers
        if clean_offers:
            mp.base_price = min(o['price'] for o in clean_offers)
        mp.published = bool(data.get('published', True))
        mp.save()

        sync_mentor_skills(mp, data.get('skills') or [])

    return JsonResponse(_serialize_state(request))


@require_POST
def api_ensure_chat(request, slug: str):
    user, _, logged_in = _get_session_context(request)
    if not logged_in or not user:
        return JsonResponse({'error': 'Требуется вход в систему.'}, status=401)
    mp = MentorProfile.objects.filter(slug=slug).first() or MentorProfile.objects.first()
    if not mp:
        return JsonResponse({'error': 'Ментор не найден.'}, status=404)

    chat = Chat.objects.filter(slug=mp.slug).first()
    if not chat:
        sp = _ensure_student_profile(user)
        chat = Chat.objects.create(slug=mp.slug, student=sp, mentor=mp)
    return JsonResponse(_serialize_state(request))


@require_POST
def api_send_message(request, slug: str):
    user, active_role, logged_in = _get_session_context(request)
    if not logged_in or not user:
        return JsonResponse({'error': 'Требуется вход в систему.'}, status=401)
    chat = Chat.objects.filter(slug=slug).first()
    if not chat:
        return JsonResponse({'error': 'Чат не найден.'}, status=404)

    data = _parse_json(request)
    text = str(data.get('text', '')).strip()
    if not text:
        return JsonResponse({'error': 'Сообщение не может быть пустым.'}, status=400)

    sender_role = 'mentor' if active_role == 'mentor' else 'student'
    Message.objects.create(
        chat=chat,
        sender=user,
        sender_role=sender_role,
        message_text=text[:500],
    )
    return JsonResponse(_serialize_state(request))


@require_POST
def api_create_offer(request, slug: str):
    user, active_role, logged_in = _get_session_context(request)
    if not logged_in or not user:
        return JsonResponse({'error': 'Требуется вход в систему.'}, status=401)
    if active_role != 'mentor':
        return JsonResponse({'error': 'Создавать оффер может только ментор.'}, status=403)
    chat = Chat.objects.select_related('mentor').filter(slug=slug).first()
    if not chat:
        return JsonResponse({'error': 'Чат не найден.'}, status=404)

    data = _parse_json(request)
    desc = str(data.get('description', '')).strip()
    amount_digits = re.sub(r'\D', '', str(data.get('amount', '')))
    amount = int(amount_digits) if amount_digits else 0
    card_digits = re.sub(r'\D', '', str(data.get('card', '')))

    if len(desc) < 3 or len(desc) > 500:
        return JsonResponse({'error': 'Описание должно содержать от 3 до 500 символов.'}, status=400)
    if amount <= 0:
        return JsonResponse({'error': 'Укажите сумму больше 0.'}, status=400)
    if len(card_digits) != 16:
        return JsonResponse({'error': 'Введите корректный 16-значный номер карты.'}, status=400)
    if Offer.objects.filter(chat=chat, status=Offer.STATUS_SENT).exists():
        return JsonResponse({'error': 'В этом чате уже есть активный оффер в статусе «Отправлен».'}, status=400)

    formatted_card = ' '.join(card_digits[i:i + 4] for i in range(0, 16, 4))
    Offer.objects.create(
        chat=chat,
        mentor=chat.mentor,
        description=desc,
        amount=amount,
        card_number=formatted_card,
        status=Offer.STATUS_SENT,
    )
    return JsonResponse(_serialize_state(request))


@require_POST
def api_offer_action(request, offer_id: int):
    user, active_role, logged_in = _get_session_context(request)
    if not logged_in or not user:
        return JsonResponse({'error': 'Требуется вход в систему.'}, status=401)
    data = _parse_json(request)
    action = data.get('action')

    with transaction.atomic():
        offer = Offer.objects.select_for_update().select_related('chat__student', 'mentor').filter(offer_id=offer_id).first()
        if not offer:
            return JsonResponse({'error': 'Оффер не найден.'}, status=404)
        if offer.status != Offer.STATUS_SENT:
            return JsonResponse({'error': 'Этот оффер уже обработан.'}, status=400)

        if action == 'accept':
            if active_role != 'student':
                return JsonResponse({'error': 'Принять оффер может только ученик.'}, status=403)
            offer.status = Offer.STATUS_ACCEPTED
            offer.save()
            Order.objects.get_or_create(
                offer=offer,
                defaults={
                    'student': offer.chat.student,
                    'mentor': offer.mentor,
                    'description': offer.description,
                    'price': offer.amount,
                    'status': Order.STATUS_IN_PROGRESS,
                },
            )
        elif action == 'reject':
            if active_role != 'student':
                return JsonResponse({'error': 'Отклонить оффер может только ученик.'}, status=403)
            offer.status = Offer.STATUS_REJECTED
            offer.save()
        elif action == 'withdraw':
            if active_role != 'mentor':
                return JsonResponse({'error': 'Отозвать оффер может только ментор.'}, status=403)
            offer.status = Offer.STATUS_WITHDRAWN
            offer.save()
        else:
            return JsonResponse({'error': 'Неизвестное действие.'}, status=400)

    return JsonResponse(_serialize_state(request))


@require_POST
def api_create_payment_notice(request, slug: str):
    user, active_role, logged_in = _get_session_context(request)
    if not logged_in or not user:
        return JsonResponse({'error': 'Требуется вход в систему.'}, status=401)
    chat = Chat.objects.select_related('student', 'mentor').filter(slug=slug).first()
    if not chat:
        return JsonResponse({'error': 'Чат не найден.'}, status=404)

    data = _parse_json(request)
    desc = str(data.get('description', '')).strip() or 'Индивидуальное обучение с ментором'
    amount_digits = re.sub(r'\D', '', str(data.get('amount', '')))
    amount = int(amount_digits) if amount_digits else 0
    if amount <= 0:
        return JsonResponse({'error': 'Укажите сумму больше 0.'}, status=400)

    PaymentNotice.objects.create(
        chat=chat,
        student=chat.student,
        mentor=chat.mentor,
        description=desc[:500],
        amount=amount,
        status=PaymentNotice.STATUS_PENDING,
    )
    return JsonResponse(_serialize_state(request))


@require_POST
def api_payment_action(request, payment_id: int):
    user, active_role, logged_in = _get_session_context(request)
    if not logged_in or not user:
        return JsonResponse({'error': 'Требуется вход в систему.'}, status=401)
    if active_role != 'mentor':
        return JsonResponse({'error': 'Подтверждать оплату может только ментор.'}, status=403)
    data = _parse_json(request)
    action = data.get('action')

    with transaction.atomic():
        notice = PaymentNotice.objects.select_for_update().select_related('student', 'mentor').filter(payment_id=payment_id).first()
        if not notice:
            return JsonResponse({'error': 'Уведомление не найдено.'}, status=404)
        if notice.status != PaymentNotice.STATUS_PENDING:
            return JsonResponse({'error': 'Уведомление уже обработано.'}, status=400)

        if action == 'confirm':
            notice.status = PaymentNotice.STATUS_CONFIRMED
            notice.save()
            existing = Order.objects.filter(
                student=notice.student,
                mentor=notice.mentor,
                status=Order.STATUS_IN_PROGRESS,
                payment_notice__isnull=True,
                offer__isnull=False,
                price=notice.amount,
            ).first()
            if existing:
                existing.payment_notice = notice
                existing.save()
            else:
                Order.objects.get_or_create(
                    payment_notice=notice,
                    defaults={
                        'student': notice.student,
                        'mentor': notice.mentor,
                        'description': notice.description,
                        'price': notice.amount,
                        'status': Order.STATUS_IN_PROGRESS,
                    },
                )
        else:
            notice.status = PaymentNotice.STATUS_DENIED
            notice.save()

    return JsonResponse(_serialize_state(request))


@require_POST
def api_order_status(request, order_id: int):
    user, active_role, logged_in = _get_session_context(request)
    if not logged_in or not user:
        return JsonResponse({'error': 'Требуется вход в систему.'}, status=401)
    data = _parse_json(request)
    action = data.get('action')

    order = Order.objects.filter(order_id=order_id).first()
    if not order:
        return JsonResponse({'error': 'Заказ не найден.'}, status=404)
    if order.status != Order.STATUS_IN_PROGRESS:
        return JsonResponse({'error': 'Нельзя изменить статус завершённого или отменённого заказа.'}, status=400)

    if action == 'complete':
        if active_role != 'mentor':
            return JsonResponse({'error': 'Завершить заказ может только ментор.'}, status=403)
        order.status = Order.STATUS_COMPLETED
    elif action == 'cancel':
        order.status = Order.STATUS_CANCELLED
    else:
        return JsonResponse({'error': 'Неизвестное действие.'}, status=400)
    order.save()
    return JsonResponse(_serialize_state(request))


@require_POST
def api_create_review(request, order_id: int):
    user, _, logged_in = _get_session_context(request)
    if not logged_in or not user:
        return JsonResponse({'error': 'Требуется вход в систему.'}, status=401)
    order = Order.objects.select_related('student', 'mentor').filter(order_id=order_id).first()
    if not order:
        return JsonResponse({'error': 'Заказ не найден.'}, status=404)
    if order.status != Order.STATUS_COMPLETED:
        return JsonResponse({'error': 'Отзыв можно оставить только после завершения заказа.'}, status=400)
    if Review.objects.filter(order=order).exists():
        return JsonResponse({'error': 'Отзыв к этому заказу уже оставлен.'}, status=400)

    data = _parse_json(request)
    rating = max(1, min(5, int(data.get('rating', 5))))
    comment = str(data.get('text', '')).strip()
    if not comment:
        return JsonResponse({'error': 'Введите текст отзыва.'}, status=400)

    sp = _ensure_student_profile(user)
    Review.objects.create(
        order=order,
        student=sp,
        mentor=order.mentor,
        rating=rating,
        comment=comment,
    )
    return JsonResponse(_serialize_state(request))


@require_POST
def api_create_complaint(request, slug: str):
    user, _, logged_in = _get_session_context(request)
    mp = MentorProfile.objects.filter(slug=slug).first()
    if not mp:
        return JsonResponse({'error': 'Ментор не найден.'}, status=404)
    data = _parse_json(request)
    reason = str(data.get('reason', 'Жалоба на профиль')).strip()
    text = str(data.get('text', '')).strip()
    if not text:
        return JsonResponse({'error': 'Опишите причину жалобы.'}, status=400)
    Complaint.objects.create(
        mentor=mp,
        author=user if logged_in else None,
        reason=reason[:120],
        text=text,
        status='Новая',
    )
    return JsonResponse(_serialize_state(request))


def _require_admin(request):
    user, active_role, logged_in = _get_session_context(request)
    if not logged_in or not user or active_role != 'admin':
        return False
    return True


@require_POST
def api_admin_toggle_user_block(request, user_id: int):
    if not _require_admin(request):
        return JsonResponse({'error': 'Доступ только для администратора.'}, status=403)
    target = User.objects.filter(user_id=user_id).first()
    if target:
        target.is_blocked = not target.is_blocked
        target.save()
    return JsonResponse(_serialize_state(request))


@require_POST
def api_admin_toggle_mentor_block(request, slug: str):
    if not _require_admin(request):
        return JsonResponse({'error': 'Доступ только для администратора.'}, status=403)
    mp = MentorProfile.objects.filter(slug=slug).first()
    if mp:
        mp.is_blocked = not mp.is_blocked
        mp.save()
    return JsonResponse(_serialize_state(request))


@require_POST
def api_admin_toggle_review_hide(request, review_id: int):
    if not _require_admin(request):
        return JsonResponse({'error': 'Доступ только для администратора.'}, status=403)
    rev = Review.objects.filter(review_id=review_id).first()
    if rev:
        rev.hidden = not rev.hidden
        rev.save()
    return JsonResponse(_serialize_state(request))


@require_POST
def api_admin_resolve_complaint(request, complaint_id: int):
    if not _require_admin(request):
        return JsonResponse({'error': 'Доступ только для администратора.'}, status=403)
    data = _parse_json(request)
    status_val = data.get('status', 'Рассмотрена')
    if status_val not in ('Рассмотрена', 'Отклонена'):
        status_val = 'Рассмотрена'
    c = Complaint.objects.filter(complaint_id=complaint_id).first()
    if c:
        c.status = status_val
        c.save()
    return JsonResponse(_serialize_state(request))


@require_POST
def api_admin_reset(request):
    if not _require_admin(request):
        return JsonResponse({'error': 'Доступ только для администратора.'}, status=403)
    ensure_seed_data(force_reset=True)
    demo_student = User.objects.filter(email='maxim@example.ru').first()
    if demo_student:
        request.session['user_id'] = demo_student.user_id
    request.session['logged_in'] = True
    request.session['active_role'] = 'admin'
    return JsonResponse(_serialize_state(request))
