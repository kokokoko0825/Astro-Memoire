export const ctx = require.context(
  __EXPO_ROUTER_APP_ROOT__,
  true,
  /^(?:\.\/)(?!(?:(?:(?:.*\+api)|(?:\+middleware)|(?:\+(html|native-intent))))\.[tj]sx?$).*(?:\.android|\.ios|\.native)?\.[tj]sx?$/,
  __EXPO_ROUTER_IMPORT_MODE__,
);
