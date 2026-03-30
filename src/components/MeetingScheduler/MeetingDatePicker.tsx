import DateTimePicker from "@react-native-community/datetimepicker";
import React, { createElement, useState } from "react";
import { Platform, TouchableOpacity, View } from "react-native";
import { Text, TextInput, useTheme } from "react-native-paper";

export const MeetingDatePicker = ({
  label,
  value,
  mode = "date",
  onChange,
}: any) => {
  const [showNativePicker, setShowNativePicker] = useState(false);
  const theme = useTheme();

  if (Platform.OS === "web") {
    const dateStr =
      mode === "date"
        ? value.toISOString().split("T")[0]
        : value.toTimeString().substring(0, 5);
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
            flexDirection: "row",
            alignItems: "center",
          }}
        >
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
          {createElement("input", {
            type: mode,
            value: dateStr,
            style: {
              border: "none",
              outline: "none",
              background: "transparent",
              width: "100%",
              height: "100%",
              paddingLeft: 14,
              fontSize: 16,
              color: theme.colors.onSurface,
            },
            onChange: (e: any) => {
              if (!e.target.value) return;
              const newDate = new Date(value);
              if (mode === "date") {
                const [y, m, d] = e.target.value.split("-").map(Number);
                newDate.setFullYear(y, m - 1, d);
              } else {
                const [h, min] = e.target.value.split(":").map(Number);
                newDate.setHours(h, min);
              }
              onChange(newDate);
            },
          })}
        </View>
      </View>
    );
  }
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
};
