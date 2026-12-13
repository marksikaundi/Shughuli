const { withAndroidStyles, AndroidConfig } = require('expo/config-plugins');

// Play flags these theme attributes as deprecated edge-to-edge parameters.
// On Android 15+ they have no effect. React Native still paints transparent
// system bars at runtime, and screens already inset their content.
const DEPRECATED_THEME_ITEMS = [
  'android:statusBarColor',
  'android:navigationBarColor',
  'android:navigationBarDividerColor',
  'android:windowLayoutInDisplayCutoutMode',
];

function withEdgeToEdgeCleanup(config) {
  return withAndroidStyles(config, (config) => {
    const parent = AndroidConfig.Styles.getAppThemeGroup();
    for (const name of DEPRECATED_THEME_ITEMS) {
      config.modResults = AndroidConfig.Styles.assignStylesValue(config.modResults, {
        add: false,
        name,
        parent,
        value: '',
      });
    }
    return config;
  });
}

module.exports = withEdgeToEdgeCleanup;
