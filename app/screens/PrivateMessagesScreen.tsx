import { useRouter } from "expo-router";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  StyleSheet,
  useWindowDimensions,
  View,
} from "react-native";
import {
  Appbar,
  Avatar,
  Badge,
  List,
  Searchbar,
  Surface,
  Text,
  useTheme,
} from "react-native-paper";

import { useSmartRouter } from "@/hooks/useSmartRouter";
import ChatScreenTemplate from "@/src/components/ChatScreenTemplate";
import SecureImage from "@/src/components/SecureImage";
import { useAuth } from "../../src/context/AuthContext";
import { db, supabase } from "../../src/data_base/supabaseClient";
import { useTranslation } from "../../src/hooks/useTranslation";

export default function PrivateMessagesScreen() {
  const { user } = useAuth();
  const { t } = useTranslation();
  const router = useRouter();
  const routerFallback = useSmartRouter();
  const theme = useTheme();

  const { width } = useWindowDimensions();
  const isLargeScreen = width >= 768;

  const [users, setUsers] = useState<any[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [selectedUser, setSelectedUser] = useState<any>(null);

  const [dmStatuses, setDmStatuses] = useState<
    Record<string, { unread: number; last_active: string }>
  >({});

  // --- THE FIX: Use a Ref to track the active user without triggering re-renders ---
  const activeUserRef = useRef<any>(null);

  useEffect(() => {
    activeUserRef.current = selectedUser;
  }, [selectedUser]);

  // Cleanup: Mark as read when leaving the screen entirely
  useEffect(() => {
    return () => {
      if (activeUserRef.current && user?.user_id) {
        db.markDomainAsRead(user.user_id, activeUserRef.current.domain).catch(
          () => {},
        );
      }
    };
  }, [user?.user_id]);

  const loadData = async () => {
    if (!user) return;
    try {
      const { data: summaries } = await supabase.rpc("get_dm_list_status", {
        p_user_id: user.user_id,
      });

      const statusMap: any = {};
      summaries?.forEach((s: any) => {
        statusMap[s.other_user_id] = {
          unread: s.unread_count,
          last_active: s.last_message_at,
        };
      });
      setDmStatuses(statusMap);

      const allUsers = await db.getAllAppUsers();
      setUsers(allUsers.filter((u: any) => u.user_id !== user.user_id));
    } catch (e) {
      //console.error("Error loading DM list:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();

    const channel = supabase
      .channel("dm_list_updates")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages" },
        (payload) => {
          const msg = payload.new;
          const currentActive = activeUserRef.current;

          // If the message is from the person we are CURRENTLY looking at...
          if (
            isLargeScreen &&
            currentActive &&
            msg.domain === currentActive.domain
          ) {
            // 1. Mark as read in the DB
            db.markDomainAsRead(user!.user_id, currentActive.domain).catch(
              () => {},
            );

            // 2. Force local state to 0 immediately so it never shows a badge
            setDmStatuses((prev) => ({
              ...prev,
              [currentActive.user_id]: {
                unread: 0,
                last_active: msg.created_at,
              },
            }));

            // WE DO NOT CALL loadData() HERE. This prevents fetching the outdated DB timestamp!
          } else if (msg.domain.startsWith("dm_")) {
            // Someone else sent a message, reload the list to show their badge and move them to the top
            loadData();
          }
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user?.user_id]); // NOTICE: selectedUser is removed from dependencies

  const filteredUsers = useMemo(() => {
    let list = [...users];

    list.sort((a, b) => {
      const statusA = dmStatuses[a.user_id];
      const statusB = dmStatuses[b.user_id];

      const unreadA = statusA?.unread || 0;
      const unreadB = statusB?.unread || 0;

      if (unreadB !== unreadA) return unreadB - unreadA;

      const dateA = new Date(statusA?.last_active || 0).getTime();
      const dateB = new Date(statusB?.last_active || 0).getTime();

      if (dateB !== dateA) return dateB - dateA;

      const nameA = a.full_name || a.username || "";
      const nameB = b.full_name || b.username || "";
      return nameA.localeCompare(nameB);
    });

    if (!searchQuery) return list;
    const lowerQ = searchQuery.toLowerCase();
    return list.filter(
      (u) =>
        u.username?.toLowerCase().includes(lowerQ) ||
        u.full_name?.toLowerCase().includes(lowerQ),
    );
  }, [users, searchQuery, dmStatuses]);

  const getDmDomain = (myId: string, otherId: string) => {
    const ids = [myId, otherId].sort();
    return `dm_${ids[0]}_${ids[1]}`;
  };

  const handleSelectUser = (targetUser: any) => {
    if (!user) return;
    const dmDomain = getDmDomain(user.user_id, targetUser.user_id);

    // --- THE FIX: Mark the PREVIOUS chat as read exactly as we leave it ---
    if (
      isLargeScreen &&
      activeUserRef.current &&
      activeUserRef.current.domain !== dmDomain
    ) {
      db.markDomainAsRead(user.user_id, activeUserRef.current.domain).catch(
        () => {},
      );
    }

    // Mark the NEW chat as read
    db.markDomainAsRead(user.user_id, dmDomain).catch(() => {});

    // Clear badge locally
    setDmStatuses((prev) => ({
      ...prev,
      [targetUser.user_id]: { ...prev[targetUser.user_id], unread: 0 },
    }));

    if (isLargeScreen) {
      setSelectedUser({ ...targetUser, domain: dmDomain });
    } else {
      router.push({
        pathname: "/screens/DynamicChat",
        params: {
          domain: dmDomain,
          title: targetUser.full_name || targetUser.username,
        },
      });
    }
  };

  const renderItem = ({ item }: { item: any }) => {
    const displayName = item.full_name || item.username || t("unknown_user");
    const status = dmStatuses[item.user_id];

    // UI Override: Always force 0 if this is the active PC chat
    const isCurrentlySelected =
      isLargeScreen && selectedUser?.user_id === item.user_id;
    const unreadCount = isCurrentlySelected ? 0 : status?.unread || 0;

    return (
      <List.Item
        title={displayName}
        description={item.username ? `@${item.username}` : ""}
        left={(props) => (
          <View style={{ width: 45, height: 45 }}>
            {item.avatar_url ? (
              <SecureImage
                path={item.avatar_url}
                style={{ width: 45, height: 45, borderRadius: 22.5 }}
              />
            ) : (
              <Avatar.Text
                size={45}
                label={displayName.substring(0, 2).toUpperCase()}
              />
            )}
            {unreadCount > 0 && (
              <Badge
                size={20}
                style={{
                  position: "absolute",
                  top: -4,
                  right: -4,
                  backgroundColor: theme.colors.error,
                }}
              >
                {unreadCount}
              </Badge>
            )}
          </View>
        )}
        onPress={() => handleSelectUser(item)}
        style={[
          styles.listItem,
          isCurrentlySelected && {
            backgroundColor: theme.colors.surfaceVariant,
          },
        ]}
      />
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <Appbar.Header style={{ backgroundColor: theme.colors.surface }} elevated>
        <Appbar.BackAction onPress={() => routerFallback.smartBack()} />
        <Appbar.Content title={t("private_messages") || "Messages privés"} />
      </Appbar.Header>

      <View style={styles.container}>
        <View
          style={[
            styles.listContainer,
            isLargeScreen && styles.listContainerLarge,
            {
              borderColor: theme.colors.outlineVariant,
              borderRightWidth: isLargeScreen ? 1 : 0,
            },
          ]}
        >
          <View style={styles.searchWrap}>
            <Searchbar
              placeholder={t("search_users") || "Search..."}
              onChangeText={setSearchQuery}
              value={searchQuery}
              elevation={0}
              style={{ backgroundColor: theme.colors.elevation.level2 }}
            />
          </View>

          {loading && users.length === 0 ? (
            <ActivityIndicator style={{ marginTop: 20 }} />
          ) : (
            <FlatList
              data={filteredUsers}
              keyExtractor={(item) => item.user_id}
              renderItem={renderItem}
              contentContainerStyle={{ paddingBottom: 20 }}
            />
          )}
        </View>

        {isLargeScreen && (
          <View style={styles.chatContainer}>
            {selectedUser ? (
              <ChatScreenTemplate
                key={selectedUser.domain}
                domain={selectedUser.domain}
                title={selectedUser.full_name || selectedUser.username}
              />
            ) : (
              <Surface style={styles.emptyState} elevation={0}>
                <Avatar.Icon
                  size={80}
                  icon="message-text-outline"
                  style={{ backgroundColor: "transparent" }}
                  color={theme.colors.onSurfaceVariant}
                />
                <Text
                  variant="titleMedium"
                  style={{
                    color: theme.colors.onSurfaceVariant,
                    marginTop: 16,
                  }}
                >
                  {t("select_user_to_chat") ||
                    "Select a user to start messaging"}
                </Text>
              </Surface>
            )}
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, flexDirection: "row" },
  listContainer: { flex: 1 },
  listContainerLarge: { flex: 0.35, maxWidth: 400 },
  chatContainer: { flex: 1 },
  searchWrap: { padding: 10, paddingBottom: 5 },
  listItem: {
    paddingHorizontal: 10,
    marginVertical: 2,
    borderRadius: 8,
    marginHorizontal: 5,
  },
  emptyState: { flex: 1, justifyContent: "center", alignItems: "center" },
});
