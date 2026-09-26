import { StyleSheet } from "react-native";
export const styles = StyleSheet.create({
  /* =========================================================
     CONTAINER
  ========================================================= */

  container: {
    flex: 1,
    backgroundColor: "#FFFDF2",
  },

  content: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 30,
  },

  /* =========================================================
     HEADER
  ========================================================= */

  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 18,
  },

  title: {
    fontSize: 24,
    fontWeight: "900",
    color: "#1238F5",
  },

  subtitle: {
    fontSize: 12,
    color: "#6B7280",
    marginTop: 4,
    fontWeight: "500",
  },

  newMessageButton: {
    width: 44,
    height: 44,
    borderRadius: 14,

    backgroundColor: "#1238F5",

    alignItems: "center",
    justifyContent: "center",

    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 3,
  },

  /* =========================================================
     SEARCH
  ========================================================= */

  search: {
    height: 52,

    borderRadius: 14,

    backgroundColor: "#FFFFFF",

    borderWidth: 1,
    borderColor: "#E5E7EB",

    paddingHorizontal: 16,

    flexDirection: "row",
    alignItems: "center",

    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },

  searchInput: {
    flex: 1,

    marginLeft: 10,

    fontSize: 14,
    color: "#171717",

    paddingVertical: 0,
  },

  /* =========================================================
     SUMMARY
  ========================================================= */

  summary: {
    backgroundColor: "#FFFFFF",

    borderRadius: 16,

    padding: 14,

    marginTop: 16,

    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",

    borderWidth: 1,
    borderColor: "#E5E7EB",

    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },

  summaryLeft: {
    flexDirection: "row",
    alignItems: "center",
  },

  messageIcon: {
    width: 44,
    height: 44,

    borderRadius: 13,

    backgroundColor: "#E8EDFF",

    alignItems: "center",
    justifyContent: "center",

    marginRight: 11,
  },

  summaryTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: "#171717",
  },

  summaryText: {
    fontSize: 11,
    color: "#9CA3AF",

    marginTop: 3,
  },

  markRead: {
    color: "#1238F5",

    fontSize: 11,
    fontWeight: "700",
  },

  markReadDisabled: {
    color: "#B8C4D8",
  },

  /* =========================================================
     SECTION
  ========================================================= */

  sectionTitle: {
    fontSize: 18,

    fontWeight: "700",

    color: "#222",

    marginTop: 24,
    marginBottom: 12,
  },

  /* =========================================================
     ONLINE
  ========================================================= */

  onlineList: {
    paddingRight: 10,
  },

  onlinePerson: {
    width: 68,

    alignItems: "center",

    marginRight: 14,
  },

  onlineAvatarWrapper: {
    width: 54,
    height: 54,

    position: "relative",
  },

  onlineAvatar: {
    width: 54,
    height: 54,

    borderRadius: 27,

    alignItems: "center",
    justifyContent: "center",

    overflow: "hidden",
  },

  onlineName: {
    fontSize: 11,

    color: "#555",

    marginTop: 7,

    maxWidth: 68,

    textAlign: "center",
  },

  /* =========================================================
     AVATAR
  ========================================================= */

  avatarWrapper: {
    width: 52,
    height: 52,

    position: "relative",
  },

  avatar: {
    width: 52,
    height: 52,

    borderRadius: 26,

    alignItems: "center",
    justifyContent: "center",

    overflow: "hidden",
  },

  avatarText: {
    color: "#FFFFFF",

    fontSize: 14,

    fontWeight: "800",
  },

  onlineDot: {
    position: "absolute",

    width: 13,
    height: 13,

    borderRadius: 7,

    backgroundColor: "#22C55E",

    borderWidth: 2,
    borderColor: "#FFFFFF",

    right: 0,
    bottom: 0,
  },

  /* =========================================================
     CONVERSATION HEADER
  ========================================================= */

  conversationHeader: {
    flexDirection: "row",

    alignItems: "center",

    justifyContent: "space-between",
  },

  viewAll: {
    color: "#1238F5",

    fontSize: 12,

    fontWeight: "700",

    marginTop: 24,
  },

  /* =========================================================
     CONVERSATION
  ========================================================= */

  conversation: {
    backgroundColor: "#FFFFFF",

    borderRadius: 16,

    padding: 13,

    marginBottom: 10,

    flexDirection: "row",

    alignItems: "center",

    borderWidth: 1,
    borderColor: "#E5E7EB",

    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.03,
    shadowRadius: 5,
    elevation: 1,
  },

  unreadConversation: {
    backgroundColor: "#F8FAFF",

    borderColor: "#DCE4FF",
  },

  /* =========================================================
     MESSAGE INFO
  ========================================================= */

  messageInfo: {
    flex: 1,

    marginLeft: 12,

    marginRight: 8,
  },

  nameRow: {
    flexDirection: "row",

    alignItems: "center",

    justifyContent: "space-between",
  },

  name: {
    flex: 1,

    fontSize: 14,

    fontWeight: "600",

    color: "#333",

    marginRight: 10,
  },

  unreadName: {
    fontWeight: "800",

    color: "#171717",
  },

  time: {
    fontSize: 10,

    color: "#9CA3AF",
  },

  unreadTime: {
    color: "#1238F5",

    fontWeight: "700",
  },

  messageRow: {
    flexDirection: "row",

    alignItems: "center",

    marginTop: 5,
  },

  messagePreview: {
    flex: 1,

    flexDirection: "row",

    alignItems: "center",
  },

  readIcon: {
    marginRight: 3,
  },

  message: {
    flex: 1,

    fontSize: 12,

    color: "#9CA3AF",
  },

  unreadMessage: {
    color: "#555",

    fontWeight: "600",
  },

  /* =========================================================
     UNREAD BADGE
  ========================================================= */

  unreadBadge: {
    minWidth: 20,

    height: 20,

    paddingHorizontal: 5,

    borderRadius: 10,

    backgroundColor: "#1238F5",

    alignItems: "center",

    justifyContent: "center",

    marginLeft: 8,
  },

  unreadBadgeText: {
    color: "#FFFFFF",

    fontSize: 10,

    fontWeight: "700",
  },

  chevron: {
    marginLeft: 5,
  },

  /* =========================================================
     LOADING
  ========================================================= */

  loading: {
    backgroundColor: "#FFFFFF",

    borderRadius: 16,

    alignItems: "center",

    justifyContent: "center",

    paddingVertical: 45,

    borderWidth: 1,
    borderColor: "#E5E7EB",
  },

  loadingText: {
    fontSize: 13,

    color: "#6B7280",

    marginTop: 10,
  },

  /* =========================================================
     EMPTY
  ========================================================= */

  empty: {
    backgroundColor: "#FFFFFF",

    borderRadius: 16,

    alignItems: "center",

    justifyContent: "center",

    paddingHorizontal: 20,

    paddingTop: 50,

    paddingBottom: 50,

    borderWidth: 1,
    borderColor: "#E5E7EB",
  },

  emptyIcon: {
    width: 76,
    height: 76,

    borderRadius: 38,

    backgroundColor: "#E8EDFF",

    alignItems: "center",
    justifyContent: "center",

    marginBottom: 15,
  },

  emptyTitle: {
    fontSize: 16,

    fontWeight: "700",

    color: "#171717",
  },

  emptyText: {
    fontSize: 13,

    color: "#9CA3AF",

    marginTop: 6,

    textAlign: "center",
  },

  /* =========================================================
     MODAL
  ========================================================= */

  modalOverlay: {
    flex: 1,

    backgroundColor: "rgba(0,0,0,0.35)",

    justifyContent: "flex-end",
  },

  modalContainer: {
    backgroundColor: "#FFFDF2",

    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,

    height: "88%",

    paddingTop: 18,
    paddingHorizontal: 16,
    paddingBottom: 20,
  },

  /* =========================================================
     MODAL HEADER
  ========================================================= */

  modalHeader: {
    flexDirection: "row",

    alignItems: "center",

    justifyContent: "space-between",

    marginBottom: 16,
  },

  modalTitle: {
    fontSize: 20,

    fontWeight: "900",

    color: "#1238F5",
  },

  modalSubtitle: {
    fontSize: 11,

    color: "#6B7280",

    marginTop: 4,

    fontWeight: "500",
  },

  modalClose: {
    width: 40,
    height: 40,

    borderRadius: 20,

    backgroundColor: "#FFFFFF",

    alignItems: "center",
    justifyContent: "center",

    borderWidth: 1,
    borderColor: "#E5E7EB",
  },

  /* =========================================================
     MODAL SEARCH
  ========================================================= */

  modalSearch: {
    height: 50,

    backgroundColor: "#FFFFFF",

    borderRadius: 14,

    paddingHorizontal: 14,

    flexDirection: "row",

    alignItems: "center",

    marginBottom: 12,

    borderWidth: 1,
    borderColor: "#E5E7EB",
  },

  modalSearchInput: {
    flex: 1,

    marginLeft: 9,

    fontSize: 14,

    color: "#171717",

    paddingVertical: 0,
  },

  /* =========================================================
     MODAL LOADING
  ========================================================= */

  modalLoading: {
    alignItems: "center",

    justifyContent: "center",

    paddingVertical: 60,
  },

  modalLoadingText: {
    fontSize: 12,

    color: "#6B7280",

    marginTop: 10,
  },

  /* =========================================================
     MODAL EMPTY
  ========================================================= */

  modalEmpty: {
    alignItems: "center",

    justifyContent: "center",

    paddingVertical: 60,
  },

  modalEmptyIcon: {
    width: 64,
    height: 64,

    borderRadius: 32,

    backgroundColor: "#E8EDFF",

    alignItems: "center",
    justifyContent: "center",

    marginBottom: 12,
  },

  modalEmptyTitle: {
    fontSize: 14,

    fontWeight: "700",

    color: "#374151",
  },

  modalEmptyText: {
    fontSize: 11,

    color: "#9CA3AF",

    marginTop: 5,

    textAlign: "center",
  },

  /* =========================================================
     STUDENT LIST IN MODAL
  ========================================================= */

  studentList: {
    flex: 1,
    minHeight: 120,
  },

  studentItem: {
    backgroundColor: "#FFFFFF",

    borderRadius: 15,

    padding: 12,

    marginBottom: 9,

    flexDirection: "row",

    alignItems: "center",

    borderWidth: 1,
    borderColor: "#E5E7EB",

    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.03,
    shadowRadius: 4,
    elevation: 1,
  },

  studentAvatarWrapper: {
    width: 48,
    height: 48,

    position: "relative",
  },

  studentAvatar: {
    width: 48,
    height: 48,

    borderRadius: 24,

    alignItems: "center",
    justifyContent: "center",

    overflow: "hidden",
  },

  studentAvatarText: {
    color: "#FFFFFF",

    fontSize: 13,

    fontWeight: "800",
  },

  studentOnlineDot: {
    position: "absolute",

    width: 12,
    height: 12,

    borderRadius: 6,

    backgroundColor: "#22C55E",

    borderWidth: 2,
    borderColor: "#FFFFFF",

    right: -1,
    bottom: 0,
  },

  studentInfo: {
    flex: 1,

    marginLeft: 12,

    marginRight: 10,
  },

  studentName: {
    fontSize: 14,

    fontWeight: "700",

    color: "#171717",
  },

  studentMeta: {
    fontSize: 11,

    color: "#6B7280",

    marginTop: 3,
  },

  studentMajor: {
    fontSize: 10,

    color: "#9CA3AF",

    marginTop: 2,
  },
  nameContainer: {
    flex: 1,
    marginRight: 10,
  },

  activeStatus: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 3,
  },

  activeStatusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#22C55E",
    marginRight: 4,
  },

  activeStatusText: {
    fontSize: 9,
    color: "#16A34A",
    fontWeight: "600",
  },
  messageModeContainer: {
    flexDirection: "row",

    backgroundColor: "#F1F5F9",

    borderRadius: 14,

    padding: 4,

    marginBottom: 12,
  },

  messageModeButton: {
    flex: 1,

    height: 42,

    borderRadius: 11,

    flexDirection: "row",

    alignItems: "center",

    justifyContent: "center",

    gap: 6,
  },

  messageModeButtonActive: {
    backgroundColor: "#2563EB",
  },

  messageModeText: {
    fontSize: 12,

    fontWeight: "700",

    color: "#64748B",
  },

  messageModeTextActive: {
    color: "#FFFFFF",
  },

  groupNameContainer: {
    height: 50,

    borderRadius: 14,

    backgroundColor: "#FFFFFF",

    borderWidth: 1,

    borderColor: "#E5E7EB",

    flexDirection: "row",

    alignItems: "center",

    paddingHorizontal: 14,

    marginBottom: 12,
  },

  groupNameInput: {
    flex: 1,

    marginLeft: 9,

    fontSize: 14,

    color: "#171717",

    paddingVertical: 0,
  },

  studentItemSelected: {
    borderColor: "#2563EB",

    backgroundColor: "#EFF6FF",
  },

  groupFooter: {
    paddingTop: 12,

    borderTopWidth: 1,

    borderTopColor: "#E5E7EB",

    marginTop: 4,
  },

  selectedCount: {
    fontSize: 11,

    color: "#64748B",

    textAlign: "center",

    marginBottom: 8,
  },

  createGroupButton: {
    height: 50,

    borderRadius: 14,

    backgroundColor: "#2563EB",

    flexDirection: "row",

    alignItems: "center",

    justifyContent: "center",

    gap: 8,
  },

  createGroupButtonDisabled: {
    opacity: 0.45,
  },

  createGroupText: {
    color: "#FFFFFF",

    fontSize: 14,

    fontWeight: "800",
  },
  studentNameRow: {
    flexDirection: "row",
    alignItems: "center",
  },

  friendBadge: {
    flexDirection: "row",
    alignItems: "center",

    marginLeft: 7,

    paddingHorizontal: 6,
    paddingVertical: 3,

    borderRadius: 7,

    backgroundColor: "#EFF6FF",
  },

  friendBadgeText: {
    marginLeft: 3,

    fontSize: 8,
    fontWeight: "700",

    color: "#2563EB",
  },

  createGroupButtonIncomplete: {
    opacity: 0.7,
  },
});
