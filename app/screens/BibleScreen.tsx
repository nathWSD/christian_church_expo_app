import React, { useEffect, useState } from "react";
import {
  Dimensions,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";
import {
  ActivityIndicator,
  Appbar,
  Button,
  Dialog,
  Divider,
  IconButton,
  List,
  Portal,
  Searchbar,
  Surface,
  Text,
  TextInput,
  Tooltip,
  useTheme,
} from "react-native-paper";

import { useSmartRouter } from "@/hooks/useSmartRouter";
import { Platform } from "react-native";
import { useAuth } from "../../src/context/AuthContext";
import { db } from "../../src/data_base/supabaseClient";
import { useTranslation } from "../../src/hooks/useTranslation";

const { width: windowWidth } = Dimensions.get("window");
const isDesktop = windowWidth > 800;

export default function BibleScreen() {
  const router = useSmartRouter();
  const theme = useTheme();
  const { user } = useAuth();
  const { t } = useTranslation();

  // DATA STATE
  const [bibles, setBibles] = useState<any[]>([]);
  const [selectedBible, setSelectedBible] = useState<any>(null);
  const [currentBook, setCurrentBook] = useState<any>(null);
  const [currentChapter, setCurrentChapter] = useState<any>(null);

  // UI STATE
  const [sidebarState, setSidebarState] = useState<
    "list" | "books" | "chapters" | "search"
  >("list");
  const [isDrawerOpen, setDrawerOpen] = useState(true);
  const [loading, setLoading] = useState(false);
  const [otExpanded, setOtExpanded] = useState(true);
  const [ntExpanded, setNtExpanded] = useState(false);

  // SEARCH STATE
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [isSearching, setIsSearching] = useState(false);

  // ADMIN STATE
  const [isDialogVisible, setDialogVisible] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [editingBibleId, setEditingBibleId] = useState<string | null>(null);
  const [bibleName, setBibleName] = useState("");

  useEffect(() => {
    fetchBibles();
  }, []);

  const fetchBibles = async () => {
    setLoading(true);
    const list = await db.getBibles();
    setBibles(list);
    setLoading(false);
  };

  const selectBible = async (bible: any) => {
    setLoading(true);
    const raw = await db.getBibleContent(bible.bible_id);

    if (raw) {
      let books: any[] = [];

      // HELPER: Normalize a single book object
      const normalizeBook = (b: any) => {
        return {
          // Check 'name', 'Text', 'n', 'title'
          name: b.name || b.Text || b.n || b.title || "Unknown Book",
          // Check 'chapters', 'Chapters'
          chapters: b.chapters || b.Chapters || [],
        };
      };

      // SCENARIO 1: Structure like KJV (root .books)
      if (raw.books && Array.isArray(raw.books)) {
        books = raw.books.map(normalizeBook);
      }
      // SCENARIO 2: Structure like KJV (root .Books capital)
      else if (raw.Books && Array.isArray(raw.Books)) {
        books = raw.Books.map(normalizeBook);
      }
      // SCENARIO 3: Structure like LSG (Testaments -> Books)
      else if (raw.Testaments && Array.isArray(raw.Testaments)) {
        raw.Testaments.forEach((t: any) => {
          const tBooks = t.Books || t.books || [];
          tBooks.forEach((b: any) => {
            books.push(normalizeBook(b));
          });
        });
      }

      // Final sanity check to ensure we have an array
      if (!books) books = [];

      // Calculate OT/NT split (Standard 66 books: 39 OT, 27 NT)
      // Note: If you have Apocrypha, this logic might need adjusting,
      // but for standard bibles this works.
      const ot = books.length >= 39 ? books.slice(0, 39) : books;
      const nt = books.length > 39 ? books.slice(39) : [];

      setSelectedBible({
        ...bible,
        books,
        ot,
        nt,
      });
      setSidebarState("books");
    }
    setLoading(false);
  };

  // --- SEARCH LOGIC (Optimized for no freezing) ---
  const handleSearch = () => {
    if (!searchQuery.trim() || !selectedBible) return;

    setIsSearching(true);
    setSidebarState("search");

    setTimeout(() => {
      const results: any[] = [];
      const query = searchQuery.toLowerCase();

      selectedBible.books.forEach((book: any) => {
        // We already normalized 'name' in selectBible, but keep fallback just in case
        const bookName = book.name || book.Text || "Book";

        // Loop Chapters
        const chapters = book.chapters || book.Chapters || [];
        chapters.forEach((chap: any, cIndex: number) => {
          const chapNum = chap.chapter || chap.ID || chap.number || cIndex + 1;

          // Loop Verses
          const verses = chap.verses || chap.Verses || [];
          verses.forEach((v: any, vIndex: number) => {
            const text = v.text || v.Text || "";

            const verseNum = v.verse || v.ID || v.number || vIndex + 1;

            if (text && text.toLowerCase().includes(query)) {
              results.push({
                // Create the display string NOW so the UI doesn't have to guess
                displayTitle: `${bookName} ${chapNum}:${verseNum}`,
                text: text,
                // Keep references for clicking
                book: book,
                chapter: chap,
                verseNum: verseNum,
                // Add explicit chapter number for jumping
                chapterNum: chapNum,
              });
            }
          });
        });
      });

      setSearchResults(results);
      setIsSearching(false);
    }, 100);
  };

  const jumpToVerse = (result: any) => {
    setCurrentBook(result.book);

    const chapterToSet = {
      ...result.chapter,
      // Ensure 'chapter' or 'ID' property exists for the header title
      chapter: result.chapterNum || result.chapter.chapter || result.chapter.ID,
    };

    setCurrentChapter(chapterToSet);
    if (!isDesktop) setDrawerOpen(false);
  };

  // --- RENDER SIDEBAR ---
  const renderSidebar = () => {
    if (loading)
      return (
        <ActivityIndicator
          style={{ marginTop: 30 }}
          color={theme.colors.primary}
        />
      );

    // 1. TRANSLATION LIST
    if (sidebarState === "list") {
      return (
        <View>
          {user?.role === "admin" && (
            <List.Item
              title={t("upload_bible")}
              left={(p) => (
                <List.Icon {...p} icon="plus-circle" color="green" />
              )}
              onPress={() => {
                setEditingBibleId(null);
                setDialogVisible(true);
              }}
            />
          )}
          {bibles.map((b) => (
            <List.Item
              key={b.bible_id}
              title={b.bible_name}
              onPress={() => selectBible(b)}
              right={(p) => <List.Icon {...p} icon="chevron-right" />}
            />
          ))}
        </View>
      );
    }

    // 2. SEARCH RESULTS
    if (sidebarState === "search") {
      return (
        <View>
          {isSearching ? (
            <View style={{ padding: 40 }}>
              <ActivityIndicator size="large" />
              <Text style={{ textAlign: "center", marginTop: 10 }}>
                {t("bible_search_whole")}
              </Text>
            </View>
          ) : (
            searchResults.map((r, i) => (
              <List.Item
                key={i}
                // USE THE SAFE STRING
                title={r.displayTitle}
                description={r.text}
                descriptionNumberOfLines={3}
                onPress={() => jumpToVerse(r)}
                style={styles.searchItem}
              />
            ))
          )}
        </View>
      );
    }

    // 3. BOOKS (Collapsible Folder Structure)
    if (sidebarState === "books") {
      return (
        <View>
          <List.Item
            title={t("translation_switch")}
            left={(p) => <List.Icon {...p} icon="swap-horizontal" />}
            onPress={() => setSidebarState("list")}
          />
          <Divider />

          <List.Accordion
            title={t("old_testament")}
            expanded={otExpanded}
            onPress={() => setOtExpanded(!otExpanded)}
            titleStyle={styles.testamentHeader}
            left={(p) => <List.Icon {...p} icon="book-alphabet" />}
          >
            {selectedBible.ot.map((b: any, i: number) => (
              <List.Item
                key={i}
                title={b.name}
                style={[
                  styles.bookItem,
                  currentBook?.name === b.name && {
                    backgroundColor: theme.colors.primaryContainer,
                  },
                ]}
                onPress={() => {
                  setCurrentBook(b);
                  setSidebarState("chapters");
                }}
              />
            ))}
          </List.Accordion>

          <List.Accordion
            title={t("new_testament")}
            expanded={ntExpanded}
            onPress={() => setNtExpanded(!ntExpanded)}
            titleStyle={styles.testamentHeader}
            left={(p) => <List.Icon {...p} icon="book-cross" />}
          >
            {selectedBible.nt.map((b: any, i: number) => (
              <List.Item
                key={i}
                title={b.name}
                style={[
                  styles.bookItem,
                  currentBook?.name === b.name && {
                    backgroundColor: theme.colors.primaryContainer,
                  },
                ]}
                onPress={() => {
                  setCurrentBook(b);
                  setSidebarState("chapters");
                }}
              />
            ))}
          </List.Accordion>
        </View>
      );
    }

    // 4. CHAPTERS
    if (sidebarState === "chapters") {
      return (
        <View>
          <List.Item
            title={t("back_to_library")}
            left={(p) => <List.Icon {...p} icon="arrow-left" />}
            onPress={() => setSidebarState("books")}
          />
          <List.Subheader style={{ fontWeight: "bold" }}>
            {currentBook?.name} - {t("select_chapter")}
          </List.Subheader>
          <View style={styles.chapterGrid}>
            {currentBook.chapters.map((c: any, i: number) => {
              const chapNum = c.chapter || c.ID || i + 1;
              const isSelected =
                (currentChapter?.chapter || currentChapter?.ID) === chapNum;
              return (
                <TouchableOpacity
                  key={i}
                  style={[
                    styles.chapBtn,
                    {
                      backgroundColor: isSelected
                        ? theme.colors.primary
                        : "#eee",
                    },
                  ]}
                  onPress={() => {
                    setCurrentChapter(c);
                    if (!isDesktop) setDrawerOpen(false);
                  }}
                >
                  <Text
                    style={{
                      color: isSelected ? "white" : "black",
                      fontWeight: "bold",
                    }}
                  >
                    {chapNum}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      );
    }
  };

  return (
    <View style={{ flex: 1, flexDirection: "row", backgroundColor: "#fff" }}>
      {/* SIDEBAR NAVIGATION */}
      {isDrawerOpen && (
        <Surface
          style={[styles.drawer, { width: isDesktop ? 350 : "100%" }]}
          elevation={1}
        >
          <Appbar.Header style={styles.drawerHeader}>
            {!isDesktop && (
              <Appbar.BackAction onPress={() => setDrawerOpen(false)} />
            )}
            <Appbar.Content
              title={t("bible_explorer")}
              titleStyle={{ fontWeight: "900" }}
            />
            <Tooltip title={t("go_home")}>
              <Appbar.Action
                icon="home"
                onPress={() => router.smartBack("/")}
              />
            </Tooltip>
          </Appbar.Header>

          {selectedBible && (
            <Searchbar
              placeholder={t("search_verse")}
              onChangeText={setSearchQuery}
              value={searchQuery}
              onSubmitEditing={handleSearch}
              onClearIconPress={() => setSidebarState("books")}
              style={styles.searchBar}
            />
          )}
          {sidebarState === "search" && (
            <View style={styles.fixedSearchHeader}>
              <Button
                icon="close-circle"
                mode="contained-tonal"
                onPress={() => setSidebarState("books")}
                style={styles.exitSearchBtn}
              >
                {t("bible_search_result_exit")}
              </Button>
              <Divider />
            </View>
          )}
          <ScrollView
            style={{ flex: 1 }} // Ensures it takes up remaining vertical space
            contentContainerStyle={{ flexGrow: 1, paddingBottom: 20 }}
            showsVerticalScrollIndicator={true} // Changed from false to true
            persistentScrollbar={true} // Keeps the scrollbar visible on PC/Android
            indicatorStyle="black" // Ensures high contrast for the bar
            scrollEventThrottle={16}
          >
            {renderSidebar()}
          </ScrollView>
        </Surface>
      )}

      {/* READER VIEW */}
      {(isDesktop || !isDrawerOpen) && (
        <View style={{ flex: 1 }}>
          <Appbar.Header elevated>
            {!isDrawerOpen && (
              <Appbar.Action icon="menu" onPress={() => setDrawerOpen(true)} />
            )}
            <Appbar.Content
              title={
                currentBook
                  ? `${currentBook.name} ${currentChapter?.chapter || currentChapter?.ID || ""}`
                  : "Select Scripture"
              }
              titleStyle={{ fontWeight: "bold" }}
              subtitle={selectedBible?.bible_name}
            />
          </Appbar.Header>

          <ScrollView contentContainerStyle={styles.readerScroll}>
            {currentChapter ? (
              (currentChapter.verses || currentChapter.Verses || []).map(
                (v: any, i: number) => (
                  <Text key={i} style={styles.verseRow}>
                    <Text
                      style={[
                        styles.verseNumber,
                        { color: theme.colors.primary },
                      ]}
                    >
                      {v.verse || v.ID}{" "}
                    </Text>
                    {v.text || v.Text}
                  </Text>
                ),
              )
            ) : (
              <View style={styles.emptyState}>
                <IconButton
                  icon="book-open-page-variant-outline"
                  size={100}
                  iconColor="#eee"
                />
                <Text variant="headlineSmall" style={{ color: "#ccc" }}>
                  {t("pick_a_book")}
                </Text>
              </View>
            )}
          </ScrollView>
        </View>
      )}

      {/* ADMIN DIALOG */}
      <Portal>
        <Dialog
          visible={isDialogVisible}
          onDismiss={() => setDialogVisible(false)}
          // FIX: Added width for mobile and removed any vertical flex inheritance
          style={{
            maxWidth: 500,
            width: isDesktop ? 500 : windowWidth * 0.9,
            alignSelf: "center",
            backgroundColor: "white", // Ensures background doesn't bleed
          }}
        >
          <Dialog.Title style={{ fontSize: 18 }}>
            Admin: {t("bible_import")}
          </Dialog.Title>
          <Dialog.Content>
            <TextInput
              label="Display Name"
              value={bibleName}
              onChangeText={setBibleName}
              mode="outlined"
              style={{ marginBottom: 10 }}
            />
            <Text style={{ opacity: 0.6, fontSize: 13 }}>
              {t("bible_note_msg") || "Import logic remains in the background."}
            </Text>
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setDialogVisible(false)}>
              {t("close")}
            </Button>
            <Button
              mode="contained"
              //onPress={() => console.log("Process Bible")}
            >
              {t("process")}
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </View>
  );
}

const styles = StyleSheet.create({
  drawer: {
    borderRightWidth: 1,
    borderColor: "#eee",
    height: "100%", // Standard React Native ignores these, but React Native Web uses them:
    ...Platform.select({
      web: {
        scrollbarWidth: "auto", // For Firefox
        scrollbarColor: "#888 #f1f1f1", // For Firefox
      },
    }),
  },
  drawerHeader: {
    height: 56,
    backgroundColor: "#fff",
    borderBottomWidth: 1,
    borderBottomColor: "#f0f0f0",
  },
  searchBar: {
    margin: 12,
    elevation: 0,
    backgroundColor: "#f5f5f5",
    borderRadius: 12,
    height: 45,
  },
  testamentHeader: { fontWeight: "900", color: "#000", fontSize: 16 },
  bookItem: { paddingLeft: 10 },
  chapterGrid: { flexDirection: "row", flexWrap: "wrap", padding: 15, gap: 12 },
  chapBtn: {
    width: 48,
    height: 48,
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 12,
  },
  readerScroll: {
    padding: isDesktop ? 50 : 20,
    maxWidth: 850,
    alignSelf: "center",
    width: "100%",
  },
  verseRow: {
    fontSize: 20,
    lineHeight: 34,
    marginBottom: 16,
    color: "#2c3e50",
  },
  verseNumber: { fontWeight: "bold", fontSize: 14, verticalAlign: "top" },
  emptyState: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    marginTop: 180,
  },
  fixedSearchHeader: {
    backgroundColor: "#fff",
    zIndex: 10, // Ensures it stays above scrolling content
  },
  exitSearchBtn: {
    marginHorizontal: 12,
    marginVertical: 8,
  },
  searchItem: {
    borderBottomWidth: 1,
    borderBottomColor: "#f9f9f9",
    paddingVertical: 4,
  },
});
