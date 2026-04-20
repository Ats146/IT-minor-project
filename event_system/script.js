var currentUser  = null;
var currentAdmin = null;

window.addEventListener('DOMContentLoaded', async function () {
    var res = await api('session');
    if (res.loggedIn) {
        if (res.role === 'admin') {
            currentAdmin = { name: res.name };
            showAdminNav();
            showAdminSection('dashboard');
        } else {
            currentUser = { name: res.name, user_id: res.user_id };
            showUserNav();
            showPage('events');
        }
        return;
    }
    showGuestNav();
    showPage('home');
});

function showPage(page) {
    if ((page === 'events' || page === 'myregistrations') && !currentUser) {
        page = 'login';
    }
    if (page === 'admin' && !currentAdmin) {
        page = 'login';
    }

    document.querySelectorAll('.page').forEach(function (p) {
        p.classList.remove('active');
    });
    var el = document.getElementById('page-' + page);
    if (el) el.classList.add('active');

    if (page === 'events')          showAllEvents();
    if (page === 'myregistrations') showMyRegistrations();
    if (page === 'admin') {
        document.getElementById('sidebarAdminName').innerText = currentAdmin ? currentAdmin.name : '';
        showAdminTab('dashboard');
    }
}

function showAdminSection(tab) {
    if (!currentAdmin) {
        showPage('login');
        return;
    }
    document.querySelectorAll('.page').forEach(function (p) {
        p.classList.remove('active');
    });
    document.getElementById('page-admin').classList.add('active');
    document.getElementById('sidebarAdminName').innerText = currentAdmin.name;
    showAdminTab(tab || 'dashboard');
}

function showUserNav() {
    document.getElementById('guestButtons').style.display = 'none';
    document.getElementById('adminButtons').style.display = 'none';
    document.getElementById('userButtons').style.display  = 'flex';
    document.getElementById('loggedInName').innerText     = currentUser.name;
}

function showAdminNav() {
    document.getElementById('guestButtons').style.display = 'none';
    document.getElementById('userButtons').style.display  = 'none';
    document.getElementById('adminButtons').style.display = 'flex';
    document.getElementById('loggedInAdmin').innerText    = currentAdmin.name;
}

function showGuestNav() {
    document.getElementById('guestButtons').style.display = 'flex';
    document.getElementById('userButtons').style.display  = 'none';
    document.getElementById('adminButtons').style.display = 'none';
}

async function doSignup() {
    var name     = document.getElementById('signupName').value.trim();
    var email    = document.getElementById('signupEmail').value.trim();
    var password = document.getElementById('signupPassword').value;
    var phone    = document.getElementById('signupPhone').value.trim();

    hideAlert('signupError');
    hideAlert('signupSuccess');

    if (!name || !email || !password) {
        showAlert('signupError', 'error', 'Please fill all required fields.');
        return;
    }

    var res = await api('signup', { name, email, password, phone });

    if (res.error) {
        showAlert('signupError', 'error', res.error);
    } else {
        showAlert('signupSuccess', 'success', 'Account created! Redirecting to login...');
        document.getElementById('signupName').value     = '';
        document.getElementById('signupEmail').value    = '';
        document.getElementById('signupPassword').value = '';
        document.getElementById('signupPhone').value    = '';
        setTimeout(function () { showPage('login'); }, 1500);
    }
}

async function doLogin() {
    var email    = document.getElementById('loginEmail').value.trim();
    var password = document.getElementById('loginPassword').value;

    hideAlert('loginError');

    if (!email || !password) {
        showAlert('loginError', 'error', 'Please enter your email and password.');
        return;
    }

    var res = await api('login', { email, password });

    if (res.error) {
        showAlert('loginError', 'error', 'Invalid email or password.');
        return;
    }

    document.getElementById('loginEmail').value    = '';
    document.getElementById('loginPassword').value = '';

    if (res.role === 'admin') {
        currentAdmin = { name: res.name };
        showAdminNav();
        showAdminSection('dashboard');
    } else {
        currentUser = { name: res.name, user_id: res.user_id };
        showUserNav();
        showPage('events');
    }
}

async function logout() {
    await api('logout');
    currentUser  = null;
    currentAdmin = null;
    showGuestNav();
    showPage('home');
}

async function showAllEvents() {
    var container = document.getElementById('allEvents');
    container.innerHTML = '<p style="color:var(--text-muted);font-style:italic;">Loading events...</p>';

    var res = await api('get_events');

    if (res.error) {
        container.innerHTML = '<p style="color:var(--red);">' + esc(res.error) + '</p>';
        return;
    }

    if (!res.events || res.events.length === 0) {
        container.innerHTML = '<p style="color:var(--text-muted);">No events available at this time.</p>';
        return;
    }

    var html = '';
    for (var i = 0; i < res.events.length; i++) {
        var ev        = res.events[i];
        var available = ev.max_seats - ev.registered_count;
        var fillPct   = Math.round((ev.registered_count / ev.max_seats) * 100);
        var fillClass = fillPct >= 90 ? 'fill-high' : fillPct >= 60 ? 'fill-medium' : 'fill-low';

        var badgeHtml, btnHtml;
        if (ev.is_registered == 1) {
            badgeHtml = '<span class="event-status-badge badge-registered">Registered</span>';
            btnHtml   = '<button class="btn-register unregister" onclick="unregister(' + ev.event_id + ')">Unregister</button>';
        } else if (available <= 0) {
            badgeHtml = '<span class="event-status-badge badge-full">Full</span>';
            btnHtml   = '<button class="btn-register" disabled>No Seats Available</button>';
        } else {
            badgeHtml = '<span class="event-status-badge badge-open">' + available + ' seats left</span>';
            btnHtml   = '<button class="btn-register register" onclick="register(' + ev.event_id + ')">Register</button>';
        }

        var descHtml = ev.description
            ? '<p class="event-description">' + esc(ev.description) + '</p>'
            : '';

        html += '<div class="event-card">' +
            '<div class="event-card-header">' +
            '<span class="event-card-title">' + esc(ev.event_name) + '</span>' +
            badgeHtml +
            '</div>' +
            '<div class="event-meta">' +
            '<div class="event-meta-item"><span class="meta-icon">Date:</span> ' + formatDate(ev.event_date) + '</div>' +
            '<div class="event-meta-item"><span class="meta-icon">Location:</span> ' + esc(ev.location) + '</div>' +
            '</div>' +
            descHtml +
            '<div class="event-seats-bar">' +
            '<div class="seats-label"><span>Capacity</span><span>' + ev.registered_count + ' / ' + ev.max_seats + '</span></div>' +
            '<div class="seats-track"><div class="seats-fill ' + fillClass + '" style="width:' + fillPct + '%"></div></div>' +
            '</div>' +
            '<div class="event-card-actions">' + btnHtml + '</div>' +
            '</div>';
    }

    container.innerHTML = html;
}

async function register(eventId) {
    var res = await api('register', { event_id: eventId });
    if (res.error) {
        alert('Warning: ' + res.error);
    } else {
        showToast(res.success, 'success');
    }
    showAllEvents();
}

async function unregister(eventId) {
    if (!confirm('Are you sure you want to unregister from this event?')) return;
    var res = await api('unregister', { event_id: eventId });
    if (res.error) {
        alert('Warning: ' + res.error);
    } else {
        showToast(res.success, 'success');
    }
    var evPage = document.getElementById('page-events');
    var myPage = document.getElementById('page-myregistrations');
    if (evPage && evPage.classList.contains('active')) showAllEvents();
    if (myPage && myPage.classList.contains('active')) showMyRegistrations();
}

async function showMyRegistrations() {
    var container = document.getElementById('myRegsList');
    container.innerHTML = '<p style="color:var(--text-muted);font-style:italic;">Loading...</p>';

    var res = await api('my_registrations');

    if (res.error) {
        container.innerHTML = '<p style="color:var(--red);">' + esc(res.error) + '</p>';
        return;
    }

    if (!res.registrations || res.registrations.length === 0) {
        container.innerHTML = '<div style="text-align:center;padding:60px;color:var(--text-muted);">' +
            '<p style="font-size:16px;">You haven\'t registered for any events yet.</p>' +
            '<button class="btn-form" style="width:auto;padding:12px 28px;margin-top:20px;" onclick="showPage(\'events\')">Browse Events</button>' +
            '</div>';
        return;
    }

    var html = '<div class="table-wrapper"><table><thead><tr>' +
        '<th>Event Name</th><th>Date</th><th>Location</th>' +
        '<th>Registered On</th><th>Seats (Reg / Max)</th><th>Action</th>' +
        '</tr></thead><tbody>';

    for (var i = 0; i < res.registrations.length; i++) {
        var r = res.registrations[i];
        html += '<tr>' +
            '<td><strong>' + esc(r.event_name) + '</strong></td>' +
            '<td>' + formatDate(r.event_date) + '</td>' +
            '<td>' + esc(r.location) + '</td>' +
            '<td>' + formatDate(r.registration_date) + '</td>' +
            '<td>' + r.registered_count + ' / ' + r.max_seats + '</td>' +
            '<td><button class="btn-tbl delete" onclick="unregister(' + r.event_id + ')">Unregister</button></td>' +
            '</tr>';
    }

    html += '</tbody></table></div>';
    container.innerHTML = html;
}

function showAdminTab(tab) {
    document.querySelectorAll('.admin-tab').forEach(function (t) {
        t.classList.remove('active');
    });
    document.querySelectorAll('.admin-nav-btn').forEach(function (b) {
        b.classList.remove('active');
    });

    var tabEl = document.getElementById('admin-tab-' + tab);
    var btnEl = document.getElementById('tab-btn-' + tab);
    if (tabEl) tabEl.classList.add('active');
    if (btnEl) btnEl.classList.add('active');

    if (tab === 'dashboard') loadAdminDashboard();
    if (tab === 'events')    loadAdminEvents();
    if (tab === 'users')     loadAdminUsers();
}

async function loadAdminDashboard() {
    var statsDiv  = document.getElementById('dashboardStats');
    var recentDiv = document.getElementById('dashboardRecentEvents');
    statsDiv.innerHTML  = '<div class="stat-tile loading">Loading...</div>';
    recentDiv.innerHTML = '';

    var [statsRes, eventsRes] = await Promise.all([
        api('admin_stats'),
        api('get_events_admin')
    ]);

    if (statsRes.stats) {
        var s = statsRes.stats;
        statsDiv.innerHTML =
            tile(s.total_users,  'Total Users',        '') +
            tile(s.total_events, 'Total Events',       'gold') +
            tile(s.total_regs,   'Total Registrations','green') +
            tile(s.seats_filled, 'Seats Filled',       '');
    }

    if (eventsRes.events && eventsRes.events.length > 0) {
        var html = '<div class="table-wrapper"><table><thead><tr>' +
            '<th>Event</th><th>Date</th><th>Location</th><th>Seats</th><th>Registered</th><th>Fill %</th>' +
            '</tr></thead><tbody>';
        var events = eventsRes.events.slice(0, 5);
        events.forEach(function (ev) {
            var pct = Math.round((ev.registered_count / ev.max_seats) * 100);
            var color = pct >= 90 ? '#dc2626' : pct >= 60 ? '#f59e0b' : '#16a34a';
            html += '<tr><td><strong>' + esc(ev.event_name) + '</strong></td>' +
                '<td>' + formatDate(ev.event_date) + '</td>' +
                '<td>' + esc(ev.location) + '</td>' +
                '<td>' + ev.max_seats + '</td>' +
                '<td>' + ev.registered_count + '</td>' +
                '<td><div class="fill-bar"><div class="fill-bar-inner" style="width:' + pct + '%;background:' + color + '"></div></div>' + pct + '%</td>' +
                '</tr>';
        });
        html += '</tbody></table></div>';
        recentDiv.innerHTML = html;
    } else {
        recentDiv.innerHTML = '<p style="color:var(--text-muted);">No events yet.</p>';
    }
}

function tile(value, label, colorClass) {
    return '<div class="stat-tile ' + colorClass + '">' +
        '<span class="stat-value">' + value + '</span>' +
        '<span class="stat-desc">' + label + '</span>' +
        '</div>';
}

async function loadAdminEvents() {
    var tbody = document.getElementById('adminEventsList');
    tbody.innerHTML = '<tr><td colspan="8" class="loading-cell">Loading events...</td></tr>';

    var res = await api('get_events_admin');

    if (res.error) {
        tbody.innerHTML = '<tr><td colspan="8" class="loading-cell" style="color:var(--red)">' + esc(res.error) + '</td></tr>';
        return;
    }

    if (!res.events || res.events.length === 0) {
        tbody.innerHTML = '<tr><td colspan="8" class="empty-cell">No events yet. <a onclick="showAdminTab(\'add\')" style="cursor:pointer;color:var(--navy);font-weight:600;">Add one</a></td></tr>';
        return;
    }

    var html = '';
    res.events.forEach(function (ev, i) {
        var pct   = Math.round((ev.registered_count / ev.max_seats) * 100);
        var color = pct >= 90 ? '#dc2626' : pct >= 60 ? '#f59e0b' : '#16a34a';
        html += '<tr>' +
            '<td>' + (i + 1) + '</td>' +
            '<td><strong>' + esc(ev.event_name) + '</strong></td>' +
            '<td>' + formatDate(ev.event_date) + '</td>' +
            '<td>' + esc(ev.location) + '</td>' +
            '<td>' + ev.max_seats + '</td>' +
            '<td>' + ev.registered_count + '</td>' +
            '<td>' +
            '<div class="fill-bar"><div class="fill-bar-inner" style="width:' + pct + '%;background:' + color + '"></div></div>' +
            pct + '%' +
            '</td>' +
            '<td>' +
            '<button class="btn-tbl view"   onclick="viewEventRegistrations(' + ev.event_id + ', ' + jsq(ev.event_name) + ')">View</button>' +
            '<button class="btn-tbl edit"   onclick="openEditModal(' + ev.event_id + ')">Edit</button>' +
            '<button class="btn-tbl delete" onclick="deleteEvent(' + ev.event_id + ')">Delete</button>' +
            '</td>' +
            '</tr>';
    });
    tbody.innerHTML = html;
}

async function loadAdminUsers() {
    var tbody = document.getElementById('adminUsersList');
    tbody.innerHTML = '<tr><td colspan="7" class="loading-cell">Loading users...</td></tr>';

    var res = await api('get_users_admin');

    if (res.error) {
        tbody.innerHTML = '<tr><td colspan="7" class="loading-cell" style="color:var(--red)">' + esc(res.error) + '</td></tr>';
        return;
    }

    if (!res.users || res.users.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" class="empty-cell">No registered users yet.</td></tr>';
        return;
    }

    var html = '';
    res.users.forEach(function (u, i) {
        html += '<tr>' +
            '<td>' + (i + 1) + '</td>' +
            '<td><strong>' + esc(u.name) + '</strong></td>' +
            '<td>' + esc(u.email) + '</td>' +
            '<td>' + esc(u.phone || '-') + '</td>' +
            '<td>' + (u.created_at ? formatDate(u.created_at.substring(0, 10)) : '-') + '</td>' +
            '<td><span style="font-weight:600;">' + u.registration_count + '</span></td>' +
            '<td><button class="btn-tbl delete" onclick="deleteUser(' + u.user_id + ', ' + jsq(u.name) + ')">Delete</button></td>' +
            '</tr>';
    });
    tbody.innerHTML = html;
}

async function addEvent() {
    var name        = document.getElementById('newEventName').value.trim();
    var date        = document.getElementById('newEventDate').value;
    var location    = document.getElementById('newEventLocation').value.trim();
    var seats       = parseInt(document.getElementById('newEventSeats').value);
    var description = document.getElementById('newEventDescription').value.trim();

    hideAlert('addEventAlert');

    if (!name || !date || !location || !seats || seats < 1) {
        showAlert('addEventAlert', 'error', 'Please fill all required fields. Seats must be at least 1.');
        return;
    }

    var res = await api('add_event', { name, date, location, seats, description });

    if (res.error) {
        showAlert('addEventAlert', 'error', res.error);
    } else {
        showAlert('addEventAlert', 'success', res.success);
        document.getElementById('newEventName').value        = '';
        document.getElementById('newEventDate').value        = '';
        document.getElementById('newEventLocation').value    = '';
        document.getElementById('newEventSeats').value       = '';
        document.getElementById('newEventDescription').value = '';
        loadAdminEvents();
        loadAdminDashboard();
    }
}

var _allEventsCache = {};

async function openEditModal(eventId) {
    var res = await api('get_events_admin');
    if (!res.events) return;
    var ev = res.events.find(function (e) { return e.event_id == eventId; });
    if (!ev) return;

    document.getElementById('editEventId').value          = ev.event_id;
    document.getElementById('editEventName').value        = ev.event_name;
    document.getElementById('editEventDate').value        = ev.event_date;
    document.getElementById('editEventLocation').value    = ev.location;
    document.getElementById('editEventSeats').value       = ev.max_seats;
    document.getElementById('editEventDescription').value = ev.description || '';
    hideAlert('editEventAlert');

    document.getElementById('edit-modal-overlay').classList.add('open');
}

function closeEditModal() {
    document.getElementById('edit-modal-overlay').classList.remove('open');
}

async function saveEditEvent() {
    var eventId     = parseInt(document.getElementById('editEventId').value);
    var name        = document.getElementById('editEventName').value.trim();
    var date        = document.getElementById('editEventDate').value;
    var location    = document.getElementById('editEventLocation').value.trim();
    var seats       = parseInt(document.getElementById('editEventSeats').value);
    var description = document.getElementById('editEventDescription').value.trim();

    hideAlert('editEventAlert');

    if (!name || !date || !location || !seats) {
        showAlert('editEventAlert', 'error', 'Please fill all required fields.');
        return;
    }

    var res = await api('edit_event', { event_id: eventId, name, date, location, seats, description });

    if (res.error) {
        showAlert('editEventAlert', 'error', res.error);
    } else {
        closeEditModal();
        showToast(res.success, 'success');
        loadAdminEvents();
        loadAdminDashboard();
    }
}

async function deleteEvent(eventId) {
    if (!confirm('Delete this event and ALL its registrations? This cannot be undone.')) return;
    var res = await api('delete_event', { event_id: eventId });
    showToast(res.success || res.error, res.success ? 'success' : 'error');
    loadAdminEvents();
    loadAdminDashboard();
}

async function deleteUser(userId, name) {
    if (!confirm('Delete user "' + name + '" and all their registrations? This cannot be undone.')) return;
    var res = await api('delete_user', { user_id: userId });
    showToast(res.success || res.error, res.success ? 'success' : 'error');
    loadAdminUsers();
    loadAdminDashboard();
}

var adminRegistrationModalState = {
    eventId: null,
    eventName: ''
};

async function viewEventRegistrations(eventId, eventName) {
    adminRegistrationModalState.eventId = eventId;
    adminRegistrationModalState.eventName = eventName || '';
    document.getElementById('modal-title').innerText = 'Registrations - ' + eventName;
    document.getElementById('modal-overlay').classList.add('open');
    await loadEventRegistrationsModal();
}

async function loadEventRegistrationsModal() {
    if (!adminRegistrationModalState.eventId) return;

    var modalBody = document.getElementById('modal-body');
    modalBody.innerHTML = '<p style="color:var(--text-muted);">Loading...</p>';

    var res = await api('get_event_registrations&event_id=' + adminRegistrationModalState.eventId);

    if (res.error) {
        modalBody.innerHTML = '<p style="color:var(--red);">' + esc(res.error) + '</p>';
        return;
    }

    var eventDetails = res.event || {};
    var registrations = res.registrations || [];
    var availableUsers = res.available_users || [];
    var remainingSeats = Math.max(0, (parseInt(eventDetails.max_seats, 10) || 0) - (parseInt(eventDetails.registered_count, 10) || 0));
    var addDisabled = remainingSeats <= 0 || availableUsers.length === 0;
    var optionsHtml = '<option value="">Select a user</option>';

    if (availableUsers.length > 0) {
        optionsHtml += availableUsers.map(function (user) {
            return '<option value="' + user.user_id + '">' + esc(user.name) + ' (' + esc(user.email) + ')</option>';
        }).join('');
    } else {
        optionsHtml = '<option value="">No users available</option>';
    }

    var helperText = remainingSeats <= 0
        ? 'This event is currently full. Remove a registration or increase the seat limit to add someone.'
        : availableUsers.length === 0
            ? 'Every user is already registered for this event.'
            : 'Choose an existing user and add them to this event.';

    var html = '<div id="modalRegistrationAlert" class="alert" style="display:none"></div>' +
        '<div class="modal-summary-grid">' +
        modalStatCard('Registered', (eventDetails.registered_count || 0) + ' / ' + (eventDetails.max_seats || 0)) +
        modalStatCard('Available', remainingSeats) +
        modalStatCard('Can Be Added', availableUsers.length) +
        '</div>' +
        '<div class="modal-manage-card">' +
        '<div class="modal-manage-header">' +
        '<div><h4>Add Registration</h4><p>' + esc(helperText) + '</p></div>' +
        '</div>' +
        '<div class="modal-inline-form">' +
        '<div class="form-group modal-form-group">' +
        '<label>Select User</label>' +
        '<select id="adminRegistrationUser"' + (addDisabled ? ' disabled' : '') + '>' + optionsHtml + '</select>' +
        '</div>' +
        '<button class="btn-form modal-action-btn" onclick="addAdminRegistration()"' + (addDisabled ? ' disabled' : '') + '>Add Registration</button>' +
        '</div>' +
        '</div>' +
        '<div class="modal-manage-header modal-section-header">' +
        '<div><h4>Current Registrations</h4><p>' + registrations.length + ' participant(s) currently registered.</p></div>' +
        '</div>';

    if (registrations.length === 0) {
        html += '<div class="modal-empty-state">No registrations yet for this event.</div>';
    } else {
        html += '<div class="table-wrapper"><table class="admin-table"><thead><tr>' +
            '<th>#</th><th>Name</th><th>Email</th><th>Phone</th><th>Registered On</th><th>Action</th>' +
            '</tr></thead><tbody>';

        registrations.forEach(function (r, i) {
            html += '<tr>' +
                '<td>' + (i + 1) + '</td>' +
                '<td><strong>' + esc(r.name) + '</strong></td>' +
                '<td>' + esc(r.email) + '</td>' +
                '<td>' + esc(r.phone || '-') + '</td>' +
                '<td>' + formatDate(r.registration_date) + '</td>' +
                '<td><button class="btn-tbl delete" onclick="removeAdminRegistration(' + r.user_id + ', ' + jsq(r.name) + ')">Remove</button></td>' +
                '</tr>';
        });

        html += '</tbody></table></div>';
    }

    modalBody.innerHTML = html;
}

function modalStatCard(label, value) {
    return '<div class="modal-stat-card">' +
        '<span class="modal-stat-value">' + esc(value) + '</span>' +
        '<span class="modal-stat-label">' + esc(label) + '</span>' +
        '</div>';
}

async function addAdminRegistration() {
    if (!adminRegistrationModalState.eventId) return;

    var select = document.getElementById('adminRegistrationUser');
    if (!select || !select.value) {
        showAlert('modalRegistrationAlert', 'error', 'Please select a user to register.');
        return;
    }

    hideAlert('modalRegistrationAlert');

    var res = await api('admin_add_registration', {
        event_id: adminRegistrationModalState.eventId,
        user_id: parseInt(select.value, 10)
    });

    if (res.error) {
        showAlert('modalRegistrationAlert', 'error', res.error);
        return;
    }

    showToast(res.success, 'success');
    await refreshAdminRegistrationViews();
}

async function removeAdminRegistration(userId, name) {
    if (!adminRegistrationModalState.eventId) return;
    if (!confirm('Remove "' + name + '" from this event?')) return;

    var res = await api('admin_remove_registration', {
        event_id: adminRegistrationModalState.eventId,
        user_id: userId
    });

    if (res.error) {
        showToast(res.error, 'error');
        return;
    }

    showToast(res.success, 'success');
    await refreshAdminRegistrationViews();
}

async function refreshAdminRegistrationViews() {
    await Promise.all([
        loadEventRegistrationsModal(),
        loadAdminEvents(),
        loadAdminUsers(),
        loadAdminDashboard()
    ]);
}

function closeModal() {
    document.getElementById('modal-overlay').classList.remove('open');
    document.getElementById('modal-body').innerHTML = '';
    adminRegistrationModalState.eventId = null;
    adminRegistrationModalState.eventName = '';
}

async function api(action, body) {
    try {
        var options = {
            method: body ? 'POST' : 'GET',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'same-origin'
        };
        if (body) options.body = JSON.stringify(body);
        var res = await fetch('api.php?action=' + action, options);
        return await res.json();
    } catch (err) {
        console.error('API error:', err);
        return { error: 'Server error. Make sure Laragon / XAMPP is running.' };
    }
}

function showAlert(id, type, msg) {
    var el = document.getElementById(id);
    if (!el) return;
    el.className = 'alert alert-' + type;
    el.innerText = msg;
    el.style.display = 'block';
}

function hideAlert(id) {
    var el = document.getElementById(id);
    if (el) {
        el.style.display = 'none';
        el.innerText = '';
    }
}

function showToast(msg, type) {
    var old = document.getElementById('_toast');
    if (old) old.remove();

    var toast = document.createElement('div');
    toast.id = '_toast';
    toast.innerText = msg;
    toast.style.cssText = [
        'position:fixed',
        'bottom:32px',
        'right:32px',
        'padding:14px 24px',
        'border-radius:10px',
        'font-family:DM Sans,sans-serif',
        'font-size:15px',
        'font-weight:500',
        'z-index:9999',
        'box-shadow:0 8px 32px rgba(0,0,0,0.2)',
        'transition:opacity 0.3s',
        type === 'success'
            ? 'background:#16a34a;color:#fff'
            : 'background:#dc2626;color:#fff'
    ].join(';');

    document.body.appendChild(toast);
    setTimeout(function () {
        toast.style.opacity = '0';
        setTimeout(function () { toast.remove(); }, 300);
    }, 3000);
}

function esc(str) {
    if (str == null) return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function jsq(str) {
    return '\'' + String(str == null ? '' : str)
        .replace(/\\/g, '\\\\')
        .replace(/'/g, '\\\'')
        .replace(/\r/g, '\\r')
        .replace(/\n/g, '\\n')
        .replace(/&/g, '&amp;')
        .replace(/"/g, '&quot;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;') + '\'';
}

function formatDate(dateStr) {
    if (!dateStr) return '-';
    var d = new Date(dateStr);
    if (isNaN(d)) return dateStr;
    return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}
