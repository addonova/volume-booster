import { defineConfig } from 'addonova';

const EXT_ID_PLACEHOLDER = '__EXT_ID__';

export default defineConfig({
  browsers: {
    chrome: {
      define: {
        __REVIEW_LINK__: JSON.stringify(`https://chromewebstore.google.com/detail/${EXT_ID_PLACEHOLDER}/reviews`),
      },
    },
    edge: {
      define: {
        __REVIEW_LINK__: JSON.stringify(`https://microsoftedge.microsoft.com/addons/detail/${EXT_ID_PLACEHOLDER}`),
      },

    },
    opera: {
      define: {
        __REVIEW_LINK__: JSON.stringify('https://addons.opera.com/en/extensions/details/volume-booster-increase-sound/'),
      },
      locales: ['en', 'es', 'fa', 'fi', 'fr', 'it', 'ja', 'ko', 'ru', 'sv', 'sw', 'zh-CN', 'zh-TW'],
    },
    naver: {
      define: {
        __REVIEW_LINK__: JSON.stringify(`https://store.whale.naver.com/detail/${EXT_ID_PLACEHOLDER}`),
      },
      locales: ['ko', 'en']
    },
  },
  browserApi: 'bundle',
  audit: {
    extends: 'recommended',
    failOn: 'error',
    ignorePatterns: ['example/**'],
    rules: {
      'no-insecure-http': 'off',
      'no-empty-catch': 'off',
      'no-missing-listener-cleanup': 'off',
      'no-missing-timer-cleanup': 'off',
      'no-unsafe-innerhtml': 'off',
    },
  },
  manifest: {
    name: '__MSG_app_name__',
    version: '1.3.0',
    description: '__MSG_app_description__',
    default_locale: 'en',
    short_name: 'volume',
    homepage_url: 'https://www.codehemu.in/2026/02/volume-booster-project.html',
    permissions: ['tabs', 'tabCapture', 'activeTab', 'storage', 'offscreen'],
    action: {
      default_title: '__MSG_app_name__',
      default_icon: {
        32: 'icons/icon-32.png',
        48: 'icons/icon-48.png',
        64: 'icons/icon-64.png',
      },
    },
    commands: {
      _execute_action: {
        suggested_key: {
          default: 'Ctrl+Shift+6',
        },
      },
    },
  },
});
