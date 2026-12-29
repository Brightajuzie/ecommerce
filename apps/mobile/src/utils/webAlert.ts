import { Alert, Platform } from "react-native";

// react-native-web ships Alert.alert as an empty function, so on the website
// every "Delete?" confirmation and error message silently did nothing. Map it
// to the browser's own dialogs. Imported once, from index.ts.
if (Platform.OS === "web") {
  Alert.alert = (title, message, buttons) => {
    const text = [title, message].filter(Boolean).join("\n\n");
    const cancel = buttons?.find((b) => b.style === "cancel");
    const action = buttons?.find((b) => b.style !== "cancel");
    if (cancel && action) {
      if (window.confirm(text)) action.onPress?.();
      else cancel.onPress?.();
      return;
    }
    window.alert(text);
    (action ?? cancel)?.onPress?.();
  };
}
