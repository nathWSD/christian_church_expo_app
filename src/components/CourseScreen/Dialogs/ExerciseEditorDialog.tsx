import React from "react";
import { TextInput as NativeTextInput, ScrollView, View } from "react-native";
import { Button, Dialog, Portal, Text, TextInput } from "react-native-paper";
import PlatformDatePicker from "../PlatformDatePicker";

export default function ExerciseEditorDialog(props: any) {
  const {
    exerciseDialogVisible,
    setExerciseDialogVisible,
    dialogStyle,
    editingExerciseId,
    exTitle,
    setExTitle,
    exDesc,
    setExDesc,
    exMaxScore,
    setExMaxScore,
    exDate,
    setExDate,
    handleSaveExercise,
    t,
  } = props;

  return (
    <Portal>
      <Dialog
        visible={exerciseDialogVisible}
        onDismiss={() => setExerciseDialogVisible(false)}
        style={dialogStyle}
      >
        <Dialog.Title>
          {editingExerciseId ? t("edit_exercise") : t("new_exercise")}
        </Dialog.Title>

        {/* ScrollArea keeps the content bounded inside the white box */}
        <Dialog.ScrollArea style={{ paddingHorizontal: 0, maxHeight: 500 }}>
          <ScrollView
            contentContainerStyle={{
              paddingHorizontal: 24,
              paddingVertical: 10,
            }}
          >
            <TextInput
              label={t("title")}
              value={exTitle}
              onChangeText={setExTitle}
              mode="outlined"
              style={{ marginBottom: 15 }}
            />

            <TextInput
              label={t("instructions")}
              value={exDesc}
              onChangeText={setExDesc}
              mode="outlined"
              multiline
              numberOfLines={6}
              style={{ marginTop: 10, maxHeight: 150 }}
              render={(props) => (
                <NativeTextInput
                  {...props}
                  style={[
                    props.style,
                    {
                      paddingTop: 10,
                      paddingBottom: 10,
                      textAlignVertical: "top",
                    },
                  ]}
                />
              )}
            />

            <TextInput
              label={t("max_score") || "Max Score"}
              value={exMaxScore}
              onChangeText={(text) =>
                setExMaxScore(text.replace(/[^0-9]/g, ""))
              }
              mode="outlined"
              keyboardType="numeric"
              style={{ marginTop: 10 }}
            />

            <View style={{ width: "100%", marginTop: 20, gap: 10 }}>
              <Text variant="titleSmall" style={{ fontWeight: "bold" }}>
                {t("deadline")}
              </Text>
              <PlatformDatePicker
                label={t("due_date")}
                value={exDate}
                mode="date"
                onChange={setExDate}
              />
              <PlatformDatePicker
                label={t("due_time")}
                value={exDate}
                mode="time"
                onChange={setExDate}
              />
            </View>
          </ScrollView>
        </Dialog.ScrollArea>

        <Dialog.Actions>
          <Button onPress={() => setExerciseDialogVisible(false)}>
            {t("cancel")}
          </Button>
          <Button onPress={handleSaveExercise}>
            {editingExerciseId ? t("update") : t("create")}
          </Button>
        </Dialog.Actions>
      </Dialog>
    </Portal>
  );
}
