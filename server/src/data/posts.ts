export type Post = {
  id: number;
  name: string;
  time: string;
  major: string;
  text: string;
  likes: number;
  comments: number;
  avatarColor: string;
};

export const posts: Post[] = [
  {
    id: 1,
    name: "Nguyễn Văn A",
    time: "10 phút trước",
    major: "Công nghệ thông tin",
    text:
      "Có bạn nào đang học môn Lập trình Mobile không? Mình muốn tìm nhóm để cùng học và làm bài tập. 📚",
    likes: 12,
    comments: 5,
    avatarColor: "#E5E7EB",
  },
  {
    id: 2,
    name: "Trần Minh Anh",
    time: "1 giờ trước",
    major: "Kinh tế",
    text:
      "📢 Cuối tuần này trường có hoạt động giao lưu giữa các câu lạc bộ. Bạn nào muốn tham gia cùng không?",
    likes: 25,
    comments: 8,
    avatarColor: "#EDE9FE",
  },
];