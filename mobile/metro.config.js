const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

config.resolver = config.resolver || {};
const prevResolveRequest = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  try {
    if (prevResolveRequest) {
      return prevResolveRequest(context, moduleName, platform);
    }
    return context.resolveRequest(context, moduleName, platform);
  } catch (err) {
    if (moduleName === 'memoize-one') {
      return {
        filePath: path.resolve(__dirname, 'node_modules/memoize-one/dist/memoize-one.cjs.js'),
        type: 'sourceFile'
      };
    }
    throw err;
  }
};

module.exports = config;

