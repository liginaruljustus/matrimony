// The app uses the website's own option lists and form rules from ../lib, so a
// change there reaches both. Packages those files import (zod) come from here.
const path = require("path");
const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);
const shared = path.resolve(__dirname, "../lib");
config.watchFolders = [...config.watchFolders, shared];

config.resolver.resolveRequest = (context, name, platform) => {
  if (name.startsWith("@/lib/")) {
    return context.resolveRequest(context, path.join(shared, name.slice("@/lib/".length)), platform);
  }
  const fromShared = context.originModulePath.startsWith(shared + path.sep);
  if (fromShared && !name.startsWith(".") && !path.isAbsolute(name)) {
    return context.resolveRequest({ ...context, originModulePath: path.join(__dirname, "package.json") }, name, platform);
  }
  return context.resolveRequest(context, name, platform);
};

module.exports = config;
