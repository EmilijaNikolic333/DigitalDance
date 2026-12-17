// Learn more https://docs.expo.dev/guides/customizing-metro
const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Web only: these packages are native-only or do nothing in the browser, so on web their imports
// are pointed at stand-ins in lib/web-shims (a Leaflet map, browser date/time inputs, canvas
// video frames, OpenStreetMap address search). iOS/Android resolve the real packages exactly
// as before.
const WEB_SHIMS = {
  'react-native-maps': path.resolve(__dirname, 'lib/web-shims/react-native-maps.tsx'),
  '@react-native-community/datetimepicker': path.resolve(__dirname, 'lib/web-shims/datetimepicker.tsx'),
  'expo-video-thumbnails': path.resolve(__dirname, 'lib/web-shims/expo-video-thumbnails.ts'),
  'expo-location': path.resolve(__dirname, 'lib/web-shims/expo-location.ts'),
};

const defaultResolveRequest = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  const shim = WEB_SHIMS[moduleName];
  // A shim may import the real package it wraps (expo-location does), so it isn't redirected.
  if (platform === 'web' && shim && context.originModulePath !== shim) {
    return { type: 'sourceFile', filePath: WEB_SHIMS[moduleName] };
  }
  return defaultResolveRequest
    ? defaultResolveRequest(context, moduleName, platform)
    : context.resolveRequest(context, moduleName, platform);
};

module.exports = config;
