// src/components/ui/CustomAlert.ts
import { AlertButton, AlertOptions } from "react-native";

export interface AlertState {
  visible: boolean;
  title: string;
  message?: string;
  buttons?: AlertButton[];
  options?: AlertOptions;
}

class CustomAlertManager {
  private listener: ((state: AlertState) => void) | null = null;

  // Allows the UI component to subscribe to alert calls
  setListener(listener: (state: AlertState) => void) {
    this.listener = listener;
  }

  // Matches the exact signature of React Native's Alert.alert
  alert(
    title: string,
    message?: string,
    buttons?: AlertButton[],
    options?: AlertOptions
  ) {
    if (this.listener) {
      this.listener({
        visible: true,
        title,
        message,
        // Default to an "OK" button if no buttons are provided
        buttons: buttons && buttons.length > 0 ? buttons : [{ text: "OK" }],
        options,
      });
    } else {
      //console.warn("CustomAlertComponent is not mounted yet.");
    }
  }

  close() {
    if (this.listener) {
      this.listener({ visible: false, title: "" });
    }
  }
}

// Export a single instance to be used everywhere
export const CustomAlert = new CustomAlertManager();