from django.contrib import admin
from .models import (
    Chat, Complaint, MentorProfile, MentorSkill, Message,
    Offer, Order, PaymentNotice, Review, Skill, StudentProfile, User,
)

admin.site.register(User)
admin.site.register(StudentProfile)
admin.site.register(MentorProfile)
admin.site.register(Skill)
admin.site.register(MentorSkill)
admin.site.register(Chat)
admin.site.register(Message)
admin.site.register(Offer)
admin.site.register(PaymentNotice)
admin.site.register(Order)
admin.site.register(Review)
admin.site.register(Complaint)
