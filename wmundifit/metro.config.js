const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');
const config = getDefaultConfig(__dirname);
const prev = config.resolver.resolveRequest;
// Só na prévia web: troca módulos nativos por substitutos simples.
const stubs = {
  'react-native-vision-camera': 'empty.js', 'vision-camera-resize-plugin': 'empty.js', 'react-native-worklets-core': 'empty.js',
  'react-native-ble-plx': 'empty.js', 'react-native-health': 'empty.js', 'react-native-health-connect': 'empty.js',
  'expo-notifications': 'notifications.js', 'expo-sqlite': 'sqlite.js',
};
config.resolver.resolveRequest = (ctx, name, platform) => {
  if (platform === 'web' && stubs[name]) return { type: 'sourceFile', filePath: path.join(__dirname, 'web-stubs', stubs[name]) };
  return (prev ?? ctx.resolveRequest)(ctx, name, platform);
};
module.exports = config;
