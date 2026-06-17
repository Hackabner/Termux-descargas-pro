import { Redirect } from "expo-router";

export default function Index() {
  // Auth gate in _layout will redirect appropriately.
  return <Redirect href="/(tabs)" />;
}
