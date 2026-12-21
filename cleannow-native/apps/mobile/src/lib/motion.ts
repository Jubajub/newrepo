import { Platform } from "react-native";

/** Animations confiées au moteur natif ; le web n'en dispose pas. */
export const NATIVE_DRIVER = Platform.OS !== "web";
