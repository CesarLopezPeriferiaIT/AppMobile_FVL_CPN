/**
 * Metro bundler configuration ensuring OpenPGP resolves its browser-compatible
 * bundle instead of the Node.js entrypoint on Android and iOS.
 *
 * @author Arquitectura Software FVL
 * @version 1.0.0
 */

const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (moduleName === 'openpgp') {
    return {
      filePath: path.resolve(__dirname, 'node_modules/openpgp/dist/openpgp.min.mjs'),
      type: 'sourceFile',
    };
  }
  return context.resolveRequest(context, moduleName, platform);
};

module.exports = config;
