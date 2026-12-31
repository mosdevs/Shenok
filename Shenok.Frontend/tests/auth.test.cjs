const test = require('node:test');
const assert = require('node:assert/strict');
const { loadTS, createHooks, findAll, native } = require('./helpers/render-harness.cjs');

function authFixture(api, onAuthenticated = async () => {}) {
  const hooks = createHooks();
  const ui = Object.fromEntries(['ActionButton', 'BrandMark', 'Card', 'Field', 'InlineMessage'].map((name) => [name, name]));
  const { AuthScreen } = loadTS('src/screens/AuthScreen.tsx', {
    react: hooks.React, 'react-native': native, '../components/ui': ui,
    '../api/client': { api, messageFor: (error) => error.message },
  });
  const render = () => hooks.render(AuthScreen, { onAuthenticated });
  const field = (label, value) => {
    const node = findAll(render(), (item) => item.type === 'Field' && item.props.label === label)[0];
    assert.ok(node, `Missing field: ${label}`);
    node.props.onChangeText(value);
  };
  const action = (label) => {
    const node = findAll(render(), (item) => item.type === 'ActionButton' && item.props.label === label)[0];
    assert.ok(node, `Missing action: ${label}`);
    return node.props.onPress();
  };
  const switchContact = (label) => {
    const node = findAll(render(), (item) => item.type === 'Pressable' && findAll(item, (child) => child.type === 'Text' && child.props.children === label).length)[0];
    assert.ok(node);
    node.props.onPress();
  };
  return { render, field, action, switchContact };
}

test('OTP confirmation keeps the selected login contact after switching between phone and email', async () => {
  const requested = [];
  const confirmed = [];
  let accepted = 0;
  const fixture = authFixture({
    requestOtp: async (body) => requested.push(body),
    confirmOtp: async (body) => { confirmed.push(body); return { accessToken: 'test-access' }; },
  }, async () => { accepted++; });
  fixture.switchContact('موبایل');
  fixture.field('شماره موبایل', '09120000000');
  fixture.switchContact('ایمیل');
  fixture.field('ایمیل', 'user@example.test');
  await fixture.action('ورود با کد یک‌بارمصرف');
  fixture.field('کد تایید', '123456');
  await fixture.action('تایید و ادامه');
  assert.deepEqual(requested, [{ email: 'user@example.test', phoneNumber: null, purpose: 'login' }]);
  assert.deepEqual(confirmed, [{ email: 'user@example.test', phoneNumber: null, code: '123456', purpose: 'login' }]);
  assert.equal(accepted, 1);
});

test('registration confirms against the phone channel when both contacts were supplied', async () => {
  const confirmed = [];
  const fixture = authFixture({
    register: async () => ({}),
    confirmOtp: async (body) => { confirmed.push(body); return { accessToken: 'test-access' }; },
  });
  findAll(fixture.render(), (item) => item.type === 'Pressable' && item.props.accessibilityLabel === 'حساب ندارید؟ ثبت‌نام کنید')[0].props.onPress();
  fixture.field('نام کاربری', 'listener');
  fixture.field('نام نمایشی', 'شنونده');
  fixture.field('ایمیل', 'user@example.test');
  fixture.field('شماره موبایل', '09120000000');
  await fixture.action('ایجاد حساب کاربری');
  fixture.field('کد تایید', '654321');
  await fixture.action('تایید و ادامه');
  assert.deepEqual(confirmed, [{ email: null, phoneNumber: '09120000000', code: '654321', purpose: 'register' }]);
});

test('authentication awaits the app callback and surfaces its failure', async () => {
  const fixture = authFixture({ login: async () => ({ accessToken: 'test-access' }) }, async () => { throw new Error('ذخیره ورود ممکن نشد'); });
  fixture.field('ایمیل', 'user@example.test');
  fixture.field('رمز عبور', 'test-password');
  await fixture.action('ورود به حساب');
  assert.equal(findAll(fixture.render(), (item) => item.type === 'InlineMessage')[0].props.message, 'ذخیره ورود ممکن نشد');
});

test('Persian and Arabic digits in phone and OTP are normalized without changing passwords', async () => {
  let requested;
  let confirmed;
  let login;
  const fixture = authFixture({
    requestOtp: async (body) => { requested = body; },
    confirmOtp: async (body) => { confirmed = body; return {}; },
    login: async (body) => { login = body; return {}; },
  });
  fixture.switchContact('موبایل');
  fixture.field('شماره موبایل', '۰۹١۲۰۰۰۰۰۰۰');
  fixture.field('رمز عبور', 'Secret۱۲٣');
  await fixture.action('ورود به حساب');
  assert.equal(login.phoneNumber, '09120000000');
  assert.equal(login.password, 'Secret۱۲٣');
  await fixture.action('ورود با کد یک‌بارمصرف');
  fixture.field('کد تایید', '۱۲٣۴۵٦');
  await fixture.action('تایید و ادامه');
  assert.equal(requested.phoneNumber, '09120000000');
  assert.equal(confirmed.code, '123456');
});

test('an invalidated API session returns the mounted app to its login screen', async () => {
  const hooks = createHooks();
  const tokens = { accessToken: 'test-access', refreshToken: 'test-refresh', accessTokenExpiresAt: '2099-01-01T00:00:00Z' };
  let listener;
  let unsubscribed = false;
  const { default: App } = loadTS('App.tsx', {
    react: hooks.React, 'react-native': native,
    'expo-font': { useFonts: () => [true, null] },
    'react-native-safe-area-context': { SafeAreaProvider: 'SafeAreaProvider', SafeAreaView: 'SafeAreaView' },
    './assets/fonts/Vazirmatn-Regular.ttf': 1, './assets/fonts/Vazirmatn-Bold.ttf': 2,
    './src/screens/MainApp': { MainApp: 'MainApp' },
    './src/screens/AuthScreen': { AuthScreen: 'AuthScreen' },
    './src/api/client': {
      loadStoredSession: async () => tokens, saveSession: async () => {}, clearSession: async () => {},
      lastStorageErrorSnapshot: () => null,
      subscribeToSession: (callback) => { listener = callback; return () => { unsubscribed = true; }; },
    },
  });
  hooks.render(App);
  hooks.flushEffects();
  await new Promise(setImmediate);
  assert.equal(findAll(hooks.render(App), (item) => item.type === 'MainApp').length, 1);
  listener(null);
  assert.equal(findAll(hooks.render(App), (item) => item.type === 'AuthScreen').length, 1);
  hooks.cleanup();
  assert.equal(unsubscribed, true);
});

test('a delayed login storage write cannot undo a newer sign-out event in App', async () => {
  const hooks = createHooks();
  let listener;
  let finishWrite;
  const { default: App } = loadTS('App.tsx', {
    react: hooks.React, 'react-native': native,
    'expo-font': { useFonts: () => [true, null] },
    'react-native-safe-area-context': { SafeAreaProvider: 'SafeAreaProvider', SafeAreaView: 'SafeAreaView' },
    './assets/fonts/Vazirmatn-Regular.ttf': 1, './assets/fonts/Vazirmatn-Bold.ttf': 2,
    './src/screens/MainApp': { MainApp: 'MainApp' },
    './src/screens/AuthScreen': { AuthScreen: 'AuthScreen' },
    './src/api/client': {
      loadStoredSession: async () => null, clearSession: async () => listener(null),
      saveSession: async (tokens) => { listener(tokens); await new Promise((resolve) => { finishWrite = resolve; }); },
      lastStorageErrorSnapshot: () => null,
      subscribeToSession: (callback) => { listener = callback; return () => {}; },
    },
  });
  hooks.render(App); hooks.flushEffects();
  await new Promise(setImmediate);
  const login = findAll(hooks.render(App), (item) => item.type === 'AuthScreen')[0].props.onAuthenticated({ accessToken: 'test-access' });
  assert.equal(findAll(hooks.render(App), (item) => item.type === 'MainApp').length, 1);
  listener(null);
  finishWrite();
  await login;
  assert.equal(findAll(hooks.render(App), (item) => item.type === 'AuthScreen').length, 1);
  hooks.cleanup();
});
