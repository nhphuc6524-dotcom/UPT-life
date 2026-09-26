import { StyleSheet } from "react-native";

export const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F5F7FB",
  },

  content: {
    paddingBottom: 20,
  },

  loadingContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },

  loadingText: {
    marginTop: 10,
    fontSize: 13,
    color: "#64748B",
  },

  // HEADER

  header: {
    height: 58,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 10,
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },

  headerButton: {
    width: 42,
    height: 42,
    alignItems: "center",
    justifyContent: "center",
  },

  headerTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: "#111827",
  },

  // PROFILE

  profileCard: {
    backgroundColor: "#FFFFFF",
    paddingBottom: 20,
    marginBottom: 12,
  },

  cover: {
    height: 125,
    backgroundColor: "#2563EB",
    overflow: "hidden",
    position: "relative",
  },

  coverCircleOne: {
    position: "absolute",
    width: 170,
    height: 170,
    borderRadius: 85,
    backgroundColor: "rgba(255,255,255,0.08)",
    right: -35,
    top: -70,
  },

  coverCircleTwo: {
    position: "absolute",
    width: 115,
    height: 115,
    borderRadius: 58,
    backgroundColor: "rgba(255,255,255,0.08)",
    left: -30,
    bottom: -65,
  },

  avatarContainer: {
    width: 104,
    height: 104,
    alignSelf: "center",
    marginTop: -52,
    position: "relative",
  },

  avatar: {
    width: 104,
    height: 104,
    borderRadius: 52,
    borderWidth: 4,
    borderColor: "#FFFFFF",
  },

  avatarFallback: {
    backgroundColor: "#DBEAFE",
    alignItems: "center",
    justifyContent: "center",
  },

  avatarText: {
    fontSize: 27,
    fontWeight: "800",
    color: "#2563EB",
  },

  onlineDot: {
    position: "absolute",
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: "#22C55E",
    borderWidth: 3,
    borderColor: "#FFFFFF",
    right: 5,
    bottom: 7,
  },

  profileInfo: {
    alignItems: "center",
    paddingHorizontal: 20,
    marginTop: 10,
  },

  name: {
    fontSize: 22,
    fontWeight: "800",
    color: "#111827",
  },

  studentRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 5,
  },

  studentId: {
    fontSize: 12,
    color: "#64748B",
    fontWeight: "600",
  },

  dotSeparator: {
    marginHorizontal: 5,
    color: "#94A3B8",
  },

  onlineText: {
    fontSize: 11,
    color: "#16A34A",
    fontWeight: "600",
  },

  major: {
    marginTop: 6,
    fontSize: 13,
    color: "#64748B",
    textAlign: "center",
  },

  // BUTTONS

  actionRow: {
    flexDirection: "row",
    paddingHorizontal: 16,
    marginTop: 18,
    gap: 10,
  },

  connectionButton: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    backgroundColor: "#2563EB",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
  },

  connectionButtonText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "700",
  },

  connectedButton: {
    backgroundColor: "#EFF6FF",
    borderWidth: 1,
    borderColor: "#BFDBFE",
  },

  connectedButtonText: {
    color: "#2563EB",
  },

  messageButton: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#BFDBFE",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
  },

  messageButtonText: {
    color: "#2563EB",
    fontSize: 13,
    fontWeight: "700",
  },

  // SECTION

  section: {
    backgroundColor: "#FFFFFF",
    marginHorizontal: 12,
    marginBottom: 12,
    borderRadius: 16,
    padding: 16,
  },

  sectionTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
  },

  sectionTitle: {
    marginLeft: 7,
    fontSize: 16,
    fontWeight: "700",
    color: "#111827",
  },

  bio: {
    fontSize: 13,
    lineHeight: 20,
    color: "#475569",
  },

  // INFO

  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9",
  },

  infoRowLast: {
    borderBottomWidth: 0,
  },

  infoIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: "#F8FAFC",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 11,
  },

  infoContent: {
    flex: 1,
  },

  infoLabel: {
    fontSize: 11,
    color: "#94A3B8",
  },

  infoValue: {
    marginTop: 2,
    fontSize: 13,
    color: "#334155",
    fontWeight: "600",
  },

  // POSTS

  emptyPosts: {
    paddingVertical: 22,
    alignItems: "center",
  },

  emptyPostsTitle: {
    marginTop: 8,
    fontSize: 13,
    fontWeight: "700",
    color: "#64748B",
  },

  emptyPostsText: {
    marginTop: 4,
    fontSize: 11,
    color: "#94A3B8",
    textAlign: "center",
    lineHeight: 17,
  },
  // ============================================================
  // STUDENT POSTS
  // ============================================================

  postsSection: {
    marginHorizontal: 12,
    marginBottom: 12,
  },

  postsHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",

    marginBottom: 10,
    paddingHorizontal: 4,
  },

  postsTitleRow: {
    flexDirection: "row",
    alignItems: "center",
  },

  postsTitle: {
    marginLeft: 7,

    fontSize: 16,

    fontWeight: "700",

    color: "#111827",
  },

  postsCount: {
    minWidth: 26,
    height: 26,

    borderRadius: 13,

    backgroundColor: "#EFF6FF",

    color: "#2563EB",

    textAlign: "center",

    lineHeight: 26,

    fontSize: 12,

    fontWeight: "700",
  },

  postsLoading: {
    minHeight: 100,

    backgroundColor: "#FFFFFF",

    borderRadius: 16,

    alignItems: "center",
    justifyContent: "center",
  },

  postsLoadingText: {
    marginTop: 8,

    fontSize: 12,

    color: "#94A3B8",
  },

  studentPostCard: {
    backgroundColor: "#FFFFFF",

    borderRadius: 16,

    padding: 14,

    marginBottom: 12,

    borderWidth: 1,

    borderColor: "#EEF2F7",

    shadowColor: "#000",

    shadowOffset: {
      width: 0,
      height: 1,
    },

    shadowOpacity: 0.03,

    shadowRadius: 5,

    elevation: 1,
  },

  studentPostHeader: {
    flexDirection: "row",

    alignItems: "center",
  },

  studentPostAvatarWrapper: {
    width: 40,

    height: 40,

    marginRight: 10,
  },

  studentPostAvatar: {
    width: 40,

    height: 40,

    borderRadius: 20,
  },

  studentPostAvatarFallback: {
    backgroundColor: "#DBEAFE",

    alignItems: "center",

    justifyContent: "center",
  },

  studentPostAvatarText: {
    color: "#2563EB",

    fontSize: 12,

    fontWeight: "800",
  },

  studentPostUserInfo: {
    flex: 1,
  },

  studentPostName: {
    fontSize: 13,

    fontWeight: "700",

    color: "#111827",
  },

  studentPostTime: {
    marginTop: 3,

    fontSize: 10,

    color: "#94A3B8",
  },

  studentPostText: {
    marginTop: 13,

    fontSize: 13,

    lineHeight: 20,

    color: "#334155",
  },

  studentPostImageContainer: {
    width: "100%",

    height: 220,

    marginTop: 12,

    borderRadius: 13,

    overflow: "hidden",

    backgroundColor: "#F1F5F9",

    position: "relative",
  },

  studentPostImage: {
    width: "100%",

    height: "100%",
  },

  studentPostImageCount: {
    position: "absolute",

    right: 9,

    bottom: 9,

    height: 28,

    paddingHorizontal: 9,

    borderRadius: 14,

    backgroundColor: "rgba(0,0,0,0.62)",

    flexDirection: "row",

    alignItems: "center",

    justifyContent: "center",
  },

  studentPostImageCountText: {
    marginLeft: 4,

    color: "#FFFFFF",

    fontSize: 11,

    fontWeight: "700",
  },

  studentPostActions: {
    flexDirection: "row",

    alignItems: "center",

    marginTop: 13,

    paddingTop: 11,

    borderTopWidth: 1,

    borderTopColor: "#F1F5F9",
  },

  studentPostAction: {
    flexDirection: "row",

    alignItems: "center",

    marginRight: 18,
  },

  studentPostActionText: {
    marginLeft: 5,

    fontSize: 12,

    color: "#64748B",
  },

  studentPostLikedText: {
    color: "#EF4444",

    fontWeight: "700",
  },

  studentPostDetailAction: {
    flex: 1,

    justifyContent: "flex-end",

    marginRight: 0,
  },

  studentPostDetailText: {
    color: "#2563EB",

    fontSize: 11,

    fontWeight: "700",

    marginRight: 2,
  },
});
