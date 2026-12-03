(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const profile = JSON.parse($('mochi-profile').textContent);
  const { mode, username, shareId } = profile;
  const account = mode === 'account';
  const shared = mode === 'shared';
  const toolbar = $('profile-toolbar');
  const shareMine = $('profile-share-mine');
  const websiteUrl = new URL('/', location.href).href;
  const groups = { mode: 'mode', pose: 'pose', mood: 'mood', glaze: 'glaze', lens: 'lens' };
  let photos = [];
  let scene;
  let statusTimer;
  let busy = false;
  let loaded = false;
  let lastSettings = '';
  let settingsTimer;
  let settingsWrite = Promise.resolve();
  let photoIndex = -1;

  function notice(message) {
    const node = $('profile-status');
    node.textContent = message;
    node.hidden = false;
    clearTimeout(statusTimer);
    statusTimer = setTimeout(() => { node.hidden = true; }, 4400);
  }

  async function request(path, options = {}) {
    const response = await fetch(path, {
      ...options, headers: { 'Content-Type': 'application/json' },
      body: options.body ? JSON.stringify(options.body) : undefined,
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || '操作失败，请重试。');
    return result;
  }

  function updateButtons() {
    shareMine.disabled = busy || !loaded;
    $('photoUploadBtn').disabled = busy || !loaded;
    $('photoFileInput').disabled = busy || !loaded;
    $('profile-photo-delete').disabled = busy || !loaded;
    $('profile-exit').disabled = busy;
  }

  function getSettings() {
    const settings = {};
    for (const [key, attr] of Object.entries(groups)) {
      const button = document.querySelector(`[data-${attr}].active, [data-${attr}].selected`);
      if (button) settings[key] = button.dataset[attr];
    }
    if (document.body.classList.contains('gather-active')) settings.mode = 'gather';
    return settings;
  }

  function applySettings(settings) {
    for (const key of ['pose', 'mode', 'mood', 'glaze', 'lens']) {
      const option = settings?.[key];
      if (typeof option !== 'string' || !/^[a-z0-9]+$/.test(option)) continue;
      if (key === 'mode' && option === 'gather') $('partyGatherBtn').click();
      else if (!(key === 'mode' && option === 'tree' && settings.pose && settings.pose !== 'hang')) {
        const button = document.querySelector(`[data-${groups[key]}="${option}"]`);
        if (button && !button.matches('.active, .selected')) button.click();
      }
    }
  }

  function sendScene() {
    return { photos, settings: getSettings() };
  }

  function makeJpeg(image) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 512;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 512, 512);
    const side = Math.min(image.naturalWidth, image.naturalHeight);
    ctx.drawImage(image, (image.naturalWidth - side) / 2, (image.naturalHeight - side) / 2, side, side, 0, 0, 512, 512);
    let data = canvas.toDataURL('image/jpeg', .82);
    if (data.length > 140_000) data = canvas.toDataURL('image/jpeg', .55);
    if (data.length > 140_000) {
      const small = document.createElement('canvas');
      small.width = small.height = 320;
      small.getContext('2d').drawImage(canvas, 0, 0, 320, 320);
      data = small.toDataURL('image/jpeg', .55);
    }
    return data;
  }

  const loadImage = (src) => new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = src;
  });

  async function displayPhotos() {
    const images = await Promise.all(photos.map(loadImage));
    scene.applyPhotos(images);
  }

  async function commitPhotos(nextPhotos, removedPhoto) {
    if (account) {
      await settingsWrite;
      const settings = getSettings();
      const body = { photos: nextPhotos, settings };
      if (removedPhoto) body.removedPhoto = removedPhoto;
      await request('/api/tree', { method: 'PUT', body });
      lastSettings = JSON.stringify(settings);
    }
    photos = nextPhotos;
    await displayPhotos();
    scheduleSettings();
  }

  function flushSettings() {
    clearTimeout(settingsTimer);
    if (!account || !loaded) return settingsWrite;
    settingsWrite = settingsWrite.then(async () => {
      const settings = getSettings();
      const signature = JSON.stringify(settings);
      if (signature === lastSettings) return;
      await request('/api/tree', { method: 'PATCH', body: { settings } });
      lastSettings = signature;
    }).catch((error) => {
      notice('设置未能保存。' + error.message);
    });
    return settingsWrite;
  }

  function scheduleSettings() {
    if (!account || !loaded) return;
    clearTimeout(settingsTimer);
    settingsTimer = setTimeout(() => {
      if (busy) scheduleSettings();
      else flushSettings();
    }, 800);
  }

  const photoDialog = $('profile-photo-dialog');
  const photoImage = $('profile-photo-image');
  const photoError = $('profile-photo-error');
  $('profile-photo-delete').hidden = shared;

  window.mochiOpenPhoto = (index) => {
    if (!loaded || !photos[index]) return false;
    photoIndex = index;
    photoImage.src = photos[index];
    photoError.hidden = true;
    if (!photoDialog.open) photoDialog.showModal();
    return true;
  };

  $('profile-photo-delete').onclick = async () => {
    if (shared || busy || !loaded || !photos[photoIndex]) return;
    const removed = photos[photoIndex];
    const remaining = photos.filter((_, index) => index !== photoIndex);
    busy = true;
    const close = photoDialog.querySelector('form button');
    close.disabled = true;
    updateButtons();
    try {
      await commitPhotos(remaining, removed);
      photoDialog.close();
      notice('已删除这张照片。');
    } catch (error) {
      photoError.textContent = '删除失败。' + error.message;
      photoError.hidden = false;
    } finally {
      busy = false;
      close.disabled = false;
      updateButtons();
    }
  };
  photoDialog.addEventListener('cancel', (event) => { if (busy) event.preventDefault(); });
  photoDialog.addEventListener('close', () => {
    photoIndex = -1;
    photoImage.removeAttribute('src');
  });

  const shareDialog = $('profile-share-dialog');
  const shareOutput = $('profile-share-url');
  const shareResult = $('profile-share-result');
  const shareStatus = $('profile-share-status');
  function showLink(url) {
    shareOutput.value = url;
    shareResult.hidden = false;
    shareOutput.focus();
    shareOutput.select();
  }
  $('profile-share').onclick = () => {
    shareResult.hidden = true;
    shareStatus.textContent = '';
    shareDialog.showModal();
  };
  $('profile-share-website').onclick = () => showLink(websiteUrl);
  shareMine.onclick = async () => {
    if (!account || busy || !loaded) return;
    busy = true;
    shareStatus.textContent = '正在生成链接…';
    updateButtons();
    try {
      await settingsWrite;
      const result = await request('/api/share', { method: 'POST', body: sendScene() });
      lastSettings = JSON.stringify(getSettings());
      shareStatus.textContent = '已保存圣诞树并生成专属链接。访客需要网站访问密码。';
      showLink(new URL(result.url, location.href).href);
    } catch (error) { shareStatus.textContent = error.message; }
    finally { busy = false; updateButtons(); }
  };
  $('profile-copy').onclick = async () => {
    try {
      await navigator.clipboard.writeText(shareOutput.value);
      shareStatus.textContent = '链接已复制。';
    } catch {
      shareOutput.focus();
      shareOutput.select();
      shareStatus.textContent = '已选中链接，可以长按或使用键盘复制。';
    }
  };

  $('profile-exit').onclick = async () => {
    if (!account) return location.replace('/');
    const button = $('profile-exit');
    button.disabled = true;
    try {
      await flushSettings();
      await request('/api/logout', { method: 'POST', body: {} });
      location.replace('/');
    } catch (error) {
      notice(error.message);
      button.disabled = false;
    }
  };

  window.addEventListener('pageshow', (event) => {
    if (event.persisted && !shared) location.reload();
  });

  $('profile-label').textContent = shared ? `${username} 的圣诞树` : account ? username : '游客模式';
  const exitLabel = account ? '退出登录' : shared ? '返回首页' : '退出游客';
  $('profile-exit').setAttribute('aria-label', exitLabel);
  $('profile-exit').title = exitLabel;
  shareMine.hidden = !account;
  $('profile-share-explain').textContent = account
    ? '分享个人圣诞树会把当前照片和阵形保存到专属链接。以后再次分享会更新同一个链接。'
    : '分享本网站会打开网站入口。登录账户后可以生成个人圣诞树链接。';
  $('profile-help-mode').textContent = shared
    ? '正在浏览他人分享的圣诞树。可以切换效果与拍照。'
    : account ? '照片和设置自动保存。点开自己的照片，右上角 × 可以删除。'
      : '上传的照片只在当前页面保留。刷新或退出后会清除。';
  $('profile-help').onclick = () => {
    window.populateMochiHelp(mode);
    $('profile-help-dialog').showModal();
  };
  toolbar.hidden = false;
  if (shared) $('photoUploadBtn').hidden = true;
  updateButtons();

  $('photoFileInput').onchange = async (event) => {
    if (shared || busy || !loaded) return;
    const picked = Array.from(event.target.files || []);
    event.target.value = '';
    if (!picked.length) return;
    const available = 8 - photos.length;
    if (!available) {
      notice('已挂满 8 张。点开一张照片，用右上角的 × 删除。');
      return;
    }
    busy = true;
    updateButtons();
    try {
      const next = [];
      for (const file of picked.slice(0, available)) {
        if (!file.type.startsWith('image/') || file.size > 20_000_000) continue;
        const blob = URL.createObjectURL(file);
        try { next.push(makeJpeg(await loadImage(blob))); }
        catch { /* Unsupported files are skipped. */ }
        finally { URL.revokeObjectURL(blob); }
      }
      if (!next.length) {
        notice('没有可用的照片，请选择浏览器支持的图片。');
        return;
      }
      document.querySelector('[data-mode="nebula"]').click();
      await commitPhotos(photos.concat(next));
      notice(account ? `已自动保存 ${next.length} 张照片。` : `已添加 ${next.length} 张照片，退出后会清除。`);
    } catch (error) { notice(error.message); }
    finally { busy = false; updateButtons(); }
  };

  window.mochiTreeReady = async (adapter) => {
    scene = adapter;
    if (!account && !shared) {
      loaded = true;
      updateButtons();
      return;
    }
    try {
      const saved = await request(shared ? '/api/shared/' + shareId : '/api/tree');
      photos = saved.photos;
      await displayPhotos();
      applySettings(saved.settings);
      lastSettings = JSON.stringify(getSettings());
      loaded = true;
      if (account) {
        const watcher = new MutationObserver(scheduleSettings);
        for (const prop of Object.values(groups)) {
          document.querySelectorAll(`[data-${prop}]`).forEach((control) =>
            watcher.observe(control, { attributes: true, attributeFilter: ['class'] }));
        }
        let gathering = document.body.classList.contains('gather-active');
        new MutationObserver(() => {
          const current = document.body.classList.contains('gather-active');
          if (gathering !== current) { gathering = current; scheduleSettings(); }
        }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
      }
    } catch (error) {
      notice(error.message);
    } finally { updateButtons(); }
  };
})();
