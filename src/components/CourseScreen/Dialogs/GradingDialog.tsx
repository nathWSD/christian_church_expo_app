import React from "react";
import { Button, Dialog, Portal, TextInput } from "react-native-paper";

export default function GradingDialog(props: any) {
  const {
    gradingDialog,
    setGradingDialog,
    activeExercise,
    grade,
    setGrade,
    feedback,
    setFeedback,
    handleSaveGrade,
    t,
    dialogStyle,
  } = props;

  return (
    <Portal>
      <Dialog
        visible={gradingDialog}
        onDismiss={() => setGradingDialog(false)}
        style={dialogStyle}
      >
        <Dialog.Title>{t("grade_submission")}</Dialog.Title>
        <Dialog.Content>
          <TextInput
            label={`${t("grade")} (Max: ${activeExercise?.max_score || 10})`}
            value={grade.toString()}
            onChangeText={(text) => setGrade(parseInt(text) || 0)}
            mode="outlined"
            placeholder="e.g. 8"
          />
          <TextInput
            label={t("feedback")}
            value={feedback}
            onChangeText={setFeedback}
            mode="outlined"
            multiline
            style={{ marginTop: 10 }}
          />
        </Dialog.Content>
        <Dialog.Actions>
          <Button onPress={() => setGradingDialog(false)}>{t("cancel")}</Button>
          <Button onPress={handleSaveGrade}>{t("save")}</Button>
        </Dialog.Actions>
      </Dialog>
    </Portal>
  );
}
