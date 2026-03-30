import React from "react";
import { ScrollView } from "react-native";
import { Badge, List, Surface, Text, useTheme } from "react-native-paper";

export const ProjectSidebar = ({
  projects,
  selectedDomain,
  onSelect,
  counts,
  t,
}: any) => {
  const theme = useTheme();
  return (
    <Surface
      style={{
        width: 280,
        borderRightWidth: 1,
        borderColor: "#e0e0e0",
        height: "100%",
      }}
    >
      <ScrollView contentContainerStyle={{ padding: 10 }}>
        <Text
          variant="titleMedium"
          style={{ fontWeight: "bold", marginBottom: 10, marginLeft: 8 }}
        >
          {t("projects")}
        </Text>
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
            style={{
              borderRadius: 8,
              backgroundColor:
                selectedDomain === p.domain_slug
                  ? theme.colors.primaryContainer
                  : "transparent",
              marginBottom: 5,
            }}
            titleStyle={{
              color:
                selectedDomain === p.domain_slug
                  ? theme.colors.primary
                  : "#333",
              fontWeight: selectedDomain === p.domain_slug ? "bold" : "normal",
            }}
          />
        ))}
      </ScrollView>
    </Surface>
  );
};
