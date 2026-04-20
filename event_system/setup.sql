-- ─────────────────────────────────────────────
-- Event Management System — Database Setup
-- NITK Surathkal
-- ─────────────────────────────────────────────

CREATE DATABASE IF NOT EXISTS event_system;
USE event_system;

-- ─────────────────────────────────────────────
-- USERS TABLE
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS users (
    user_id  INT AUTO_INCREMENT PRIMARY KEY,
    name     VARCHAR(100) NOT NULL,
    email    VARCHAR(100) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL,
    phone    VARCHAR(15),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- ─────────────────────────────────────────────
-- ADMIN TABLE
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS admin (
    admin_id   INT AUTO_INCREMENT PRIMARY KEY,
    admin_name VARCHAR(100) NOT NULL,
    email      VARCHAR(100) NOT NULL UNIQUE,
    password   VARCHAR(255) NOT NULL,
    role       VARCHAR(100) DEFAULT 'admin'
);

-- ─────────────────────────────────────────────
-- EVENTS TABLE
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS events (
    event_id    INT AUTO_INCREMENT PRIMARY KEY,
    event_name  VARCHAR(100) NOT NULL,
    event_date  DATE NOT NULL,
    location    VARCHAR(100) NOT NULL,
    max_seats   INT NOT NULL,
    description TEXT,
    created_at  DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- ─────────────────────────────────────────────
-- REGISTRATIONS TABLE  (junction — many-to-many)
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS registrations (
    registration_id   INT AUTO_INCREMENT PRIMARY KEY,
    user_id           INT NOT NULL,
    event_id          INT NOT NULL,
    registration_date DATE DEFAULT (CURDATE()),
    UNIQUE KEY uq_user_event (user_id, event_id),
    FOREIGN KEY (user_id)  REFERENCES users(user_id)  ON DELETE CASCADE,
    FOREIGN KEY (event_id) REFERENCES events(event_id) ON DELETE CASCADE
);

-- ─────────────────────────────────────────────
-- DEFAULT ADMIN ACCOUNT
-- Email:    admin@nitk.edu.in
-- Password: admin123
-- ─────────────────────────────────────────────
INSERT IGNORE INTO admin (admin_name, email, password)
VALUES (
    'Administrator',
    'admin@nitk.edu.in',
    '$2y$10$kQH/cleYQ.bvN0BRezVVLeB9wgAAnvNEro/fb.aeiv4hc2b1ycNE6'
);

-- ─────────────────────────────────────────────
-- SAMPLE EVENTS
-- ─────────────────────────────────────────────
INSERT IGNORE INTO events (event_id, event_name, event_date, location, max_seats, description) VALUES
(1, 'Hackathon 2025',          '2025-05-10', 'NITK Main Auditorium',   150, '24-hour coding hackathon open to all students. Build innovative solutions for real-world problems.'),
(2, 'Python Workshop',         '2025-05-15', 'CS Department Hall',      50,  'Hands-on workshop covering Python fundamentals, data structures, and practical scripting.'),
(3, 'Tech Fest – Incident',    '2025-05-20', 'NITK Open Air Theatre',  300, 'Annual technical festival featuring competitions, exhibitions, and guest lectures.'),
(4, 'AI & ML Seminar',         '2025-05-25', 'IT Seminar Hall',         80,  'Industry experts discuss the latest trends in Artificial Intelligence and Machine Learning.'),
(5, 'Web Development Bootcamp','2025-06-01', 'Computer Lab 3',          40,  'Intensive bootcamp covering HTML, CSS, JavaScript, and modern frameworks.'),
(6, 'Robotics Competition',    '2025-06-05', 'Mechanical Workshop',    100, 'Build and program robots to complete obstacle courses and challenges.');
