from django.contrib import admin
from django.urls import path
from core import views

urlpatterns = [
    path('django-admin/', admin.site.urls),

    # Frontend pages & assets served by Django
    path('', views.serve_page, {'page': 'index.html'}),
    path('index.html', views.serve_page, {'page': 'index.html'}),
    path('mentor.html', views.serve_page, {'page': 'mentor.html'}),
    path('chat.html', views.serve_page, {'page': 'chat.html'}),
    path('orders.html', views.serve_page, {'page': 'orders.html'}),
    path('profile.html', views.serve_page, {'page': 'profile.html'}),
    path('admin.html', views.serve_page, {'page': 'admin.html'}),
    path('login.html', views.serve_page, {'page': 'login.html'}),
    path('register.html', views.serve_page, {'page': 'register.html'}),
    path('style.css', views.serve_asset, {'filename': 'style.css'}),
    path('script.js', views.serve_asset, {'filename': 'script.js'}),

    # JSON API endpoints
    path('api/bootstrap/', views.api_bootstrap),
    path('api/auth/register/', views.api_register),
    path('api/auth/login/', views.api_login),
    path('api/auth/logout/', views.api_logout),
    path('api/auth/demo-login/', views.api_demo_login),
    path('api/auth/switch-role/', views.api_switch_role),
    path('api/profile/student/', views.api_save_student_profile),
    path('api/profile/mentor/', views.api_save_mentor_profile),
    path('api/chats/<slug:slug>/ensure/', views.api_ensure_chat),
    path('api/chats/<slug:slug>/messages/', views.api_send_message),
    path('api/chats/<slug:slug>/offers/', views.api_create_offer),
    path('api/offers/<int:offer_id>/action/', views.api_offer_action),
    path('api/chats/<slug:slug>/payments/', views.api_create_payment_notice),
    path('api/payments/<int:payment_id>/action/', views.api_payment_action),
    path('api/orders/<int:order_id>/status/', views.api_order_status),
    path('api/orders/<int:order_id>/review/', views.api_create_review),
    path('api/mentors/<slug:slug>/complaint/', views.api_create_complaint),
    path('api/admin/users/<int:user_id>/toggle-block/', views.api_admin_toggle_user_block),
    path('api/admin/mentors/<slug:slug>/toggle-block/', views.api_admin_toggle_mentor_block),
    path('api/admin/reviews/<int:review_id>/toggle-hide/', views.api_admin_toggle_review_hide),
    path('api/admin/complaints/<int:complaint_id>/resolve/', views.api_admin_resolve_complaint),
    path('api/admin/reset/', views.api_admin_reset),
]
