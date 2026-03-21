// src/components/CourseScreen/PlatformDatePicker.tsx
import { MaterialCommunityIcons } from "@expo/vector-icons";
import DateTimePicker from "@react-native-community/datetimepicker";
import React, { useState } from "react";
import {
    Platform,
    TouchableOpacity,
    View,
    // @ts-ignore
    createElement,
} from "react-native";
import { Text, TextInput, useTheme } from "react-native-paper";

type Props = {
  label: string;
  value: Date;
  mode?: "date" | "time";
  onChange: (date: Date) => void;
};

export default function PlatformDatePicker({
  label,
  value,
  mode = "date",
  onChange,
}: Props) {
  const [showNativePicker, setShowNativePicker] = useState(false);
  const theme = useTheme();

  if (Platform.OS === "web") {
    const dateStr =
      mode === "date"
        ? value.toISOString().split("T")[0]
        : value.toTimeString().substring(0, 5);

    // --- FIX: CALCULATE MINIMUM DATE ---
    // This ensures the browser calendar blocks past dates
    const today = new Date();
    const minDateStr = today.toISOString().split("T")[0];

    return (
      <View style={{ width: "100%", marginTop: 8, marginBottom: 8 }}>
        <View
          style={{
            borderWidth: 1,
            borderColor: theme.colors.outline,
            borderRadius: 4,
            backgroundColor: theme.colors.surface,
            height: 50,
            position: "relative",
            display: "flex",
            flexDirection: "row",
            alignItems: "center",
          }}
        >
          {/* Floating Label */}
          <Text
            style={{
              position: "absolute",
              top: -10,
              left: 10,
              backgroundColor: theme.colors.surface,
              paddingHorizontal: 4,
              fontSize: 12,
              color: theme.colors.primary,
              zIndex: 10,
            }}
          >
            {label}
          </Text>

          {/* HTML Input with CSS to hide native icon */}
          {createElement("input", {
            type: mode,
            value: dateStr,
            // --- ADDED MIN ATTRIBUTE HERE ---
            min: mode === "date" ? minDateStr : undefined,
            style: {
              border: "none",
              outline: "none",
              background: "transparent",
              width: "100%",
              height: "100%",
              paddingLeft: 14,
              paddingRight: 40,
              fontSize: 16,
              fontFamily: "System",
              cursor: "pointer",
              color: theme.colors.onSurface,
              appearance: "none",
              WebkitAppearance: "none",
            },
            onClick: (e: any) => {
              try {
                if (e.target.showPicker) e.target.showPicker();
              } catch (err) {}
            },
            onChange: (e: any) => {
              const newVal = e.target.value;
              if (!newVal) return;

              const newDate = new Date(value);
              if (mode === "date") {
                const [y, m, d] = newVal.split("-").map(Number);
                newDate.setFullYear(y, m - 1, d);
              } else {
                const [h, min] = newVal.split(":").map(Number);
                newDate.setHours(h, min);
              }

              // --- FINAL VALIDATION CHECK ---
              // In case the browser doesn't support 'min' or the user types it
              const now = new Date();
              // Reset time to start of day for date comparison
              const todayStart = new Date(
                now.getFullYear(),
                now.getMonth(),
                now.getDate(),
              );
              const selectedDateStart = new Date(
                newDate.getFullYear(),
                newDate.getMonth(),
                newDate.getDate(),
              );

              if (mode === "date" && selectedDateStart < todayStart) {
                // Reset to today if they tried to pick the past
                onChange(new Date());
              } else {
                onChange(newDate);
              }
            },
          })}

          {/* Custom Icon */}
          <View
            style={{
              position: "absolute",
              right: 12,
              height: "100%",
              justifyContent: "center",
              pointerEvents: "none",
            }}
          >
            <MaterialCommunityIcons
              name={mode === "date" ? "calendar" : "clock-outline"}
              size={22}
              color={theme.colors.primary}
            />
          </View>
        </View>

        {/* CSS Hack for Web */}
        <style
          dangerouslySetInnerHTML={{
            __html: `
          input::-webkit-calendar-picker-indicator {
            background: transparent;
            bottom: 0;
            color: transparent;
            cursor: pointer;
            height: auto;
            left: 0;
            position: absolute;
            right: 0;
            top: 0;
            width: auto;
            opacity: 0;
          }
        `,
          }}
        />
      </View>
    );
  }
  // --- MOBILE RENDERING ---
  return (
    <View style={{ width: "100%", marginTop: 8, marginBottom: 8 }}>
      <TouchableOpacity
        onPress={() => setShowNativePicker(true)}
        activeOpacity={0.7}
      >
        <TextInput
          mode="outlined"
          label={label}
          value={
            mode === "date"
              ? value.toLocaleDateString()
              : value.toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                })
          }
          editable={false}
          right={
            <TextInput.Icon
              icon={mode === "date" ? "calendar" : "clock-outline"}
              onPress={() => setShowNativePicker(true)}
            />
          }
          style={{ backgroundColor: "white" }}
          pointerEvents="none"
        />
      </TouchableOpacity>

      {showNativePicker && (
        <DateTimePicker
          value={value}
          mode={mode}
          display="default"
          minimumDate={new Date()}
          onChange={(event, selectedDate) => {
            setShowNativePicker(false);
            if (selectedDate) onChange(selectedDate);
          }}
        />
      )}
    </View>
  );
}
