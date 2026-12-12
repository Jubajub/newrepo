// Expo détecte automatiquement les monorepos npm workspaces (packages/shared est résolu via node_modules).
const { getDefaultConfig } = require("expo/metro-config");

module.exports = getDefaultConfig(__dirname);
