<?php
session_start();
require_once 'db.php';

header('Content-Type: application/json');

$action = $_GET['action'] ?? '';

function respond($data, $code = 200) {
    http_response_code($code);
    echo json_encode($data);
    exit;
}

function requireLogin() {
    if (empty($_SESSION['user_id'])) {
        respond(['error' => 'Not logged in'], 401);
    }
}

function requireAdmin() {
    if (empty($_SESSION['admin_id'])) {
        respond(['error' => 'Admin access required'], 403);
    }
}

function getBody() {
    return json_decode(file_get_contents('php://input'), true) ?? [];
}

if ($action === 'session') {
    if (!empty($_SESSION['admin_id'])) {
        respond([
            'loggedIn' => true,
            'role'     => 'admin',
            'name'     => $_SESSION['admin_name']
        ]);
    }
    if (!empty($_SESSION['user_id'])) {
        respond([
            'loggedIn' => true,
            'role'     => 'user',
            'name'     => $_SESSION['user_name'],
            'user_id'  => $_SESSION['user_id']
        ]);
    }
    respond(['loggedIn' => false]);
}

if ($action === 'signup') {
    $data     = getBody();
    $name     = trim($data['name'] ?? '');
    $email    = trim($data['email'] ?? '');
    $password = $data['password'] ?? '';
    $phone    = trim($data['phone'] ?? '');

    if (!$name || !$email || !$password) {
        respond(['error' => 'Please fill all required fields'], 400);
    }

    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
        respond(['error' => 'Invalid email address'], 400);
    }

    if (strlen($password) < 6) {
        respond(['error' => 'Password must be at least 6 characters'], 400);
    }

    $stmt = $pdo->prepare("SELECT user_id FROM users WHERE email = ?");
    $stmt->execute([$email]);
    if ($stmt->fetch()) {
        respond(['error' => 'Email already registered'], 409);
    }

    $hash = password_hash($password, PASSWORD_DEFAULT);
    $stmt = $pdo->prepare("INSERT INTO users (name, email, password, phone) VALUES (?, ?, ?, ?)");
    $stmt->execute([$name, $email, $hash, $phone]);

    respond(['success' => 'Account created successfully']);
}

if ($action === 'login') {
    $data     = getBody();
    $email    = trim($data['email'] ?? '');
    $password = $data['password'] ?? '';

    if (!$email || !$password) {
        respond(['error' => 'Please enter email and password'], 400);
    }
    $stmt = $pdo->prepare("SELECT * FROM admin WHERE email = ?");
    $stmt->execute([$email]);
    $admin = $stmt->fetch();

    if ($admin && password_verify($password, $admin['password'])) {
        $_SESSION['admin_id']   = $admin['admin_id'];
        $_SESSION['admin_name'] = $admin['admin_name'];
        respond([
            'success' => true,
            'role'    => 'admin',
            'name'    => $admin['admin_name']
        ]);
    }
    $stmt = $pdo->prepare("SELECT * FROM users WHERE email = ?");
    $stmt->execute([$email]);
    $user = $stmt->fetch();

    if ($user && password_verify($password, $user['password'])) {
        $_SESSION['user_id']   = $user['user_id'];
        $_SESSION['user_name'] = $user['name'];
        respond([
            'success' => true,
            'role'    => 'user',
            'name'    => $user['name'],
            'user_id' => $user['user_id']
        ]);
    }

    respond(['error' => 'Invalid email or password'], 401);
}

if ($action === 'logout') {
    session_destroy();
    respond(['success' => 'Logged out']);
}

if ($action === 'get_events') {
    requireLogin();

    $userId = $_SESSION['user_id'];

    $stmt = $pdo->prepare("
        SELECT e.*,
               COUNT(r.registration_id) AS registered_count,
               MAX(CASE WHEN r.user_id = ? THEN 1 ELSE 0 END) AS is_registered
        FROM events e
        LEFT JOIN registrations r ON e.event_id = r.event_id
        GROUP BY e.event_id
        ORDER BY e.event_date ASC
    ");
    $stmt->execute([$userId]);

    respond(['events' => $stmt->fetchAll()]);
}

if ($action === 'register') {
    requireLogin();

    $data    = getBody();
    $eventId = intval($data['event_id'] ?? 0);
    $userId  = $_SESSION['user_id'];

    if (!$eventId) {
        respond(['error' => 'Event ID required'], 400);
    }

    $stmt = $pdo->prepare("SELECT * FROM events WHERE event_id = ?");
    $stmt->execute([$eventId]);
    $event = $stmt->fetch();
    if (!$event) {
        respond(['error' => 'Event not found'], 404);
    }

    $stmt = $pdo->prepare("SELECT COUNT(*) AS cnt FROM registrations WHERE event_id = ?");
    $stmt->execute([$eventId]);
    $count = $stmt->fetch()['cnt'];
    if ($count >= $event['max_seats']) {
        respond(['error' => 'No seats available for this event'], 409);
    }

    $stmt = $pdo->prepare("SELECT registration_id FROM registrations WHERE user_id = ? AND event_id = ?");
    $stmt->execute([$userId, $eventId]);
    if ($stmt->fetch()) {
        respond(['error' => 'You are already registered for this event'], 409);
    }

    $stmt = $pdo->prepare("INSERT INTO registrations (user_id, event_id, registration_date) VALUES (?, ?, CURDATE())");
    $stmt->execute([$userId, $eventId]);

    respond(['success' => 'Successfully registered for the event!']);
}

if ($action === 'unregister') {
    requireLogin();

    $data    = getBody();
    $eventId = intval($data['event_id'] ?? 0);
    $userId  = $_SESSION['user_id'];

    if (!$eventId) {
        respond(['error' => 'Event ID required'], 400);
    }

    $stmt = $pdo->prepare("DELETE FROM registrations WHERE user_id = ? AND event_id = ?");
    $stmt->execute([$userId, $eventId]);

    if ($stmt->rowCount() === 0) {
        respond(['error' => 'You were not registered for this event'], 404);
    }

    respond(['success' => 'Successfully unregistered from the event']);
}

if ($action === 'my_registrations') {
    requireLogin();

    $userId = $_SESSION['user_id'];

    $stmt = $pdo->prepare("
        SELECT e.event_id, e.event_name, e.event_date, e.location,
               e.max_seats, e.description,
               r.registration_id, r.registration_date,
               COUNT(r2.registration_id) AS registered_count
        FROM registrations r
        JOIN events e ON r.event_id = e.event_id
        LEFT JOIN registrations r2 ON e.event_id = r2.event_id
        WHERE r.user_id = ?
        GROUP BY r.registration_id
        ORDER BY e.event_date ASC
    ");
    $stmt->execute([$userId]);

    respond(['registrations' => $stmt->fetchAll()]);
}

if ($action === 'get_events_admin') {
    requireAdmin();

    $stmt = $pdo->query("
        SELECT e.*, COUNT(r.registration_id) AS registered_count
        FROM events e
        LEFT JOIN registrations r ON e.event_id = r.event_id
        GROUP BY e.event_id
        ORDER BY e.event_date ASC
    ");

    respond(['events' => $stmt->fetchAll()]);
}

if ($action === 'get_users_admin') {
    requireAdmin();

    $stmt = $pdo->query("
        SELECT u.user_id, u.name, u.email, u.phone, u.created_at,
               COUNT(r.registration_id) AS registration_count
        FROM users u
        LEFT JOIN registrations r ON u.user_id = r.user_id
        GROUP BY u.user_id
        ORDER BY u.created_at DESC
    ");

    respond(['users' => $stmt->fetchAll()]);
}

if ($action === 'get_event_registrations') {
    requireAdmin();

    $eventId = intval($_GET['event_id'] ?? 0);
    if (!$eventId) {
        respond(['error' => 'Event ID required'], 400);
    }

    $stmt = $pdo->prepare("
        SELECT e.event_id, e.event_name, e.event_date, e.location, e.max_seats,
               COUNT(r.registration_id) AS registered_count
        FROM events e
        LEFT JOIN registrations r ON e.event_id = r.event_id
        WHERE e.event_id = ?
        GROUP BY e.event_id
    ");
    $stmt->execute([$eventId]);
    $event = $stmt->fetch();

    if (!$event) {
        respond(['error' => 'Event not found'], 404);
    }

    $stmt = $pdo->prepare("
        SELECT u.user_id, u.name, u.email, u.phone, r.registration_date
        FROM registrations r
        JOIN users u ON r.user_id = u.user_id
        WHERE r.event_id = ?
        ORDER BY r.registration_date ASC
    ");
    $stmt->execute([$eventId]);

    $registrations = $stmt->fetchAll();

    $stmt = $pdo->prepare("
        SELECT u.user_id, u.name, u.email
        FROM users u
        WHERE NOT EXISTS (
            SELECT 1
            FROM registrations r
            WHERE r.event_id = ? AND r.user_id = u.user_id
        )
        ORDER BY u.name ASC, u.email ASC
    ");
    $stmt->execute([$eventId]);

    respond([
        'event' => $event,
        'registrations' => $registrations,
        'available_users' => $stmt->fetchAll()
    ]);
}

if ($action === 'admin_add_registration') {
    requireAdmin();

    $data    = getBody();
    $eventId = intval($data['event_id'] ?? 0);
    $userId  = intval($data['user_id'] ?? 0);

    if (!$eventId || !$userId) {
        respond(['error' => 'Event ID and user ID are required'], 400);
    }

    $stmt = $pdo->prepare("SELECT event_name, max_seats FROM events WHERE event_id = ?");
    $stmt->execute([$eventId]);
    $event = $stmt->fetch();

    if (!$event) {
        respond(['error' => 'Event not found'], 404);
    }

    $stmt = $pdo->prepare("SELECT user_id, name FROM users WHERE user_id = ?");
    $stmt->execute([$userId]);
    $user = $stmt->fetch();

    if (!$user) {
        respond(['error' => 'User not found'], 404);
    }

    $stmt = $pdo->prepare("SELECT registration_id FROM registrations WHERE user_id = ? AND event_id = ?");
    $stmt->execute([$userId, $eventId]);
    if ($stmt->fetch()) {
        respond(['error' => 'This user is already registered for the event'], 409);
    }

    $stmt = $pdo->prepare("SELECT COUNT(*) FROM registrations WHERE event_id = ?");
    $stmt->execute([$eventId]);
    $registeredCount = (int) $stmt->fetchColumn();

    if ($registeredCount >= (int) $event['max_seats']) {
        respond(['error' => 'No seats available for this event'], 409);
    }

    $stmt = $pdo->prepare("INSERT INTO registrations (user_id, event_id, registration_date) VALUES (?, ?, CURDATE())");
    $stmt->execute([$userId, $eventId]);

    respond(['success' => 'Registration added successfully']);
}

if ($action === 'admin_remove_registration') {
    requireAdmin();

    $data    = getBody();
    $eventId = intval($data['event_id'] ?? 0);
    $userId  = intval($data['user_id'] ?? 0);

    if (!$eventId || !$userId) {
        respond(['error' => 'Event ID and user ID are required'], 400);
    }

    $stmt = $pdo->prepare("DELETE FROM registrations WHERE event_id = ? AND user_id = ?");
    $stmt->execute([$eventId, $userId]);

    if ($stmt->rowCount() === 0) {
        respond(['error' => 'Registration not found'], 404);
    }

    respond(['success' => 'Registration removed successfully']);
}

if ($action === 'add_event') {
    requireAdmin();

    $data        = getBody();
    $name        = trim($data['name'] ?? '');
    $date        = $data['date'] ?? '';
    $location    = trim($data['location'] ?? '');
    $seats       = intval($data['seats'] ?? 0);
    $description = trim($data['description'] ?? '');

    if (!$name || !$date || !$location || $seats <= 0) {
        respond(['error' => 'All fields are required and seats must be > 0'], 400);
    }

    $stmt = $pdo->prepare("INSERT INTO events (event_name, event_date, location, max_seats, description) VALUES (?, ?, ?, ?, ?)");
    $stmt->execute([$name, $date, $location, $seats, $description]);

    respond(['success' => 'Event added successfully']);
}

if ($action === 'edit_event') {
    requireAdmin();

    $data        = getBody();
    $eventId     = intval($data['event_id'] ?? 0);
    $name        = trim($data['name'] ?? '');
    $date        = $data['date'] ?? '';
    $location    = trim($data['location'] ?? '');
    $seats       = intval($data['seats'] ?? 0);
    $description = trim($data['description'] ?? '');

    if (!$eventId || !$name || !$date || !$location || $seats <= 0) {
        respond(['error' => 'All fields are required'], 400);
    }
    $stmt = $pdo->prepare("SELECT COUNT(*) AS cnt FROM registrations WHERE event_id = ?");
    $stmt->execute([$eventId]);
    $registered = $stmt->fetch()['cnt'];
    if ($seats < $registered) {
        respond(['error' => "Cannot set seats below current registrations ($registered)"], 409);
    }

    $stmt = $pdo->prepare("UPDATE events SET event_name=?, event_date=?, location=?, max_seats=?, description=? WHERE event_id=?");
    $stmt->execute([$name, $date, $location, $seats, $description, $eventId]);

    respond(['success' => 'Event updated successfully']);
}

if ($action === 'delete_event') {
    requireAdmin();

    $data    = getBody();
    $eventId = intval($data['event_id'] ?? 0);

    if (!$eventId) {
        respond(['error' => 'Event ID required'], 400);
    }
    $pdo->prepare("DELETE FROM events WHERE event_id = ?")->execute([$eventId]);

    respond(['success' => 'Event and all its registrations deleted']);
}

if ($action === 'delete_user') {
    requireAdmin();

    $data   = getBody();
    $userId = intval($data['user_id'] ?? 0);

    if (!$userId) {
        respond(['error' => 'User ID required'], 400);
    }

    $pdo->prepare("DELETE FROM users WHERE user_id = ?")->execute([$userId]);

    respond(['success' => 'User deleted']);
}

if ($action === 'admin_stats') {
    requireAdmin();

    $stats = [];

    $stats['total_users']  = $pdo->query("SELECT COUNT(*) FROM users")->fetchColumn();
    $stats['total_events'] = $pdo->query("SELECT COUNT(*) FROM events")->fetchColumn();
    $stats['total_regs']   = $pdo->query("SELECT COUNT(*) FROM registrations")->fetchColumn();
    $stats['seats_filled'] = $pdo->query("
        SELECT COALESCE(SUM(registered_count),0) FROM (
            SELECT COUNT(r.registration_id) AS registered_count
            FROM events e
            LEFT JOIN registrations r ON e.event_id = r.event_id
            GROUP BY e.event_id
        ) t
    ")->fetchColumn();

    respond(['stats' => $stats]);
}

respond(['error' => 'Invalid action'], 400);
?>
