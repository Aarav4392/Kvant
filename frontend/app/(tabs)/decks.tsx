import React, { useCallback, useState, useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Pressable,
  RefreshControl,
  Modal,
  TextInput,
  Alert,
  ScrollView,
} from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

import { api, Deck, Folder } from "@/src/lib/api";
import { NeoCard, NeoTouchable } from "@/src/components/NeoCard";
import { NeoButton } from "@/src/components/NeoButton";
import { IconButton } from "@/src/components/IconButton";
import { AppHeader } from "@/src/components/AppHeader";
import { Screen, Bounded, useContentStyle } from "@/src/components/Layout";
import { useResponsive } from "@/src/hooks/use-responsive";
import { confirmAction } from "@/src/lib/confirm";
import { colors, radius, layout, pointer } from "@/src/theme";

const FOLDER_COLORS = ["#B8D4E3", "#E8D4E3", "#D4E3B8", "#E3D4B8", "#D4B8E3", "#B8E3D4"];

type ViewMode = "all" | "folder";

export default function DecksTab() {
  const router = useRouter();
  const { gutter, select } = useResponsive();
  const [decks, setDecks] = useState<Deck[]>([]);
  const [folders, setFolders] = useState<Folder[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedFolder, setSelectedFolder] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>("all");

  // Modal states
  const [showFolderModal, setShowFolderModal] = useState(false);
  const [newFolderName, setNewFolderName] = useState("");
  const [selectedFolderColor, setSelectedFolderColor] = useState(FOLDER_COLORS[0]);

  // Move deck modal
  const [showMoveModal, setShowMoveModal] = useState(false);
  const [movingDeck, setMovingDeck] = useState<Deck | null>(null);

  // Deck cards get wider as the window does, so the grid gains columns.
  const numColumns = select({ xs: 1, md: 2, xl: 3 });
  const contentStyle = useContentStyle(layout.wide, { top: 4 });

  const load = useCallback(async () => {
    try {
      const [decksData, foldersData] = await Promise.all([api.listDecks(), api.listFolders()]);
      setDecks(decksData);
      setFolders(foldersData);
    } catch (e) {
      console.log("Error loading:", e);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  // Filter decks based on view mode and selected folder
  const filteredDecks: Deck[] = useMemo(() => {
    if (viewMode === "all") {
      return decks;
    }
    if (selectedFolder === "unfiled") {
      return decks.filter((d) => !d.folder_id);
    }
    return decks.filter((d) => d.folder_id === selectedFolder);
  }, [decks, viewMode, selectedFolder]);

  // A short final row would otherwise stretch its one card across the grid, so
  // pad it with invisible cells.
  const gridData: (Deck | null)[] = useMemo(() => {
    if (numColumns === 1) return filteredDecks;
    const remainder = filteredDecks.length % numColumns;
    if (remainder === 0) return filteredDecks;
    return [...filteredDecks, ...Array<null>(numColumns - remainder).fill(null)];
  }, [filteredDecks, numColumns]);

  const handleDeleteDeck = (deck: Deck) => {
    confirmAction({
      title: `Delete "${deck.title}"?`,
      message: "This will delete the deck and all its cards.",
      confirmText: "Delete",
      destructive: true,
      onConfirm: async () => {
        try {
          await api.deleteDeck(deck.id);
          setDecks((prev) => prev.filter((d) => d.id !== deck.id));
        } catch {}
      },
    });
  };

  const handleDeleteFolder = (folder: Folder) => {
    confirmAction({
      title: `Delete folder "${folder.name}"?`,
      message: "Decks inside will be moved to 'All Decks'. This won't delete the decks.",
      confirmText: "Delete Folder",
      destructive: true,
      onConfirm: async () => {
        try {
          await api.deleteFolder(folder.id);
          setFolders((prev) => prev.filter((f) => f.id !== folder.id));
          // Update decks that were in this folder
          setDecks((prev) =>
            prev.map((d) => (d.folder_id === folder.id ? { ...d, folder_id: null } : d)),
          );
          if (selectedFolder === folder.id) {
            setViewMode("all");
            setSelectedFolder(null);
          }
        } catch {}
      },
    });
  };

  const handleCreateFolder = async () => {
    if (!newFolderName.trim()) return;
    try {
      const folder = await api.createFolder({
        name: newFolderName.trim(),
        color: selectedFolderColor,
      });
      setFolders((prev) => [folder, ...prev]);
      setShowFolderModal(false);
      setNewFolderName("");
    } catch (e: any) {
      Alert.alert("Error", e.message || "Couldn't create folder");
    }
  };

  const handleMoveDeck = async (folderId: string | null) => {
    if (!movingDeck) return;
    try {
      await api.moveDeckToFolder(movingDeck.id, folderId);
      setDecks((prev) =>
        prev.map((d) => (d.id === movingDeck.id ? { ...d, folder_id: folderId } : d)),
      );
      setShowMoveModal(false);
      setMovingDeck(null);
      // Refresh to update folder counts
      load();
    } catch (e: any) {
      Alert.alert("Error", e.message || "Couldn't move deck");
    }
  };

  const openMoveModal = (deck: Deck) => {
    setMovingDeck(deck);
    setShowMoveModal(true);
  };

  const selectFolder = (folderId: string | null) => {
    setSelectedFolder(folderId);
    setViewMode(folderId ? "folder" : "all");
  };

  const renderFolderItem = ({ item }: { item: Folder }) => (
    <Pressable
      style={[
        styles.folderChip,
        selectedFolder === item.id && styles.folderChipActive,
        { backgroundColor: item.color },
        pointer,
      ]}
      onPress={() => selectFolder(item.id)}
      onLongPress={() => handleDeleteFolder(item)}
      accessibilityRole="button"
      accessibilityState={{ selected: selectedFolder === item.id }}
    >
      <Ionicons name="folder" size={16} color={colors.textPrimary} />
      <Text style={styles.folderChipText} numberOfLines={1}>
        {item.name}
      </Text>
      <View style={styles.folderBadge}>
        <Text style={styles.folderBadgeText}>{item.deck_count}</Text>
      </View>
    </Pressable>
  );

  const renderDeckItem = ({ item: d }: { item: Deck | null }) => {
    if (!d) return <View style={{ flex: 1 }} />;
    return (
    <NeoTouchable
      bg={d.color}
      onPress={() => router.push(`/deck/${d.id}`)}
      accessibilityLabel={`${d.title}, ${d.card_count} cards`}
      // In a multi-column row the item must flex to share the row width.
      style={[{ marginBottom: 14 }, numColumns > 1 ? { flex: 1 } : null]}
      testID={`decks-row-${d.id}`}
    >
      <View style={styles.deckBody}>
        <View style={styles.deckTop}>
          <View style={{ flex: 1, paddingRight: 8 }}>
            <Text style={styles.deckTitle}>{d.title}</Text>
            {d.subject ? <Text style={styles.deckSubject}>{d.subject}</Text> : null}
            {d.folder_id && (
              <View style={styles.deckFolderTag}>
                <Ionicons name="folder-outline" size={12} color={colors.textSecondary} />
                <Text style={styles.deckFolderText}>
                  {folders.find((f) => f.id === d.folder_id)?.name || "Folder"}
                </Text>
              </View>
            )}
          </View>
          <View style={styles.deckActions}>
            <Pressable
              onPress={(e) => {
                e.stopPropagation?.();
                openMoveModal(d);
              }}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              style={pointer}
              accessibilityRole="button"
              accessibilityLabel={`Move ${d.title} to a folder`}
              testID={`decks-move-${d.id}`}
            >
              <Ionicons name="folder-open-outline" size={20} color={colors.textPrimary} />
            </Pressable>
            <Pressable
              onPress={(e) => {
                e.stopPropagation?.();
                handleDeleteDeck(d);
              }}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              style={pointer}
              accessibilityRole="button"
              accessibilityLabel={`Delete ${d.title}`}
              testID={`decks-delete-${d.id}`}
            >
              <Ionicons name="trash-outline" size={20} color={colors.textPrimary} />
            </Pressable>
          </View>
        </View>
        <View style={styles.deckBottom}>
          <Text style={styles.deckCount}>{d.card_count} cards</Text>
          <Ionicons name="chevron-forward" size={22} color={colors.textPrimary} />
        </View>
      </View>
    </NeoTouchable>
    );
  };

  return (
    <Screen>
      <AppHeader
        title="My Decks"
        right={
          <>
            <IconButton
              name="folder-open-outline"
              size={22}
              boxed
              label="New folder"
              onPress={() => setShowFolderModal(true)}
              testID="decks-new-folder-button"
            />
            <NeoButton
              title="New"
              small
              onPress={() => router.push("/create-deck")}
              icon={<Ionicons name="add" size={16} color={colors.textPrimary} />}
              testID="decks-new-button"
            />
          </>
        }
      />

      {/* Folder Chips */}
      {folders.length > 0 && (
        <View style={styles.foldersContainer}>
          <Bounded gutter={0}>
            <FlatList
              horizontal
              showsHorizontalScrollIndicator={false}
              data={[
                { id: "all", name: "All", color: colors.surface, deck_count: decks.length } as Folder,
                ...folders,
              ]}
              keyExtractor={(f) => f.id}
              renderItem={({ item }) =>
                item.id === "all" ? (
                  <Pressable
                    style={[styles.folderChip, viewMode === "all" && styles.folderChipActive, pointer]}
                    onPress={() => selectFolder(null)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: viewMode === "all" }}
                  >
                    <Ionicons name="albums" size={16} color={colors.textPrimary} />
                    <Text style={styles.folderChipText}>All</Text>
                    <View style={styles.folderBadge}>
                      <Text style={styles.folderBadgeText}>{decks.length}</Text>
                    </View>
                  </Pressable>
                ) : (
                  renderFolderItem({ item })
                )
              }
              contentContainerStyle={{ paddingHorizontal: gutter, paddingVertical: 8 }}
            />
          </Bounded>
        </View>
      )}

      <FlatList
        // numColumns can't change on a mounted list, so remount it on change.
        key={`decks-${numColumns}`}
        numColumns={numColumns}
        columnWrapperStyle={numColumns > 1 ? { gap: 14 } : undefined}
        contentContainerStyle={contentStyle}
        data={gridData}
        keyExtractor={(d, i) => d?.id ?? `filler-${i}`}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={async () => {
              setRefreshing(true);
              await load();
              setRefreshing(false);
            }}
          />
        }
        ListEmptyComponent={
          <NeoCard bg={colors.muted}>
            <View style={{ padding: 28, alignItems: "center" }}>
              <Ionicons name="albums-outline" size={40} color={colors.textSecondary} />
              <Text style={{ marginTop: 10, color: colors.textSecondary, textAlign: "center" }}>
                {viewMode === "folder"
                  ? "No decks in this folder yet. Move decks here or create new ones."
                  : 'No decks yet. Tap "New" to create one, or generate from notes / audio.'}
              </Text>
            </View>
          </NeoCard>
        }
        renderItem={renderDeckItem}
      />

      {/* Create Folder Modal */}
      <Modal visible={showFolderModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <ScrollView
            contentContainerStyle={styles.modalScroll}
            keyboardShouldPersistTaps="handled"
          >
            <View style={styles.modalContent}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>New Folder</Text>
                <IconButton
                  name="close"
                  label="Close"
                  onPress={() => setShowFolderModal(false)}
                  style={{ marginRight: -8 }}
                />
              </View>
              <TextInput
                style={styles.modalInput}
                placeholder="Folder name"
                placeholderTextColor={colors.textSecondary}
                value={newFolderName}
                onChangeText={setNewFolderName}
                onSubmitEditing={handleCreateFolder}
                returnKeyType="done"
                autoFocus
              />
              <Text style={styles.colorLabel}>Color</Text>
              <View style={styles.colorPicker}>
                {FOLDER_COLORS.map((c) => (
                  <Pressable
                    key={c}
                    style={[
                      styles.colorOption,
                      { backgroundColor: c },
                      selectedFolderColor === c && styles.colorOptionActive,
                      pointer,
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel={`Folder colour ${c}`}
                    accessibilityState={{ selected: selectedFolderColor === c }}
                    onPress={() => setSelectedFolderColor(c)}
                  />
                ))}
              </View>
              <NeoButton
                title="Create Folder"
                onPress={handleCreateFolder}
                disabled={!newFolderName.trim()}
                testID="create-folder-submit"
              />
            </View>
          </ScrollView>
        </View>
      </Modal>

      {/* Move Deck Modal */}
      <Modal visible={showMoveModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <ScrollView contentContainerStyle={styles.modalScroll}>
            <View style={styles.modalContent}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Move to Folder</Text>
                <IconButton
                  name="close"
                  label="Close"
                  onPress={() => setShowMoveModal(false)}
                  style={{ marginRight: -8 }}
                />
              </View>
              <Pressable
                style={[styles.moveOption, !movingDeck?.folder_id && styles.moveOptionActive, pointer]}
                onPress={() => handleMoveDeck(null)}
                accessibilityRole="button"
              >
                <Ionicons name="albums-outline" size={20} color={colors.textPrimary} />
                <Text style={styles.moveOptionText}>No Folder (Root)</Text>
              </Pressable>
              {folders.map((f) => (
                <Pressable
                  key={f.id}
                  style={[
                    styles.moveOption,
                    { backgroundColor: f.color },
                    movingDeck?.folder_id === f.id && styles.moveOptionActive,
                    pointer,
                  ]}
                  onPress={() => handleMoveDeck(f.id)}
                  accessibilityRole="button"
                >
                  <Ionicons name="folder" size={20} color={colors.textPrimary} />
                  <Text style={styles.moveOptionText}>{f.name}</Text>
                </Pressable>
              ))}
            </View>
          </ScrollView>
        </View>
      </Modal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  // Folder chips
  foldersContainer: {
    borderBottomWidth: 2,
    borderBottomColor: colors.border,
  },
  folderChip: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    minHeight: 40,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: colors.border,
    marginRight: 8,
    gap: 6,
  },
  folderChipActive: {
    borderColor: colors.textPrimary,
    borderWidth: 3,
  },
  folderChipText: {
    fontWeight: "700",
    color: colors.textPrimary,
    maxWidth: 140,
  },
  folderBadge: {
    backgroundColor: colors.textPrimary,
    borderRadius: 10,
    paddingHorizontal: 6,
    paddingVertical: 2,
    minWidth: 20,
    alignItems: "center",
  },
  folderBadgeText: {
    fontSize: 11,
    fontWeight: "900",
    color: colors.bg,
  },

  // Deck card
  deckBody: { padding: 18, minHeight: 130, justifyContent: "space-between" },
  deckTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" },
  deckActions: { flexDirection: "row", gap: 14 },
  deckTitle: { fontWeight: "900", fontSize: 18, color: colors.textPrimary },
  deckSubject: { color: colors.textSecondary, marginTop: 2 },
  deckBottom: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 12,
    alignItems: "center",
  },
  deckCount: { fontWeight: "800", color: colors.textPrimary },
  deckFolderTag: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 4,
    gap: 4,
  },
  deckFolderText: {
    fontSize: 12,
    color: colors.textSecondary,
  },

  // Modals
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
  },
  modalScroll: {
    flexGrow: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  modalContent: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 3,
    borderColor: colors.border,
    padding: 20,
    width: "100%",
    maxWidth: 420,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: "900",
    color: colors.textPrimary,
  },
  modalInput: {
    backgroundColor: colors.muted,
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: colors.border,
    padding: 14,
    minHeight: layout.touchTarget,
    fontSize: 16,
    color: colors.textPrimary,
    marginBottom: 16,
  },
  colorLabel: {
    fontSize: 14,
    fontWeight: "700",
    color: colors.textSecondary,
    marginBottom: 8,
  },
  colorPicker: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    marginBottom: 20,
  },
  colorOption: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: colors.border,
  },
  colorOptionActive: {
    borderWidth: 4,
    borderColor: colors.textPrimary,
  },
  moveOption: {
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
    minHeight: layout.touchTarget,
    backgroundColor: colors.muted,
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: colors.border,
    marginBottom: 8,
    gap: 10,
  },
  moveOptionActive: {
    borderColor: colors.textPrimary,
    borderWidth: 3,
  },
  moveOptionText: {
    fontWeight: "700",
    color: colors.textPrimary,
    flex: 1,
  },
});
