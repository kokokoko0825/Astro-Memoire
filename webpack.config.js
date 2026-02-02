const path = require("path");
const webpack = require("webpack");
const createExpoWebpackConfigAsync = require("@expo/webpack-config");

module.exports = async function (env, argv) {
  const appRoot = path.resolve(__dirname, "app");
  process.env.EXPO_ROUTER_APP_ROOT = appRoot;
  process.env.EXPO_ROUTER_IMPORT_MODE = "lazy";

  const config = await createExpoWebpackConfigAsync(env, argv);

  config.resolve = config.resolve || {};
  config.resolve.alias = {
    ...(config.resolve.alias || {}),
    "expo-router/_ctx.web": path.resolve(
      __dirname,
      "expo-router-ctx.web.js"
    ),
    "expo-router/_ctx.web.js": path.resolve(
      __dirname,
      "expo-router-ctx.web.js"
    ),
  };
  config.resolve.symlinks = false;

  config.plugins = config.plugins || [];
  config.plugins.push(
    new webpack.DefinePlugin({
      __EXPO_ROUTER_APP_ROOT__: JSON.stringify(appRoot),
      __EXPO_ROUTER_IMPORT_MODE__: JSON.stringify(
        process.env.EXPO_ROUTER_IMPORT_MODE
      ),
      "process.env.EXPO_ROUTER_APP_ROOT": JSON.stringify(appRoot),
      "process.env.EXPO_ROUTER_IMPORT_MODE": JSON.stringify(
        process.env.EXPO_ROUTER_IMPORT_MODE
      ),
    })
  );

  return config;
};
