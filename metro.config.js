// Learn more https://docs.expo.dev/guides/customizing-metro
const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Web only: react-native-maps is native-only and breaks the web bundle as soon as any screen
// imports it. On web those screens already show a "map unavailable" fallback, so the import is
// pointed at a small stand-in. iOS/Android resolve the real package exactly as before.
const WEB_SHIMS = {
  'react-native-maps': path.resolve(__dirname, 'lib/web-shims/react-native-maps.tsx'),
};

const defaultResolveRequest = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (platform === 'web' && WEB_SHIMS[moduleName]) {
    return { type: 'sourceFile', filePath: WEB_SHIMS[moduleName] };
  }
  return defaultResolveRequest
    ? defaultResolveRequest(context, moduleName, platform)
    : context.resolveRequest(context, moduleName, platform);
};

module.exports = config;
