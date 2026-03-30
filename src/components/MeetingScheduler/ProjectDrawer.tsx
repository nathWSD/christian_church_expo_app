import React from "react";
import {
    Modal,
    ScrollView,
    TouchableWithoutFeedback,
    View,
} from "react-native";
import { Badge, List, Surface, Text, useTheme } from "react-native-paper";

export const ProjectDrawer = ({
  visible,
  onDismiss,
  projects,
  selectedDomain,
  onSelect,
  counts,
  t,
}: any) => {
  const theme = useTheme();
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onDismiss}
    >
      <TouchableWithoutFeedback onPress={onDismiss}>
        <View
          style={{
            flex: 1,
            backgroundColor: "rgba(0,0,0,0.5)",
            flexDirection: "row",
          }}
        >
          <TouchableWithoutFeedback>
            <Surface
              style={{
                width: "80%",
                maxWidth: 300,
                height: "100%",
                backgroundColor: "white",
              }}
            >
              <View
                style={{ padding: 20, backgroundColor: theme.colors.primary }}
              >
                <Text variant="titleLarge" style={{ color: "white" }}>
                  {t("select_project")}
                </Text>
              </View>
              <ScrollView>
                {projects.map((p: any) => (
                  <List.Item
                    key={p.id}
                    title={p.title}
                    right={() =>
                      counts[p.domain_slug] ? (
                        <Badge
                          size={22}
                          style={{
                            alignSelf: "center",
                            backgroundColor:
                              selectedDomain === p.domain_slug
                                ? theme.colors.primary
                                : "#ccc",
                          }}
                        >
                          {counts[p.domain_slug]}
                        </Badge>
                      ) : null
                    }
                    onPress={() => onSelect(p.domain_slug)}
                    left={(props) => (
                      <List.Icon
                        {...props}
                        icon={
                          selectedDomain === p.domain_slug
                            ? "check"
                            : "folder-outline"
                        }
                      />
                    )}
                  />
                ))}
              </ScrollView>
            </Surface>
          </TouchableWithoutFeedback>
        </View>
      </TouchableWithoutFeedback>
    </Modal>
  );
};
