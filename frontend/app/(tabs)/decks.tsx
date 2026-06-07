import React, { useCallback, useState, useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  Modal,
  TextInput,
  Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { api, Deck, Folder } from "@/src/lib/api";
import { NeoCard } from "@/src/components/NeoCard";
import { NeoButton } from "@/src/components/NeoButton";
import { confirmAction } from "@/src/lib/confirm";
import { colors, radius } from "@/src/theme";

const FOLDER_COLORS = ["#B8D4E3", "#E8D4E3", "#D4E3B8", "#E3D4B8", "#D4B8E3", "#B8E3D4"];

type ViewMode = "all" | "folder";

export default function DecksTab() {
  const router = useRouter();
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

  const load = useCallback(async () => {
    try {
      const [decksData, foldersData] = await Promise.all([
        api.listDecks(),
        api.listFolders(),
      ]);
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
  const filteredDecks = useMemo(() => {
    if (viewMode === "all") {
      return decks;
    }
    if (selectedFolder === "unfiled") {
      return decks.filter((d) => !d.folder_id);
    }
    return decks.filter((d) => d.folder_id === selectedFolder);
  }, [decks, viewMode, selectedFolder]);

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
            prev.map((d) =>
              d.folder_id === folder.id ? { ...d, folder_id: null } : d
            )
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
        prev.map((d) =>
          d.id === movingDeck.id ? { ...d, folder_id: folderId } : d
        )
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
    <TouchableOpacity
      style={[
        styles.folderChip,
        selectedFolder === item.id && styles.folderChipActive,
        { backgroundColor: item.color },
      ]}
      onPress={() => selectFolder(item.id)}
      onLongPress={() => handleDeleteFolder(item)}
      activeOpacity={0.7}
    >
      <Ionicons name="folder" size={16} color={colors.textPrimary} />
      <Text style={styles.folderChipText} numberOfLines={1}>
        {item.name}
      </Text>
      <View style={styles.folderBadge}>
        <Text style={styles.folderBadgeText}>{item.deck_count}</Text>
      </View>
    </TouchableOpacity>
  );

  const renderDeckItem = ({ item: d }: { item: Deck }) => (
    <TouchableOpacity
      activeOpacity={0.85}
      onPress={() => router.push(`/deck/${d.id}`)}
      style={{ marginBottom: 14 }}
      testID={`decks-row-${d.id}`}
    >
      <NeoCard bg={d.color}>
        <View style={{ padding: 18 }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" }}>
            <View style={{ flex: 1, paddingRight: 8 }}>
              <Text style={{ fontWeight: "900", fontSize: 18, color: colors.textPrimary }}>{d.title}</Text>
              {d.subject ? (
                <Text style={{ color: colors.textSecondary, marginTop: 2 }}>{d.subject}</Text>
              ) : null}
              {d.folder_id && (
                <View style={styles.deckFolderTag}>
                  <Ionicons name="folder-outline" size={12} color={colors.textSecondary} />
                  <Text style={styles.deckFolderText}>
                    {folders.find((f) => f.id === d.folder_id)?.name || "Folder"}
                  </Text>
                </View>
              )}
            </View>
            <View style={{ flexDirection: "row", gap: 8 }}>
              <TouchableOpacity
                onPress={(e) => {
                  e.stopPropagation?.();
                  openMoveModal(d);
                }}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                testID={`decks-move-${d.id}`}
              >
                <Ionicons name="folder-open-outline" size={20} color={colors.textPrimary} />
              </TouchableOpacity>
              <TouchableOpacity
                onPress={(e) => {
                  e.stopPropagation?.();
                  handleDeleteDeck(d);
                }}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                testID={`decks-delete-${d.id}`}
              >
                <Ionicons name="trash-outline" size={20} color={colors.textPrimary} />
              </TouchableOpacity>
            </View>
          </View>
          <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 12, alignItems: "center" }}>
            <Text style={{ fontWeight: "800", color: colors.textPrimary }}>{d.card_count} cards</Text>
            <Ionicons name="chevron-forward" size={22} color={colors.textPrimary} />
          </View>
        </View>
      </NeoCard>
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <View style={styles.header}>
        <Text style={styles.title}>My Decks</Text>
        <View style={styles.headerActions}>
          <TouchableOpacity
            style={styles.headerIconBtn}
            onPress={() => setShowFolderModal(true)}
            testID="decks-new-folder-button"
          >
            <Ionicons name="folder-open-outline" size={22} color={colors.textPrimary} />
          </TouchableOpacity>
          <NeoButton
            title="New"
            small
            onPress={() => router.push("/create-deck")}
            icon={<Ionicons name="add" size={16} color={colors.textPrimary} />}
            testID="decks-new-button"
          />
        </View>
      </View>

      {/* Folder Chips */}
      {folders.length > 0 && (
        <View style={styles.foldersContainer}>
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
                <TouchableOpacity
                  style={[
                    styles.folderChip,
                    viewMode === "all" && styles.folderChipActive,
                  ]}
                  onPress={() => selectFolder(null)}
                  activeOpacity={0.7}
                >
                  <Ionicons name="albums" size={16} color={colors.textPrimary} />
                  <Text style={styles.folderChipText}>All</Text>
                  <View style={styles.folderBadge}>
                    <Text style={styles.folderBadgeText}>{decks.length}</Text>
                  </View>
                </TouchableOpacity>
              ) : (
                renderFolderItem({ item })
              )
            }
            contentContainerStyle={{ paddingHorizontal: 20, paddingVertical: 8 }}
          />
        </View>
      )}

      <FlatList
        contentContainerStyle={{ padding: 20, paddingTop: 4, paddingBottom: 40 }}
        data={filteredDecks}
        keyExtractor={(d) => d.id}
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
                  : "No decks yet. Tap \"New\" to create one, or generate from notes / audio."}
              </Text>
            </View>
          </NeoCard>
        }
        renderItem={renderDeckItem}
      />

      {/* Create Folder Modal */}
      <Modal visible={showFolderModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>New Folder</Text>
              <TouchableOpacity onPress={() => setShowFolderModal(false)}>
                <Ionicons name="close" size={24} color={colors.textPrimary} />
              </TouchableOpacity>
            </View>
            <TextInput
              style={styles.modalInput}
              placeholder="Folder name"
              placeholderTextColor={colors.textSecondary}
              value={newFolderName}
              onChangeText={setNewFolderName}
              autoFocus
            />
            <Text style={styles.colorLabel}>Color</Text>
            <View style={styles.colorPicker}>
              {FOLDER_COLORS.map((c) => (
                <TouchableOpacity
                  key={c}
                  style={[
                    styles.colorOption,
                    { backgroundColor: c },
                    selectedFolderColor === c && styles.colorOptionActive,
                  ]}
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
        </View>
      </Modal>

      {/* Move Deck Modal */}
      <Modal visible={showMoveModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Move to Folder</Text>
              <TouchableOpacity onPress={() => setShowMoveModal(false)}>
                <Ionicons name="close" size={24} color={colors.textPrimary} />
              </TouchableOpacity>
            </View>
            <TouchableOpacity
              style={[styles.moveOption, !movingDeck?.folder_id && styles.moveOptionActive]}
              onPress={() => handleMoveDeck(null)}
            >
              <Ionicons name="albums-outline" size={20} color={colors.textPrimary} />
              <Text style={styles.moveOptionText}>No Folder (Root)</Text>
            </TouchableOpacity>
            {folders.map((f) => (
              <TouchableOpacity
                key={f.id}
                style={[
                  styles.moveOption,
                  { backgroundColor: f.color },
                  movingDeck?.folder_id === f.id && styles.moveOptionActive,
                ]}
                onPress={() => handleMoveDeck(f.id)}
              >
                <Ionicons name="folder" size={20} color={colors.textPrimary} />
                <Text style={styles.moveOptionText}>{f.name}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  header: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 12,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  title: { fontSize: 28, fontWeight: "900", letterSpacing: -0.5, color: colors.textPrimary },
  headerActions: { flexDirection: "row", alignItems: "center", gap: 12 },
  headerIconBtn: {
    padding: 8,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: colors.border,
  },

  // Folder chips
  foldersContainer: {
    borderBottomWidth: 2,
    borderBottomColor: colors.border,
  },
  folderChip: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 8,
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
    maxWidth: 100,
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

  // Deck folder tag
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
    maxWidth: 360,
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
    gap: 10,
    marginBottom: 20,
  },
  colorOption: {
    width: 36,
    height: 36,
    borderRadius: 18,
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
