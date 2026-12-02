# HanziFlow Ultimate — Ứng Dụng Học Tiếng Trung Chuẩn FSRS-5

Ứng dụng web PWA **offline-first** (100% giao diện tiếng Việt) tích hợp thuật toán lặp lại ngắt quãng **FSRS-5**, luyện viết **HanziWriter + bảng vẽ tay HTML5 Canvas**, tách từ 1 chạm (**1-Click Sentence Mining**), **Xưởng Viết Luận AI (Gemini 3.5 Flash Lite)** và đồng bộ đám mây **Supabase**.

## Tính năng nổi bật

- **106 mục học liệu dựng sẵn chuẩn HSK 3.0:**
  - `src/data/hskSeed.ts`: 45 mục HSK 1–5 (từ vựng có âm Hán-Việt, chiết tự bộ thủ, collocation + ngữ pháp kèm bẫy lỗi sai người Việt).
  - `src/data/businessSeed.ts`: 15 mục Tiếng Trung Công Sở.
  - `src/data/spokenSeed.ts`: 20 mục Câu Giao Tiếp Thực Tế theo 4 bối cảnh.
  - `src/data/idiomSeed.ts`: 16 Thành Ngữ Nâng Band Viết (成语) HSK 4–5.
  - `src/data/confusableSeed.ts`: 10 Cặp Từ Dễ Nhầm HSK 3–5 đối chiếu song song.
- **7 Chế độ học tương tác + Phiên Xen Kẽ FSRS-5:**
  1. Từ vựng (Chunking + HanziWriter/Canvas + Kiểm tra phát âm Micro)
  2. Ngữ pháp & Cặp từ dễ nhầm (Công thức + Bẫy lỗi sai người Việt)
  3. Đọc hiểu $i+1$ (`Intl.Segmenter('zh-CN')` đào từ 1 chạm) & Nghe chép chính tả
  4. Điền khuyết ngữ cảnh (Smart Cloze + Diff từng ký tự)
  5. Luyện dịch 2 chiều (`Trung ↔ Việt`)
  6. Xưởng Đặt Câu & Viết Luận Nâng Band HSK 4–5 (Google Gemini 3.5 Flash Lite + Lịch sử bài viết)
  7. Mini Sprint tốc độ 5 / 10 phút (tự động gom lỗi sai vào Danh Sách Cần Giải Cứu)
- **Thống kê & Quản lý dữ liệu:** Heatmap 90 ngày, dự báo khối lượng FSRS 7 ngày (`Recharts`), nhập/xuất CSV & Excel (`.xlsx`), AI tự động bổ sung cột trống, sao lưu `.JSON` và đồng bộ hai chiều qua Supabase (`/supabase/schema.sql`).

## Chạy cục bộ

```bash
npm install
npm run dev
```

## Build Production & Deploy lên Vercel

Dự án đã tích hợp sẵn `vercel.json` (SPA rewrite, cấu hình cache Service Worker PWA và `Permissions-Policy: microphone=(self)`):

```bash
npm run build
```

1. Import repository này tại [vercel.com/new](https://vercel.com/new).
2. Vercel tự động nhận diện **Vite** (`npm run build`, output `dist`) → bấm **Deploy**.
3. (Tùy chọn) Chạy [supabase/schema.sql](./supabase/schema.sql) trong Supabase SQL Editor để kích hoạt đồng bộ Laptop ↔ Điện thoại trong mục **Cài đặt**.
