$ErrorActionPreference = "Stop"
$outDoc = Join-Path (Get-Location).Path "Bang_Tong_Hop_Chinh_Sua_DATN_v6.docx"
$word = New-Object -ComObject Word.Application
$word.Visible = $false
$word.DisplayAlerts = 0
try {
  $doc = $word.Documents.Add()
  $doc.PageSetup.TopMargin = $word.CentimetersToPoints(2.0)
  $doc.PageSetup.BottomMargin = $word.CentimetersToPoints(2.0)
  $doc.PageSetup.LeftMargin = $word.CentimetersToPoints(2.5)
  $doc.PageSetup.RightMargin = $word.CentimetersToPoints(2.0)

  $sel = $word.Selection
  $sel.Font.Name = "Times New Roman"
  $sel.Font.Size = 14
  $sel.Font.Bold = 1
  $sel.ParagraphFormat.Alignment = 1
  $sel.TypeText("BẢNG TỔNG HỢP NỘI DUNG ĐÃ CHỈNH SỬA ĐỒ ÁN TỐT NGHIỆP (PHIÊN BẢN v6)")
  $sel.TypeParagraph()

  $sel.Font.Size = 12
  $sel.Font.Bold = 0
  $sel.Font.Italic = 1
  $sel.TypeText("Kèm theo quyển báo cáo: K29.1_CNTT2_TrinhThiTiênNgoc_DATN_v6.docx (Tổng số trang: 96 trang - Cập nhật ngày 28/12/2026)")
  $sel.TypeParagraph()
  $sel.Font.Italic = 0
  $sel.ParagraphFormat.Alignment = 0

  $rows = @(
    @("STT", "Nội dung góp ý của GVHD", "Nội dung đã chỉnh sửa (Mã nguồn và Báo cáo)", "Vị trí / Số trang (v6)"),
    @("UT-1", "Bảng 3.3 tiêu đề 'chưa thực hiện' nhưng ghi Đạt; mục 3.1 thiếu DB, AI, thanh toán.", "Chạy kiểm thử tích hợp thực tế trên môi trường đầy đủ (PostgreSQL 16 + pgvector, Gemini/HF Try-On, SePay HMAC) đạt 41/41 ca kèm minh chứng; đổi tên Bảng 3.3 thành 'Kết quả kiểm thử tích hợp và đầu cuối trên môi trường đầy đủ' và cập nhật mục 3.1-3.5.", "Mục 3.1, Bảng 3.1 (tr. 64); Bảng 3.3 (tr. 76-79)"),
    @("UT-2", "Cài đặt đủ môi trường (PostgreSQL, khóa AI, thanh toán thử nghiệm) để demo bảo vệ.", "Kết nối sẵn PostgreSQL 16 (Supabase pgvector, 115 sản phẩm, tài khoản khách và quản trị), GEMINI_API_KEY, HF_TOKEN, SEPAY_WEBHOOK_SECRET, PAYOS_CHECKSUM_KEY; chạy local ổn định tại http://localhost:3000 và kiểm chứng bằng scripts/run-live-verification.ts.", "Mục 3.1 (tr. 64); Mục 3.4 (tr. 76)"),
    @("UT-3", "Chương 3 mới có 4 ảnh; bổ sung ảnh thử đồ, chat AI, giỏ hàng, đặt hàng, QR, quản trị.", "Cập nhật Hình 3.4 (phòng thử đồ AI kèm bảo mật/đồng ý và xử lý hạn mức) và bổ sung 6 ảnh chụp thực tế mới: Chat AI (Hình 3.5), Giỏ hàng (Hình 3.6), Đặt hàng (Hình 3.7), Thanh toán VietQR có đếm ngược 15p (Hình 3.8), Tổng quan Quản trị (Hình 3.9), Chi tiết đơn hàng và xác nhận hàng hoàn (Hình 3.10).", "Mục 3.2-3.3; Hình 3.4-3.10 (tr. 70-75)"),
    @("UT-4", "Hình 2.3 thiếu nối tác nhân; Cổng thanh toán nối UC29 thay vì UC28; xem lại <<include>> UC19-UC18.", "Vẽ lại toàn bộ Hình 2.3 độ phân giải cao: nối đầy đủ mọi UC với Khách truy cập / Khách hàng (kế thừa) / Quản trị viên (UC34-36) / Dịch vụ AI; nối Cổng thanh toán chính xác vào UC28; sửa quan hệ thành UC20 --<<include>>--> UC19 và UC20 --<<include>>--> UC18.", "Hình 2.3 (tr. 22)"),
    @("UT-5", "Thống nhất điều kiện thử đồ giữa giao diện và máy chủ.", "Sửa API POST /api/tryon, /api/tryon/assess và /api/tryon/feedback bắt buộc đăng nhập (trả HTTP 401 nếu chưa đăng nhập), đồng bộ giao diện /try-on và chat; xác minh tại TC-AI-04.", "Bảng 2.8 (tr. 33); Mục 3.2 (tr. 65); TC-AI-04 (tr. 78)"),
    @("UT-6", "Đơn QR chưa thanh toán giữ tồn kho không thời hạn.", "Bổ sung cột Order.paymentExpiresAt (mặc định 15 phút) và module expireOverdueQrOrders tự động hủy đơn quá hạn (cancelled/failed), hoàn tồn biến thể + sản phẩm + lượt mã giảm giá; hiển thị đồng hồ đếm ngược trên checkout và modal QR; xác minh TC-PAY-07.", "Bảng 2.5-2.6 (tr. 31); Mục 2.6, Hình 2.22-2.23 (tr. 53-55); Hình 3.8 (tr. 73); TC-PAY-07 (tr. 77)"),
    @("UT-7", "Đơn 'đang giao' khi hủy được cộng tồn ngay dù hàng chưa về.", "Bổ sung Order.stockRestocked và returnReceivedAt; hủy đơn ở trạng thái shipping không cộng tồn ngay (stockRestocked = false); bổ sung thao tác quản trị 'Xác nhận đã nhận hàng hoàn và hoàn tồn kho' (confirmReturnRestock = true, chống lặp 409); xác minh TC-ADM-05.", "Bảng 2.7 (tr. 32); Hình 2.22 (tr. 54); Hình 3.10 (tr. 75); TC-ADM-05 (tr. 77)"),
    @("UT-8", "Bổ sung quy định lưu/xóa ảnh cá nhân, thông báo và xin đồng ý trước khi gửi AI.", "Hiển thị khung quy định bảo mật ảnh cá nhân và hộp kiểm đồng ý bắt buộc trước khi gọi /api/tryon (server kiểm tra consentAccepted = true, trả 400 nếu thiếu); ảnh gốc chỉ lưu cục bộ trình duyệt; ảnh kết quả tự động xóa sau 30 ngày và hỗ trợ xóa ngay qua API DELETE /api/tryon/privacy; bổ sung NFR09; xác minh TC-AI-07.", "Mục 1.4 (tr. 14); Bảng 2.3 NFR09 (tr. 24); Bảng 2.8 (tr. 33); Hình 3.4 (tr. 70); TC-AI-07 (tr. 78)"),
    @("CT-1", "Rà lỗi thay từ hàng loạt ('đã đã thanh toán', 'Người dùng.role', 'subtotal/đang giao/discount', chữ thường đầu câu).", "Rà soát và sửa toàn bộ lỗi thay từ hàng loạt và lỗi viết thường đầu câu trong Bảng 2.1, Bảng 2.3, Mục 2.6, Mục 2.7, Bảng 2.13 (Từ điển dữ liệu) và Bảng 3.3.", "Bảng 2.1 (tr. 19); Mục 2.6 (tr. 53); Bảng 2.13 (tr. 60)"),
    @("CT-2", "Bổ sung khảo sát, so sánh vài website thời trang / ứng dụng thử đồ tương tự.", "Bổ sung Mục 1.5 và Bảng 1.3 so sánh LSOUL với 5 nền tảng tiêu biểu (ZARA, UNIQLO, Zalora, Google Virtual Try-On, FASHN AI) theo 6 tiêu chí nghiệp vụ và kỹ thuật.", "Mục 1.5, Bảng 1.3 (tr. 16)"),
    @("CT-3", "Mở rộng tài liệu tham khảo (hiện 8 mục), ghi ngày truy cập và trích dẫn trong bài.", "Mở rộng từ 8 lên 16 tài liệu tham khảo (bổ sung bài báo khoa học IDM-VTON, OOTDiffusion, RAG, chuẩn UML 2.5.1, OWASP, pgvector, PayOS, Nghị định 13/2023/NĐ-CP), ghi đầy đủ ngày truy cập (28/12/2026) và chèn trích dẫn [1]-[16] trong Chương 1-2.", "Tài liệu tham khảo (tr. 82); trích dẫn Ch. 1-2 (tr. 10-60)"),
    @("CT-4", "Thống nhất Đặt hàng trong trò chuyện và Mua ngay về xử lý giỏ hàng.", "Bổ sung chế độ checkoutMode = chat_direct cho đặt hàng trong hội thoại, thống nhất với Mua ngay (buy_now) là giữ nguyên giỏ hàng hiện tại của khách; chỉ thanh toán từ giỏ hàng (cart) mới xóa giỏ; xác minh TC-CHAT-05.", "Bảng 2.5 (tr. 31); Bảng 2.10 (tr. 34); TC-CHAT-05 (tr. 78)"),
    @("CT-5", "Số hình trong ảnh ERD lệch chú thích (2.23 vs 2.25) và chữ quá nhỏ.", "Tách và vẽ lại sơ đồ ERD độ phân giải cao với cỡ chữ lớn dễ đọc khi in A4: Hình 2.25 (Phân hệ Tài khoản, Sản phẩm, Đơn hàng - tiêu đề khớp Hình 2.25) và Hình 2.26 (Phân hệ AI và Cá nhân hóa - tiêu đề khớp Hình 2.26).", "Hình 2.25 (tr. 58); Hình 2.26 (tr. 59)"),
    @("CT-6", "Phần Social Commerce và LegacyReview ngoài phạm vi, nên bỏ hoặc đưa vào phụ lục.", "Loại bỏ khỏi phần nội dung chính (Mở đầu, Mục 2.7, ERD chính, Mục 3.6, Kết luận) và chuyển thành ghi chú ngắn gọn tại Phụ lục B.", "Mở đầu (tr. 10); Mục 2.7 (tr. 57); Phụ lục B (tr. 95)"),
    @("Hạn chế", "Nội dung chưa làm ở quy mô sản xuất ghi rõ trong phần hạn chế.", "Ghi rõ 3 hạn chế còn lại: (1) chưa tự động hóa hoàn tiền ngân hàng hai chiều (refunded); (2) Try-On còn phụ thuộc hạn mức GPU miễn phí khi chưa dùng gói trả phí; (3) chưa thực hiện kiểm thử chịu tải lớn và khảo sát định lượng người dùng thực tế.", "Mục 3.6 (tr. 80); Kết luận (tr. 81)")
  )

  $table = $doc.Tables.Add($sel.Range, $rows.Count, 4)
  $table.Borders.Enable = 1
  $colW = @(48, 125, 215, 95)
  for ($r = 0; $r -lt $rows.Count; $r++) {
    for ($c = 0; $c -lt 4; $c++) {
      $cell = $table.Cell($r + 1, $c + 1)
      $cell.Width = $colW[$c]
      $cell.Range.Text = $rows[$r][$c]
      $cell.Range.Font.Name = "Times New Roman"
      $cell.Range.Font.Size = 11
      if ($r -eq 0) {
        $cell.Range.Font.Bold = 1
        $cell.Shading.BackgroundPatternColor = 15921906
      } else {
        $cell.Range.Font.Bold = if ($c -eq 0) { 1 } else { 0 }
      }
    }
  }
  $table.Rows.Item(1).HeadingFormat = -1
  $doc.SaveAs2([string]$outDoc, 16)
  $doc.Close($false)
  Write-Output "CREATED_SUMMARY_DOCX=$outDoc"
} finally {
  $word.Quit()
  [System.Runtime.Interopservices.Marshal]::ReleaseComObject($word) | Out-Null
}
