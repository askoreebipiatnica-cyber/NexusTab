(function () {
  try {
    var root = document.documentElement;
    var rawBootBg = window.localStorage.getItem('nexus_tab_boot_bg');
    var fallbackBgCss = window.localStorage.getItem('nexus_tab_boot_bg_css');
    var fallbackContrast = window.localStorage.getItem('nexus_tab_boot_contrast');

    var bgColor = '#0f172a';
    var bgImage = '';
    var contrast = fallbackContrast || '';

    if (rawBootBg && rawBootBg.charAt(0) === '{') {
      var parsed = JSON.parse(rawBootBg);
      if (parsed && typeof parsed === 'object') {
        if (
          typeof parsed.backgroundColor === 'string' &&
          /^#[0-9a-fA-F]{3,8}$/.test(parsed.backgroundColor.trim())
        ) {
          bgColor = parsed.backgroundColor.trim();
        }
        if (typeof parsed.backgroundImage === 'string') {
          bgImage = parsed.backgroundImage;
        }
        if (parsed.contrast === 'light' || parsed.contrast === 'dark') {
          contrast = parsed.contrast;
        }
      }
    } else if (rawBootBg && /^#[0-9a-fA-F]{3,8}$/.test(rawBootBg.trim())) {
      bgColor = rawBootBg.trim();
      if (fallbackBgCss) {
        bgImage = fallbackBgCss;
      }
    }

    root.style.backgroundColor = bgColor;
    root.style.setProperty('--bg-wallpaper-color', bgColor);

    var lowerBgImage = bgImage ? bgImage.toLowerCase() : '';
    var isSafeBgImage =
      bgImage &&
      bgImage.length > 0 &&
      bgImage.length < 16384 &&
      bgImage.indexOf('<') === -1 &&
      bgImage.indexOf('>') === -1 &&
      bgImage.indexOf('{') === -1 &&
      bgImage.indexOf('}') === -1 &&
      bgImage.indexOf(';') === -1 &&
      lowerBgImage.indexOf('javascript:') === -1 &&
      lowerBgImage.indexOf('expression(') === -1 &&
      lowerBgImage.indexOf('http://') === -1 &&
      lowerBgImage.indexOf('https://') === -1 &&
      lowerBgImage.indexOf('//') === -1;

    if (isSafeBgImage) {
      root.style.backgroundImage = bgImage;
      root.style.backgroundSize = 'cover';
      root.style.backgroundPosition = 'center';
      root.style.backgroundRepeat = 'no-repeat';
      root.style.backgroundAttachment = 'fixed';
      root.style.setProperty('--bg-wallpaper-image', bgImage);
      root.style.setProperty(
        '--bg-wallpaper',
        bgImage === 'none' ? bgColor : bgImage
      );
    } else {
      root.style.setProperty('--bg-wallpaper', bgColor);
    }

    if (contrast === 'light') {
      root.classList.remove('dark');
      root.dataset.contrast = 'light';
    } else if (contrast === 'dark') {
      root.classList.add('dark');
      root.dataset.contrast = 'dark';
    }
  } catch (e) {
    // Ignore storage access errors in restricted contexts
  }
})();
