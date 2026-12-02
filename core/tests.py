import json
from django.test import Client, TestCase
from core.models import Chat, Offer, Order, Review, Skill, User


class MentorMatchBackendTests(TestCase):
    def setUp(self):
        self.client = Client()
        # Bootstrap seeds initial data
        res = self.client.get('/api/bootstrap/')
        self.assertEqual(res.status_code, 200)
        self.data = res.json()
        self.assertEqual(self.data['backend'], 'django')

    def test_seed_and_nfr_security(self):
        self.assertEqual(len(self.data['mentors']), 6)
        # NFR-04: student should not receive users list or complaints
        self.assertNotIn('users', self.data)
        self.assertNotIn('complaints', self.data)
        # NFR-03: password stored hashed
        u = User.objects.get(email='maxim@example.ru')
        self.assertNotEqual(u.password_hash, '123456')
        self.assertTrue(u.verify_password('123456'))

    def test_register_mentor_and_publish_to_catalog(self):
        res = self.client.post(
            '/api/auth/register/',
            data=json.dumps({
                'firstName': 'Тимур',
                'lastName': 'Алимов',
                'email': 'timur@example.ru',
                'password': 'secret123',
                'role': 'mentor',
            }),
            content_type='application/json',
        )
        self.assertEqual(res.status_code, 200)
        state = res.json()
        mentor_id = state['currentUser']['mentorId']

        res = self.client.post(
            '/api/profile/mentor/',
            data=json.dumps({
                'mentorId': mentor_id,
                'firstName': 'Тимур',
                'lastName': 'Алимов',
                'role': 'Backend Python-ментор',
                'category': 'development',
                'description': 'Обучаю Django и PostgreSQL.',
                'skills': ['Python', 'Django', 'PostgreSQL'],
                'education': 'МУИТ',
                'experience': ['Backend-разработчик — 5 лет'],
                'github': 'https://github.com/timur-dev',
                'offers': [{'title': 'Консультация по Django', 'duration': '60 мин', 'price': 25000}],
                'published': True,
            }),
            content_type='application/json',
        )
        self.assertEqual(res.status_code, 200)
        updated = res.json()
        self.assertIn(mentor_id, updated['mentors'])
        self.assertEqual(updated['mentors'][mentor_id]['published'], True)
        self.assertIn('PostgreSQL', updated['mentors'][mentor_id]['skills'])
        self.assertTrue(Skill.objects.filter(name='PostgreSQL').exists())

    def test_offer_atomic_transaction_and_order_review(self):
        # Switch to mentor role, create offer in chat 'anna'
        self.client.post('/api/auth/switch-role/', data=json.dumps({'role': 'mentor'}), content_type='application/json')
        res = self.client.post(
            '/api/chats/anna/offers/',
            data=json.dumps({'description': 'Курс по React', 'amount': 18000, 'card': '4400430112345678'}),
            content_type='application/json',
        )
        self.assertEqual(res.status_code, 200)
        # Duplicate active offer blocked (Week 12 diagram step 3)
        dup = self.client.post(
            '/api/chats/anna/offers/',
            data=json.dumps({'description': 'Второй оффер', 'amount': 18000, 'card': '4400430112345678'}),
            content_type='application/json',
        )
        self.assertEqual(dup.status_code, 400)

        offer = Offer.objects.get(description='Курс по React')
        # Switch to student and accept offer atomically
        self.client.post('/api/auth/switch-role/', data=json.dumps({'role': 'student'}), content_type='application/json')
        res = self.client.post(
            f'/api/offers/{offer.offer_id}/action/',
            data=json.dumps({'action': 'accept'}),
            content_type='application/json',
        )
        self.assertEqual(res.status_code, 200)
        offer.refresh_from_db()
        self.assertEqual(offer.status, Offer.STATUS_ACCEPTED)
        order = Order.objects.get(offer=offer)
        self.assertEqual(order.status, Order.STATUS_IN_PROGRESS)

        # Complete order as mentor and review as student
        self.client.post('/api/auth/switch-role/', data=json.dumps({'role': 'mentor'}), content_type='application/json')
        self.client.post(f'/api/orders/{order.order_id}/status/', data=json.dumps({'action': 'complete'}), content_type='application/json')
        order.refresh_from_db()
        self.assertEqual(order.status, Order.STATUS_COMPLETED)

        self.client.post('/api/auth/switch-role/', data=json.dumps({'role': 'student'}), content_type='application/json')
        res = self.client.post(
            f'/api/orders/{order.order_id}/review/',
            data=json.dumps({'rating': 5, 'text': 'Отличное занятие!'}),
            content_type='application/json',
        )
        self.assertEqual(res.status_code, 200)
        self.assertTrue(Review.objects.filter(order=order).exists())

    def test_payment_notice_without_duplicate_order(self):
        # Student sends payment notice directly without offer
        chat = Chat.objects.get(slug='anna')
        initial_orders = Order.objects.count()
        res = self.client.post(
            f'/api/chats/{chat.slug}/payments/',
            data=json.dumps({'description': 'Разовое занятие', 'amount': 12000}),
            content_type='application/json',
        )
        self.assertEqual(res.status_code, 200)
        pn_id = res.json()['paymentNotices'][-1]['id']

        self.client.post('/api/auth/switch-role/', data=json.dumps({'role': 'mentor'}), content_type='application/json')
        res = self.client.post(
            f'/api/payments/{pn_id}/action/',
            data=json.dumps({'action': 'confirm'}),
            content_type='application/json',
        )
        self.assertEqual(res.status_code, 200)
        self.assertEqual(Order.objects.count(), initial_orders + 1)

    def test_admin_permissions(self):
        res = self.client.post('/api/admin/reset/', data=json.dumps({}), content_type='application/json')
        self.assertEqual(res.status_code, 403)
        self.client.post('/api/auth/switch-role/', data=json.dumps({'role': 'admin'}), content_type='application/json')
        res = self.client.post('/api/admin/reset/', data=json.dumps({}), content_type='application/json')
        self.assertEqual(res.status_code, 200)
        self.assertIn('users', res.json())
