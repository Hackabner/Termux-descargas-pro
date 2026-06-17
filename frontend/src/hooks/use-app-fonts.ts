import { useFonts } from "expo-font";

export function useAppFonts() {
  return useFonts({
    "BarlowCondensed-Regular": require("../../assets/fonts/BarlowCondensed-Regular.ttf"),
    "BarlowCondensed-Medium": require("../../assets/fonts/BarlowCondensed-Medium.ttf"),
    "BarlowCondensed-SemiBold": require("../../assets/fonts/BarlowCondensed-SemiBold.ttf"),
    "BarlowCondensed-Bold": require("../../assets/fonts/BarlowCondensed-Bold.ttf"),
    "Barlow-Regular": require("../../assets/fonts/Barlow-Regular.ttf"),
    "Barlow-Medium": require("../../assets/fonts/Barlow-Medium.ttf"),
    "Barlow-SemiBold": require("../../assets/fonts/Barlow-SemiBold.ttf"),
  });
}
