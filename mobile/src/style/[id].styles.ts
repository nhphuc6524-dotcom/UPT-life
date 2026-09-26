import { Dimensions, Platform, StyleSheet } from "react-native";

const { width: SCREEN_WIDTH } = Dimensions.get("window");

export const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F5F7FB",
  },

  keyboard: {
    flex: 1,
  },

  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },

  loadingText: {
    fontSize: 14,
    color: "#777",
    marginTop: 10,
  },

  // ============================================================
  // HEADER
  // ============================================================

  header: {
    height: 58,
    backgroundColor: "#fff",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },

  backButton: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },

  headerTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: "#222",
  },

  headerMore: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },

  content: {
    paddingBottom: 20,
  },

  // ============================================================
  // POST
  // ============================================================

  post: {
    backgroundColor: "#fff",
    padding: 16,
  },

  postHeader: {
    flexDirection: "row",
    alignItems: "center",
  },

  avatar: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: "#E5E7EB",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 11,
    overflow: "hidden",
  },

  anonymousAvatar: {
    backgroundColor: "#F5F3FF",
  },

  avatarImage: {
    width: 46,
    height: 46,
    borderRadius: 23,
  },

  avatarText: {
    color: "#555",
    fontSize: 14,
    fontWeight: "800",
  },

  userInfo: {
    flex: 1,
  },

  userName: {
    fontSize: 15,
    fontWeight: "700",
    color: "#222",
  },

  time: {
    fontSize: 11,
    color: "#999",
    marginTop: 4,
  },

  cfsTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },

  cfsNumber: {
    fontSize: 15,
    fontWeight: "900",
    color: "#7C3AED",
  },

  anonymousBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    backgroundColor: "#F5F3FF",
    borderRadius: 7,
    paddingHorizontal: 6,
    paddingVertical: 3,
  },

  anonymousBadgeText: {
    fontSize: 9,
    fontWeight: "700",
    color: "#7C3AED",
  },

  postText: {
    fontSize: 15,
    color: "#333",
    lineHeight: 23,
    marginTop: 17,
  },

  // ============================================================
  // POST IMAGES
  // ============================================================

  singleImageContainer: {
    marginTop: 14,
    width: "100%",
    height: 330,
    borderRadius: 15,
    overflow: "hidden",
    backgroundColor: "#E5E7EB",
  },

  singleImage: {
    width: "100%",
    height: "100%",
  },

  gridImage: {
    width: "100%",
    height: "100%",
  },

  twoImages: {
    marginTop: 14,
    height: 260,
    flexDirection: "row",
    gap: 4,
    borderRadius: 15,
    overflow: "hidden",
  },

  twoImageItem: {
    flex: 1,
    backgroundColor: "#E5E7EB",
  },

  threeImages: {
    marginTop: 14,
    gap: 4,
    borderRadius: 15,
    overflow: "hidden",
  },

  threeMain: {
    height: 250,
    backgroundColor: "#E5E7EB",
  },

  threeBottom: {
    height: 155,
    flexDirection: "row",
    gap: 4,
  },

  threeBottomItem: {
    flex: 1,
    backgroundColor: "#E5E7EB",
  },

  fourImages: {
    marginTop: 14,
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 4,
    borderRadius: 15,
    overflow: "hidden",
  },

  fourImageItem: {
    width: "49.3%",
    height: 180,
    position: "relative",
    backgroundColor: "#E5E7EB",
  },

  moreOverlay: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: "rgba(0,0,0,0.52)",
    alignItems: "center",
    justifyContent: "center",
  },

  moreText: {
    color: "#FFFFFF",
    fontSize: 30,
    fontWeight: "800",
  },

  // ============================================================
  // ACTIONS
  // ============================================================

  actions: {
    flexDirection: "row",
    alignItems: "center",
    borderTopWidth: 1,
    borderTopColor: "#eee",
    marginTop: 18,
    paddingTop: 13,
  },

  actionButton: {
    flexDirection: "row",
    alignItems: "center",
    marginRight: 20,
  },

  actionText: {
    fontSize: 12,
    color: "#555",
    marginLeft: 5,
  },

  likedText: {
    color: "#EF4444",
    fontWeight: "600",
  },

  // ============================================================
  // COMMENTS
  // ============================================================

  commentHeader: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 15,
  },

  commentTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: "#222",
  },

  commentCount: {
    minWidth: 23,
    height: 23,
    borderRadius: 12,
    backgroundColor: "#2563EB",
    color: "#fff",
    fontSize: 11,
    fontWeight: "700",
    textAlign: "center",
    textAlignVertical: "center",
    marginLeft: 8,
    overflow: "hidden",
  },

  emptyComments: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 35,
  },

  emptyText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#777",
    marginTop: 10,
  },

  emptySubText: {
    fontSize: 12,
    color: "#999",
    marginTop: 4,
  },

  comment: {
    flexDirection: "row",
    paddingHorizontal: 16,
    marginBottom: 15,
  },

  commentAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#E5E7EB",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 9,
    overflow: "hidden",
  },

  anonymousCommentAvatar: {
    backgroundColor: "#F5F3FF",
  },

  commentAvatarImage: {
    width: 36,
    height: 36,
    borderRadius: 18,
  },

  commentAvatarText: {
    color: "#555",
    fontSize: 11,
    fontWeight: "800",
  },

  commentBody: {
    flex: 1,
  },

  commentBubble: {
    backgroundColor: "#fff",
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },

  commentName: {
    fontSize: 13,
    fontWeight: "700",
    color: "#222",
  },

  anonymousCommentName: {
    color: "#7C3AED",
  },

  commentText: {
    fontSize: 13,
    color: "#444",
    lineHeight: 19,
    marginTop: 3,
  },

  commentTime: {
    fontSize: 10,
    color: "#999",
    marginTop: 5,
    marginLeft: 5,
  },

  commentActions: {
    flexDirection: "row",
    marginTop: 5,
    marginLeft: 5,
  },

  commentAction: {
    fontSize: 11,
    fontWeight: "600",
    color: "#666",
    marginRight: 18,
  },

  bottomSpace: {
    height: 20,
  },

  // ============================================================
  // COMMENT INPUT
  // ============================================================

  inputArea: {
    backgroundColor: "#fff",
    borderTopWidth: 1,
    borderTopColor: "#E5E7EB",
  },

  commentModeContainer: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingTop: 8,
    paddingBottom: 5,
  },

  commentModeTitle: {
    fontSize: 11,
    color: "#777",
    marginRight: 8,
  },

  commentModeButton: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 15,
    marginRight: 6,
    backgroundColor: "#F3F4F6",
    borderWidth: 1,
    borderColor: "transparent",
  },

  commentModeButtonActive: {
    backgroundColor: "#F5F3FF",
    borderColor: "#DDD6FE",
  },

  commentModeText: {
    fontSize: 11,
    color: "#777",
    marginLeft: 4,
  },

  commentModeTextActive: {
    color: "#7C3AED",
    fontWeight: "600",
  },

  inputRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingTop: 7,
    paddingBottom: 8,
  },

  inputAvatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "#E5E7EB",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 8,
  },

  anonymousInputAvatar: {
    backgroundColor: "#F5F3FF",
  },

  input: {
    flex: 1,
    minHeight: 40,
    maxHeight: 90,
    backgroundColor: "#F3F4F6",
    borderRadius: 20,
    paddingHorizontal: 15,
    paddingVertical: 9,
    fontSize: 13,
    color: "#222",
  },

  sendButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#2563EB",
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 8,
  },

  sendButtonDisabled: {
    backgroundColor: "#E5E7EB",
  },

  // ============================================================
  // IMAGE VIEWER
  // ============================================================

  viewerContainer: {
    flex: 1,
    backgroundColor: "#000000",
  },

  viewerHeader: {
    height: 70,
    paddingTop: Platform.OS === "android" ? 12 : 20,
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#000000",
  },

  viewerClose: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },

  viewerCount: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "700",
  },

  viewerPage: {
    width: SCREEN_WIDTH,
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },

  viewerImage: {
    width: SCREEN_WIDTH,
    height: "100%",
  },
  commentBubbleHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  commentMoreButton: {
    width: 28,
    height: 24,
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 8,
  },
});
