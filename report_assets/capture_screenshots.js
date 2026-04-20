const path = require('path');
const puppeteer = require('puppeteer-core');

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const baseUrl = 'http://localhost/event_system/';
const outputDir = path.resolve(__dirname);

function log(step) {
  process.stdout.write(step + '\n');
}

async function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function clearToast(page) {
  await page.evaluate(() => {
    const toast = document.getElementById('_toast');
    if (toast) toast.remove();
  });
}

async function capture(page, fileName, selector) {
  if (selector) {
    const element = await page.$(selector);
    if (element) {
      await element.screenshot({ path: path.join(outputDir, fileName) });
      return;
    }
  }
  await page.screenshot({ path: path.join(outputDir, fileName), fullPage: true });
}

async function main() {
  const browser = await puppeteer.launch({
    executablePath: chromePath,
    headless: 'new',
    protocolTimeout: 120000,
    defaultViewport: { width: 1440, height: 1100 },
    args: ['--no-sandbox', '--disable-dev-shm-usage'],
  });

  const stamp = Date.now();
  const testUser = {
    name: `Report User ${stamp}`,
    email: `report_user_${stamp}@example.com`,
    password: 'test1234',
    phone: '9876543210',
  };

  const userPage = await browser.newPage();
  const adminPage = await browser.newPage();
  userPage.setDefaultTimeout(30000);
  adminPage.setDefaultTimeout(30000);

  try {
    log('home');
    await userPage.goto(baseUrl, { waitUntil: 'domcontentloaded' });
    await wait(1200);
    await capture(userPage, 'home.png', '#page-home');

    log('signup page');
    await userPage.evaluate(() => showPage('signup'));
    await wait(500);
    await capture(userPage, 'signup.png', '#page-signup');

    log('signup submit');
    await userPage.type('#signupName', testUser.name);
    await userPage.type('#signupEmail', testUser.email);
    await userPage.type('#signupPassword', testUser.password);
    await userPage.type('#signupPhone', testUser.phone);
    await userPage.evaluate(() => doSignup());
    await userPage.waitForFunction(() => {
      const el = document.getElementById('signupSuccess');
      return el && el.style.display !== 'none';
    });
    await userPage.waitForFunction(() => document.getElementById('page-login').classList.contains('active'));

    log('user login');
    await userPage.type('#loginEmail', testUser.email);
    await userPage.type('#loginPassword', testUser.password);
    await userPage.evaluate(() => doLogin());
    await userPage.waitForFunction(() => document.getElementById('page-events').classList.contains('active'));
    await userPage.waitForSelector('.event-card');
    await clearToast(userPage);
    await capture(userPage, 'events.png', '#page-events');

    log('register event');
    await userPage.evaluate(() => {
      const button = document.querySelector('.btn-register.register');
      if (button) button.click();
    });
    await userPage.waitForFunction(() => {
      const toast = document.getElementById('_toast');
      return toast && /registered/i.test(toast.innerText);
    });
    await clearToast(userPage);
    await userPage.evaluate(() => showPage('myregistrations'));
    await userPage.waitForFunction(() => document.getElementById('page-myregistrations').classList.contains('active'));
    await userPage.waitForSelector('#myRegsList table');
    await capture(userPage, 'my_registrations.png', '#page-myregistrations');

    log('admin login');
    await adminPage.goto(baseUrl, { waitUntil: 'domcontentloaded' });
    await adminPage.evaluate(() => showPage('login'));
    await adminPage.type('#loginEmail', 'admin@nitk.edu.in');
    await adminPage.type('#loginPassword', 'admin123');
    await adminPage.evaluate(() => doLogin());
    await adminPage.waitForFunction(() => document.getElementById('page-admin').classList.contains('active'));
    await adminPage.waitForFunction(() => {
      const tiles = document.querySelectorAll('#dashboardStats .stat-tile');
      return tiles.length > 0 && !/Loading/i.test(tiles[0].innerText);
    });
    await capture(adminPage, 'admin_dashboard.png', '#page-admin');

    log('admin registrations modal');
    await adminPage.evaluate(() => showAdminTab('events'));
    await adminPage.waitForSelector('#adminEventsList .btn-tbl.view');
    await adminPage.click('#adminEventsList .btn-tbl.view');
    await adminPage.waitForFunction(() => document.getElementById('modal-overlay').classList.contains('open'));
    await wait(800);
    await capture(adminPage, 'admin_registrations_modal.png', '#modal-overlay');

    log('cleanup');
    await adminPage.evaluate(async (email) => {
      const usersRes = await api('get_users_admin');
      const user = (usersRes.users || []).find((item) => item.email === email);
      if (user) {
        await api('delete_user', { user_id: user.user_id });
      }
    }, testUser.email);
    await wait(1200);
  } finally {
    await userPage.close();
    await adminPage.close();
    await browser.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
