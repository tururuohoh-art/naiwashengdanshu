const byId = (id) => document.getElementById(id);
const status = byId('entry-status');
const gate = byId('gate-pane');
const modes = byId('mode-pane');
const auth = byId('auth-pane');
let registering = false;
let sessionUsername = null;

function show(pane) {
  for (const element of [gate, modes, auth]) element.hidden = element !== pane;
  status.hidden = true;
}

function errorMessage(error) {
  status.textContent = error.message || '连接失败，请稍后重试。';
  status.hidden = false;
}

async function post(path, payload) {
  const response = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || '这一步暂时无法完成。');
  return result;
}

const openModes = () => {
  if (/^\/t\/[a-f0-9]{36}$/.test(location.pathname)) {
    location.reload();
    return;
  }
  const userButton = byId('show-auth');
  userButton.textContent = sessionUsername ? '进入我的圣诞树' : '用户登录';
  show(modes);
};

byId('show-auth').onclick = () => sessionUsername ? location.assign('/my-tree') : show(auth);
byId('back-to-modes').onclick = openModes;

function setAuthMode(isRegistering) {
  registering = isRegistering;
  byId('register-tab').setAttribute('aria-pressed', String(registering));
  byId('login-tab').setAttribute('aria-pressed', String(!registering));
  byId('username-label').textContent = registering ? '设置账户名' : '账户名';
  byId('account-pin-label').textContent = registering ? '设置密码' : '密码';
  byId('account-pin').autocomplete = registering ? 'new-password' : 'current-password';
  byId('auth-submit').textContent = registering ? '创建账户并进入' : '登录';
  status.hidden = true;
}
byId('login-tab').onclick = () => setAuthMode(false);
byId('register-tab').onclick = () => setAuthMode(true);

byId('gate-form').onsubmit = async (event) => {
  event.preventDefault();
  const button = event.submitter;
  button.disabled = true;
  try {
    await post('/api/unlock', { password: byId('site-pin').value });
    byId('site-pin').value = '';
    if (/^\/t\//.test(location.pathname)) return location.reload();
    const current = await fetch('/api/session').then((response) => response.json());
    sessionUsername = current.username;
    openModes();
  } catch (error) {
    byId('site-pin').value = '';
    errorMessage(error);
  } finally { button.disabled = false; }
};

byId('auth-form').onsubmit = async (event) => {
  event.preventDefault();
  const button = event.submitter;
  const username = byId('username').value.trim();
  const password = byId('account-pin').value;
  if (!/^(?=[a-z0-9]{8}$)(?=.*[a-z])(?=.*\d)/i.test(username)) {
    errorMessage(new Error('账户名须为 8 位，并且同时包含英文字母和数字。'));
    return;
  }
  if (!/^\d{6}$/.test(password)) {
    errorMessage(new Error('密码须为 6 位数字。'));
    return;
  }
  button.disabled = true;
  try {
    await post(registering ? '/api/register' : '/api/login', { username, password });
    location.assign('/my-tree');
  } catch (error) {
    errorMessage(error);
  } finally { button.disabled = false; }
};

try {
  const current = await fetch('/api/session');
  if (current.ok) {
    sessionUsername = (await current.json()).username;
    openModes();
  } else show(gate);
} catch (error) {
  show(gate);
  errorMessage(error);
}
