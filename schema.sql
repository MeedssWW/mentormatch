-- PostgreSQL DDL для платформы MentorMatch (соответствует ER-диаграмме Week 8 и расширению Week 12)

CREATE TABLE Users (
    user_id SERIAL PRIMARY KEY,
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100) NOT NULL,
    email VARCHAR(255) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(20) NOT NULL CHECK (role IN ('student', 'mentor', 'admin')),
    is_blocked BOOLEAN NOT NULL DEFAULT FALSE,
    notifications_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE StudentProfiles (
    student_id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL UNIQUE REFERENCES Users(user_id) ON DELETE CASCADE,
    description TEXT NOT NULL DEFAULT '',
    learning_interests TEXT NOT NULL DEFAULT '',
    preferred_category VARCHAR(32) NOT NULL DEFAULT 'all'
);

CREATE TABLE MentorProfiles (
    mentor_id SERIAL PRIMARY KEY,
    slug VARCHAR(120) NOT NULL UNIQUE,
    user_id INTEGER NOT NULL UNIQUE REFERENCES Users(user_id) ON DELETE CASCADE,
    specialization VARCHAR(120) NOT NULL DEFAULT 'Ментор',
    category VARCHAR(32) NOT NULL DEFAULT 'development',
    card_description VARCHAR(200) NOT NULL DEFAULT '',
    description TEXT NOT NULL DEFAULT '',
    education TEXT NOT NULL DEFAULT '',
    experience JSONB NOT NULL DEFAULT '[]'::jsonb,
    portfolio_link VARCHAR(300) NOT NULL DEFAULT '',
    github_link VARCHAR(300) NOT NULL DEFAULT '',
    extra_link VARCHAR(300) NOT NULL DEFAULT '',
    certificates JSONB NOT NULL DEFAULT '[]'::jsonb,
    ready_offers JSONB NOT NULL DEFAULT '[]'::jsonb,
    base_price INTEGER NOT NULL DEFAULT 15000,
    base_rating NUMERIC(3,1) NOT NULL DEFAULT 5.0,
    base_reviews_count INTEGER NOT NULL DEFAULT 0,
    published BOOLEAN NOT NULL DEFAULT TRUE,
    is_blocked BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE Skills (
    skill_id SERIAL PRIMARY KEY,
    name VARCHAR(80) NOT NULL UNIQUE
);

CREATE TABLE MentorSkills (
    mentor_skill_id SERIAL PRIMARY KEY,
    mentor_id INTEGER NOT NULL REFERENCES MentorProfiles(mentor_id) ON DELETE CASCADE,
    skill_id INTEGER NOT NULL REFERENCES Skills(skill_id) ON DELETE CASCADE,
    UNIQUE (mentor_id, skill_id)
);

CREATE TABLE Chats (
    chat_id SERIAL PRIMARY KEY,
    slug VARCHAR(120) NOT NULL UNIQUE,
    student_id INTEGER NOT NULL REFERENCES StudentProfiles(student_id) ON DELETE CASCADE,
    mentor_id INTEGER NOT NULL REFERENCES MentorProfiles(mentor_id) ON DELETE CASCADE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE Messages (
    message_id SERIAL PRIMARY KEY,
    chat_id INTEGER NOT NULL REFERENCES Chats(chat_id) ON DELETE CASCADE,
    sender_id INTEGER NOT NULL REFERENCES Users(user_id) ON DELETE CASCADE,
    sender_role VARCHAR(16) NOT NULL CHECK (sender_role IN ('student', 'mentor')),
    message_text TEXT NOT NULL,
    sent_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE Offers (
    offer_id SERIAL PRIMARY KEY,
    chat_id INTEGER NOT NULL REFERENCES Chats(chat_id) ON DELETE CASCADE,
    mentor_id INTEGER NOT NULL REFERENCES MentorProfiles(mentor_id) ON DELETE CASCADE,
    description VARCHAR(500) NOT NULL,
    amount INTEGER NOT NULL CHECK (amount > 0),
    card_number VARCHAR(32) NOT NULL,
    status VARCHAR(24) NOT NULL DEFAULT 'Отправлен' CHECK (status IN ('Отправлен', 'Принят', 'Отклонён', 'Отозван')),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE PaymentNotices (
    payment_id SERIAL PRIMARY KEY,
    chat_id INTEGER NOT NULL REFERENCES Chats(chat_id) ON DELETE CASCADE,
    student_id INTEGER NOT NULL REFERENCES StudentProfiles(student_id) ON DELETE CASCADE,
    mentor_id INTEGER NOT NULL REFERENCES MentorProfiles(mentor_id) ON DELETE CASCADE,
    description VARCHAR(500) NOT NULL,
    amount INTEGER NOT NULL CHECK (amount > 0),
    status VARCHAR(32) NOT NULL DEFAULT 'Ожидает подтверждения' CHECK (status IN ('Ожидает подтверждения', 'Подтверждена', 'Не подтверждена')),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE Orders (
    order_id SERIAL PRIMARY KEY,
    student_id INTEGER NOT NULL REFERENCES StudentProfiles(student_id) ON DELETE CASCADE,
    mentor_id INTEGER NOT NULL REFERENCES MentorProfiles(mentor_id) ON DELETE CASCADE,
    offer_id INTEGER UNIQUE REFERENCES Offers(offer_id) ON DELETE SET NULL,
    payment_id INTEGER UNIQUE REFERENCES PaymentNotices(payment_id) ON DELETE SET NULL,
    description TEXT NOT NULL,
    price INTEGER NOT NULL CHECK (price > 0),
    status VARCHAR(24) NOT NULL DEFAULT 'В процессе' CHECK (status IN ('В процессе', 'Завершён', 'Отменён')),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE Reviews (
    review_id SERIAL PRIMARY KEY,
    order_id INTEGER UNIQUE REFERENCES Orders(order_id) ON DELETE SET NULL,
    student_id INTEGER NOT NULL REFERENCES StudentProfiles(student_id) ON DELETE CASCADE,
    mentor_id INTEGER NOT NULL REFERENCES MentorProfiles(mentor_id) ON DELETE CASCADE,
    rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
    comment TEXT NOT NULL,
    hidden BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE Complaints (
    complaint_id SERIAL PRIMARY KEY,
    mentor_id INTEGER NOT NULL REFERENCES MentorProfiles(mentor_id) ON DELETE CASCADE,
    author_id INTEGER REFERENCES Users(user_id) ON DELETE SET NULL,
    reason VARCHAR(120) NOT NULL,
    text TEXT NOT NULL,
    status VARCHAR(24) NOT NULL DEFAULT 'Новая' CHECK (status IN ('Новая', 'Рассмотрена', 'Отклонена')),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
