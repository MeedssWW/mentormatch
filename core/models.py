from django.contrib.auth.hashers import check_password, make_password
from django.db import models


class User(models.Model):
    ROLE_CHOICES = [
        ('student', 'Ученик'),
        ('mentor', 'Ментор'),
        ('admin', 'Администратор'),
    ]

    user_id = models.AutoField(primary_key=True)
    first_name = models.CharField(max_length=100)
    last_name = models.CharField(max_length=100)
    email = models.EmailField(unique=True)
    password_hash = models.CharField(max_length=255)
    role = models.CharField(max_length=20, choices=ROLE_CHOICES, default='student')
    is_blocked = models.BooleanField(default=False)
    notifications_enabled = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'Users'
        ordering = ['user_id']

    def set_password(self, raw_password: str) -> None:
        self.password_hash = make_password(raw_password)

    def verify_password(self, raw_password: str) -> bool:
        return check_password(raw_password, self.password_hash)

    @property
    def full_name(self) -> str:
        return f'{self.first_name} {self.last_name}'.strip()

    def __str__(self) -> str:
        return f'{self.full_name} ({self.role})'


class StudentProfile(models.Model):
    student_id = models.AutoField(primary_key=True)
    user = models.OneToOneField(
        User, on_delete=models.CASCADE, related_name='student_profile', db_column='user_id'
    )
    description = models.TextField(blank=True, default='')
    learning_interests = models.TextField(blank=True, default='')
    preferred_category = models.CharField(max_length=32, default='all')

    class Meta:
        db_table = 'StudentProfiles'

    def __str__(self) -> str:
        return f'Ученик: {self.user.full_name}'


class MentorProfile(models.Model):
    CATEGORY_CHOICES = [
        ('development', 'Разработка'),
        ('design', 'Дизайн'),
        ('language', 'Языки'),
    ]

    mentor_id = models.AutoField(primary_key=True)
    slug = models.SlugField(max_length=120, unique=True)
    user = models.OneToOneField(
        User, on_delete=models.CASCADE, related_name='mentor_profile', db_column='user_id'
    )
    specialization = models.CharField(max_length=120, default='Ментор')
    category = models.CharField(max_length=32, choices=CATEGORY_CHOICES, default='development')
    card_description = models.CharField(max_length=200, blank=True, default='')
    description = models.TextField(blank=True, default='')
    education = models.TextField(blank=True, default='')
    experience = models.JSONField(default=list, blank=True)
    portfolio_link = models.CharField(max_length=300, blank=True, default='')
    github_link = models.CharField(max_length=300, blank=True, default='')
    extra_link = models.CharField(max_length=300, blank=True, default='')
    certificates = models.JSONField(default=list, blank=True)
    ready_offers = models.JSONField(default=list, blank=True)
    base_price = models.IntegerField(default=15000)
    base_rating = models.FloatField(default=5.0)
    base_reviews_count = models.IntegerField(default=0)
    published = models.BooleanField(default=True)
    is_blocked = models.BooleanField(default=False)

    class Meta:
        db_table = 'MentorProfiles'
        ordering = ['mentor_id']

    def __str__(self) -> str:
        return f'Ментор: {self.user.full_name}'


class Skill(models.Model):
    skill_id = models.AutoField(primary_key=True)
    name = models.CharField(max_length=80, unique=True)

    class Meta:
        db_table = 'Skills'
        ordering = ['name']

    def __str__(self) -> str:
        return self.name


class MentorSkill(models.Model):
    mentor_skill_id = models.AutoField(primary_key=True)
    mentor = models.ForeignKey(
        MentorProfile, on_delete=models.CASCADE, related_name='mentor_skills', db_column='mentor_id'
    )
    skill = models.ForeignKey(
        Skill, on_delete=models.CASCADE, related_name='skill_mentors', db_column='skill_id'
    )

    class Meta:
        db_table = 'MentorSkills'
        unique_together = ('mentor', 'skill')


class Chat(models.Model):
    chat_id = models.AutoField(primary_key=True)
    slug = models.SlugField(max_length=120, unique=True)
    student = models.ForeignKey(
        StudentProfile, on_delete=models.CASCADE, related_name='chats', db_column='student_id'
    )
    mentor = models.ForeignKey(
        MentorProfile, on_delete=models.CASCADE, related_name='chats', db_column='mentor_id'
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'Chats'
        ordering = ['chat_id']


class Message(models.Model):
    message_id = models.AutoField(primary_key=True)
    chat = models.ForeignKey(
        Chat, on_delete=models.CASCADE, related_name='messages', db_column='chat_id'
    )
    sender = models.ForeignKey(
        User, on_delete=models.CASCADE, related_name='sent_messages', db_column='sender_id'
    )
    sender_role = models.CharField(max_length=16, default='student')
    message_text = models.TextField()
    sent_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'Messages'
        ordering = ['sent_at', 'message_id']


class Offer(models.Model):
    STATUS_SENT = 'Отправлен'
    STATUS_ACCEPTED = 'Принят'
    STATUS_REJECTED = 'Отклонён'
    STATUS_WITHDRAWN = 'Отозван'

    offer_id = models.AutoField(primary_key=True)
    chat = models.ForeignKey(
        Chat, on_delete=models.CASCADE, related_name='offers', db_column='chat_id'
    )
    mentor = models.ForeignKey(
        MentorProfile, on_delete=models.CASCADE, related_name='offers', db_column='mentor_id'
    )
    description = models.CharField(max_length=500)
    amount = models.IntegerField()
    card_number = models.CharField(max_length=32)
    status = models.CharField(max_length=24, default=STATUS_SENT)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'Offers'
        ordering = ['created_at', 'offer_id']


class PaymentNotice(models.Model):
    STATUS_PENDING = 'Ожидает подтверждения'
    STATUS_CONFIRMED = 'Подтверждена'
    STATUS_DENIED = 'Не подтверждена'

    payment_id = models.AutoField(primary_key=True)
    chat = models.ForeignKey(
        Chat, on_delete=models.CASCADE, related_name='payment_notices', db_column='chat_id'
    )
    student = models.ForeignKey(
        StudentProfile, on_delete=models.CASCADE, db_column='student_id'
    )
    mentor = models.ForeignKey(
        MentorProfile, on_delete=models.CASCADE, db_column='mentor_id'
    )
    description = models.CharField(max_length=500)
    amount = models.IntegerField()
    status = models.CharField(max_length=32, default=STATUS_PENDING)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'PaymentNotices'
        ordering = ['created_at', 'payment_id']


class Order(models.Model):
    STATUS_IN_PROGRESS = 'В процессе'
    STATUS_COMPLETED = 'Завершён'
    STATUS_CANCELLED = 'Отменён'

    order_id = models.AutoField(primary_key=True)
    student = models.ForeignKey(
        StudentProfile, on_delete=models.CASCADE, related_name='orders', db_column='student_id'
    )
    mentor = models.ForeignKey(
        MentorProfile, on_delete=models.CASCADE, related_name='orders', db_column='mentor_id'
    )
    offer = models.OneToOneField(
        Offer, null=True, blank=True, on_delete=models.SET_NULL, db_column='offer_id'
    )
    payment_notice = models.OneToOneField(
        PaymentNotice, null=True, blank=True, on_delete=models.SET_NULL, db_column='payment_id'
    )
    description = models.TextField()
    price = models.IntegerField()
    status = models.CharField(max_length=24, default=STATUS_IN_PROGRESS)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'Orders'
        ordering = ['-created_at', '-order_id']


class Review(models.Model):
    review_id = models.AutoField(primary_key=True)
    order = models.OneToOneField(
        Order, null=True, blank=True, on_delete=models.SET_NULL, related_name='review', db_column='order_id'
    )
    student = models.ForeignKey(
        StudentProfile, on_delete=models.CASCADE, related_name='reviews', db_column='student_id'
    )
    mentor = models.ForeignKey(
        MentorProfile, on_delete=models.CASCADE, related_name='reviews', db_column='mentor_id'
    )
    rating = models.IntegerField()
    comment = models.TextField()
    hidden = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'Reviews'
        ordering = ['-created_at', '-review_id']


class Complaint(models.Model):
    complaint_id = models.AutoField(primary_key=True)
    mentor = models.ForeignKey(
        MentorProfile, on_delete=models.CASCADE, related_name='complaints', db_column='mentor_id'
    )
    author = models.ForeignKey(
        User, null=True, blank=True, on_delete=models.SET_NULL, db_column='author_id'
    )
    reason = models.CharField(max_length=120, default='Жалоба на профиль')
    text = models.TextField()
    status = models.CharField(max_length=24, default='Новая')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'Complaints'
        ordering = ['-created_at', '-complaint_id']
