(() => {
  'use strict';

  const groups = [
    ['常用', [
      ['#photoUploadBtn', '添加照片', '打开相册。最多挂 8 张。'],
      ['#profile-photo-delete', '删除照片', '点开自己上传的照片，点右上角的 ×。'],
      ['#profile-share', '分享', '复制网站链接，或分享自己的圣诞树。'],
      ['#profile-help', '提示', '打开这份说明。'],
      ['#profile-exit', '退出', '回到首页。游客照片会清除。'],
      ['#postcardBtn', '拍立得', '拍下当前场景。'],
      ['#postcardDownloadBtn', '下载', '保存拍立得 PNG。'],
      ['#postcardCloseBtn', '关闭', '关闭拍立得预览。'],
      ['#soundToggle', '音效', '开启或关闭互动声音。'],
    ]],
    ['底栏', [
      ['[data-mode="tree"]', '圣诞树', '把奶蛙聚成一棵圣诞树。'],
      ['[data-mode="heart"]', '爱心', '把奶蛙排成完整爱心。'],
      ['[data-mode="scatter"]', '镜湖', '把奶蛙散到湖面。'],
      ['[data-mode="nebula"]', '星散', '展开奶蛙和照片。'],
      ['[data-mode="vortex"]', '星环', '把奶蛙排成旋转的星环。'],
      ['[data-mood="smirk"]', '微笑', '切换微笑表情。'],
      ['[data-mood="happy"]', '开心', '切换开心表情。'],
      ['[data-mood="zen"]', '闭眼', '切换闭眼表情。'],
      ['[data-glaze="classic"]', '原色', '换回金黄色。'],
      ['[data-glaze="matcha"]', '抹茶', '换成抹茶绿。'],
      ['[data-glaze="cocoa"]', '焦糖', '换成焦糖色。'],
      ['[data-glaze="berry"]', '莓果', '换成莓果粉。'],
      ['[data-lens="0"]', '标准', '回到默认远景。'],
      ['[data-lens="1"]', '低角度', '从较低的位置仰看。'],
      ['[data-lens="2"]', '特写', '靠近看奶蛙。'],
    ]],
    ['舞台', [
      ['#islandOrbBtn', '展开', '打开舞台设置。'],
      ['#islandFoldBtn', '收起', '合上舞台设置。'],
      ['[data-pose="hang"]', '悬挂', '让奶蛙自然悬挂。'],
      ['[data-pose="neat"]', '整齐', '让奶蛙规则排列。'],
      ['[data-pose="stack"]', '列阵', '把奶蛙排成几列。'],
      ['#nailongWaveBtn', '人浪', '让奶蛙依次跳动。'],
      ['#partyGatherBtn', '聚会', '把奶蛙围到一起。'],
      ['#slideToGatherThumb', '开启聚会', '向右拖动滑块。'],
      ['#cheersToastBtn', '碰杯', '播放聚会碰杯效果。'],
      ['#sitPovBtn', '座位', '从聚会座位观看。'],
      ['#returnTreeBtn', '返回', '结束聚会，回到树前。'],
      ['#leverKnob', '拉杆', '向下拉，放出奶蛙。'],
      ['#btnInstantDispense', '加一只', '添加一只奶蛙。'],
      ['#superBurstBtn', '加多只', '连续添加奶蛙。'],
    ]],
    ['场景', [
      ['#atelierToggle', '设置', '打开画面设置。'],
      ['#bouncinessSlider', '弹性', '调整奶蛙回弹幅度。', '#atelierToggle'],
      ['#wiggleSlider', '节奏', '调整奶蛙摇摆速度。', '#atelierToggle'],
      ['[data-aurora="0"]', '金色极光', '换上暖金色天空。'],
      ['[data-aurora="1"]', '绿色极光', '换上薄荷绿天空。'],
      ['[data-aurora="2"]', '粉色极光', '换上粉紫色天空。'],
      ['[data-aurora="3"]', '蓝色极光', '换上深蓝色天空。'],
      ['[data-aurora="4"]', '琥珀极光', '换上琥珀色天空。'],
      ['[data-weather="0"]', '飘雪', '让天空落雪。'],
      ['[data-weather="1"]', '金光', '让金色光点飘浮。'],
      ['[data-weather="2"]', '萤火', '让光点像萤火闪烁。'],
      ['[data-weather="3"]', '风雪', '开启更密集的风雪。'],
      ['#snowGlobeBtn', '玻璃球', '开关场景的玻璃罩。'],
      ['#autoConcertBtn', '音乐盒', '开关音乐演奏。'],
      ['#breathToggle', '微风', '开启或关闭微风。'],
      ['#gestureToggle', '手势', '允许使用摄像头手势控制。'],
    ]],
    ['贺卡', [
      ['#topAddCardBtn', '写贺卡', '打开贺卡编辑器。'],
      ['#topReadCardsBtn', '读贺卡', '打开挂在树上的贺卡。'],
      ['[data-paper-pick="custard"]', '米色', '换成米色信纸。'],
      ['[data-paper-pick="blush"]', '浅粉', '换成浅粉信纸。'],
      ['[data-paper-pick="mint"]', '薄荷', '换成薄荷绿信纸。'],
      ['[data-paper-pick="velvet"]', '深紫', '换成深紫信纸。'],
      ['#cardInspireBtn', '灵感', '填入一条祝福灵感。'],
      ['#cardStudioForm button[type="submit"]', '挂贺卡', '把写好的贺卡挂到树上。'],
      ['#viewerPrevBtn', '上一张', '翻到上一张贺卡。'],
      ['#viewerNextBtn', '下一张', '翻到下一张贺卡。'],
      ['#viewerShareBtn', '分享贺卡', '复制当前贺卡的链接。'],
      ['#viewerCloseBtn', '关闭', '收起贺卡。'],
    ]],
  ];

  function makeIcon(control) {
    const icon = document.createElement('span');
    icon.className = 'profile-help-icon';
    icon.setAttribute('aria-hidden', 'true');
    const svg = control.querySelector('svg');
    if (svg) {
      icon.append(svg.cloneNode(true));
    } else if (control.style.background) {
      icon.style.setProperty('--help-swatch', control.style.background);
      icon.classList.add('profile-help-swatch');
    } else if (control.matches('[data-lens]')) {
      icon.classList.add('profile-help-lens');
      if (control.dataset.lens === '0') icon.classList.add('profile-help-lens-wide');
    } else {
      icon.classList.add(control.id === 'leverKnob' ? 'profile-help-lever' : 'profile-help-slider');
    }
    return icon;
  }

  window.populateMochiHelp = (mode) => {
    const target = document.getElementById('profile-help-items');
    if (target.firstChild) return;
    for (const [title, rows] of groups) {
      const section = document.createElement('section');
      const heading = document.createElement('h3');
      const list = document.createElement('dl');
      heading.textContent = title;
      for (const [selector, label, description, iconSelector] of rows) {
        if (mode === 'shared' && ['#photoUploadBtn', '#profile-photo-delete'].includes(selector)) continue;
        const control = document.querySelector(selector);
        if (!control) continue;
        const parent = control.closest('#topRightIcons, #dispenserDock, #atelierDrawer, #cardStudioModal, #cardViewerModal');
        if (document.body.classList.contains('canvas-scene') && parent && (
          getComputedStyle(parent).display === 'none' || getComputedStyle(control).display === 'none'
          || title === '贺卡' || title === '场景'
        )) continue;
        const term = document.createElement('dt');
        const detail = document.createElement('dd');
        term.append(makeIcon(iconSelector ? document.querySelector(iconSelector) : control), document.createTextNode(label));
        detail.textContent = description;
        list.append(term, detail);
      }
      if (list.childNodes.length) {
        section.append(heading, list);
        target.append(section);
      }
    }
  };
})();
