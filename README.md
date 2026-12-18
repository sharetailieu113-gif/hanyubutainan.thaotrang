# 汉语不太难 — Ứng dụng học tiếng Trung cá nhân
Thảo Trang 加油 加油💪

React + TypeScript + Tailwind (PWA) · Supabase (PostgreSQL, Auth, Storage).
Dữ liệu chính nằm trên Supabase, đồng bộ giữa máy tính, iPad và điện thoại.

## 1. Cài đặt (làm một lần)

### Bước 1 – Tạo backend Supabase (miễn phí)
1. Vào https://supabase.com → tạo project mới.
2. **SQL Editor** → New query → dán toàn bộ `supabase/migrations/001_init.sql` → Run.
   File này tạo 21 bảng, bảo mật theo từng tài khoản (Row Level Security), kho lưu trữ riêng tư `media`, và tự tạo 6 quyển Giáo trình Hán ngữ 3.0 khi bạn đăng ký.
3. **Project Settings → API**: copy `Project URL` và khóa `anon public`.
4. (Khuyến nghị) **Authentication → Providers → Email**: nếu chỉ dùng cá nhân, tắt “Confirm email” để đăng nhập ngay; hoặc giữ bật và xác nhận qua email.

### Bước 2 – Chạy trên máy
```bash
cp .env.example .env      # điền VITE_SUPABASE_URL và VITE_SUPABASE_ANON_KEY
npm install
npm run dev               # http://localhost:5173
```
Đăng ký tài khoản trong app → vào **Giáo trình** thấy 6 quyển.

> Chỉ dùng khóa **anon** trong app. Tuyệt đối không dán khóa `service_role` vào `.env` của frontend.

### Bước 3 – Đưa lên mạng để dùng trên iPad/điện thoại
Dùng Vercel (hoặc Netlify): import repo, thêm 2 biến môi trường như trên, build command `npm run build`, output `dist`. File `vercel.json` / `public/_redirects` đã có sẵn cấu hình chuyển hướng.
Sau đó vào Supabase → Authentication → URL Configuration, thêm địa chỉ web của bạn vào Site URL.

### Cài như app trên điện thoại / iPad
Mở địa chỉ web bằng Safari (iOS) hoặc Chrome (Android) → Chia sẻ / Menu → **Thêm vào màn hình chính**.

## 2. Cách dùng
1. **Giáo trình → Quyển → Thêm bài** theo mục lục sách. Tải PDF/ảnh trang sách lên mục “Tài liệu nguồn” để đối chiếu.
2. Mở bài, mỗi bài có 4 phần:
   - **课文**: “+ Nhập câu”, mỗi dòng `汉字 | pinyin | nghĩa Việt`. Tải audio toàn bài, rồi **Gán audio cho từng câu**: nghe, đặt mốc bắt đầu/kết thúc, nghe thử, lưu. Có phát toàn bài, từng câu, tốc độ 0.75–1.5x, tự chuyển câu. Nhấn vào từ/chữ trong bài để tra cứu.
   - **生词**: nhập hàng loạt `汉字 | pinyin | Hán Việt | nghĩa | từ loại`, chọn loại (chính/bổ sung/chú thích/bài tập). Dùng **Học từng từ** và **Kiểm tra nhanh**. “Đã thuộc” sẽ tạo lịch ôn riêng cho từ.
   - **语法**: nhập từng điểm ngữ pháp đủ các mục. Mục “So sánh ngữ pháp dễ nhầm” nằm ở trang Giáo trình.
   - **练习**: nhập bộ bài tập gốc của sách (trắc nghiệm / điền / tự luận), làm bài, chấm tự động. Bài bổ sung đặt riêng ở tab 额外练习.
3. **Ôn tập**: bậc thang ngày 1, 3, 7, 14, 30 rồi điều chỉnh theo Quên / Khó / Dễ. Mỗi từ một lịch.
4. **Tra cứu / Mạng lưới**: dữ liệu chiết tự do bạn nhập (nút “Thêm dữ liệu” trong thẻ chữ Hán).
5. **Cài đặt**: mục tiêu từ mới, ngày nghỉ, giao diện sáng/tối, sao lưu/khôi phục JSON.

## 3. Nguyên tắc nội dung (đã áp dụng trong code)
- Không có dữ liệu mẫu giả. App trống cho đến khi bạn nhập từ giáo trình.
- Pinyin do máy gợi ý được gắn nhãn “chưa kiểm” cho tới khi bạn sửa/xác nhận.
- Nguồn gốc chữ phân 3 loại: có nguồn nghiên cứu (bắt buộc ghi nguồn) / giả thuyết / mẹo liên tưởng. Chữ chưa có dữ liệu thì hiện “chưa có dữ liệu”, không tự bịa.
- Mạng lưới chỉ nối các chữ từ dữ liệu bạn nhập (cùng bộ thủ, cùng thành phần, liên kết thủ công), không nối theo hình dạng.
- Không tự chia audio theo số câu; mốc thời gian do bạn đặt và nghe lại.

## 4. Trạng thái chức năng (trung thực)
| Chức năng | Trạng thái |
|---|---|
| Tủ sách 6 quyển, bài, thứ tự bài, ảnh bìa, tài liệu nguồn (PDF/Word/ảnh/audio) | Xong, đã chạy thử với backend giả lập |
| Bài khóa 3 chế độ đọc, cỡ chữ, yêu thích, ghi chú, audio từng câu, chỉnh mốc | Xong, đã thử phát thật trong Chrome |
| Từ mới: nhập, học từng từ, kiểm tra nhanh (5 dạng) | Xong |
| Ngữ pháp, so sánh ngữ pháp, bài tập gốc + 额外练习 | Xong |
| Tra cứu, chiết tự, chữ cổ (nhập tay), mạng lưới | Xong |
| Sổ tay (lọc, xuất CSV, lịch sử), ôn tập SRS, học hàng ngày, thống kê, cài đặt, sao lưu/khôi phục | Xong |
| PWA cài lên màn hình chính, giao diện sáng/tối, responsive | Xong |
| **OCR PDF/ảnh tiếng Trung** | **Chưa làm.** Hiện chỉ lưu file để đối chiếu, nội dung nhập tay/dán |
| **Đọc tự động file PDF/Word thành bài** | **Chưa làm** (cần OCR/phân tích) |
| **AI tạo mẹo nhớ / chiết tự** | **Chưa làm.** Cần Supabase Edge Function giữ API key phía server; ô “AI tạo” đã có trong dữ liệu |
| Nối ghép (matching) trong kiểm tra nhanh; kiểm tra nhận diện cấu tạo chữ | Chưa làm |
| Thứ tự nét chữ | Chưa làm |
| Phát âm từ vựng | Dùng giọng tổng hợp của trình duyệt, không phải audio giáo trình |
| Cache ngoại tuyến dữ liệu học | Chưa làm (PWA chỉ cache giao diện) |

## 5. Kiểm thử đã chạy
- `npm run typecheck`, `npm run build`: sạch lỗi.
- `npm test`: 5 test thuật toán SRS đạt.
- `e2e/test.py` (Playwright + Chrome, backend **giả lập**): 30/30 kiểm tra đạt (tạo sách, nhập bài khóa, phát audio theo mốc, học từ, kiểm tra nhanh, ngữ pháp, bài tập, ôn tập, tra cứu, mạng lưới, sao lưu...). Chạy: `npm run build` với `VITE_SUPABASE_URL=http://localhost:54321`, `vite preview --port 4173`, rồi `python3 e2e/test.py`.
- **Chưa kiểm thử với Supabase thật**: Row Level Security, chính sách Storage, đồng bộ giữa hai thiết bị, đăng ký/đăng nhập thật. Hãy làm theo danh sách ở mục 6 sau khi cấu hình.

## 6. Kiểm tra sau khi cấu hình Supabase
1. Đăng ký, đăng nhập → thấy 6 quyển. 2. Thêm bài, nhập vài câu, tải một file audio nhỏ, gán mốc, nghe. 3. Nhập từ, học, “Đã thuộc”. 4. Tải lại trang: dữ liệu còn nguyên. 5. Đăng nhập trên thiết bị khác: dữ liệu giống nhau. 6. Cài đặt → Sao lưu.

## 7. Giới hạn cần biết
- Gói Supabase miễn phí: file tối đa 50 MB, kho lưu trữ 1 GB. Audio dài nên nén MP3.
- Sao lưu JSON không chứa file PDF/audio/ảnh (chúng nằm trong Storage). Khôi phục dùng cho chính tài khoản đã sao lưu.
- Dữ liệu một tài khoản được tải gọn vào bộ nhớ trình duyệt (phù hợp cá nhân, hàng nghìn từ).
