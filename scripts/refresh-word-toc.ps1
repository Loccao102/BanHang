$ErrorActionPreference = "Stop"
$docxPath = (Resolve-Path "K29.1_CNTT2_TrinhThiTiênNgoc_DATN_v6.docx").Path
$pagesJson = Join-Path (Get-Location).Path "docs\do-an-LSOUL\v6-page-map.json"

$word = New-Object -ComObject Word.Application
$word.Visible = $false
$word.DisplayAlerts = 0

try {
  $doc = $word.Documents.Open($docxPath)
  $doc.Repaginate()
  foreach ($toc in $doc.TablesOfContents) { $toc.Update() }
  $doc.Fields.Update() | Out-Null
  $doc.Repaginate()
  foreach ($toc in $doc.TablesOfContents) { $toc.UpdatePageNumbers() }
  $doc.Fields.Update() | Out-Null
  $doc.Repaginate()

  $totalPages = $doc.ComputeStatistics(2)
  Write-Output "TOTAL_PAGES=$totalPages"

  $targets = @(
    @{ key = "mo_dau"; needle = "3. Phạm vi, phương pháp và cấu trúc" },
    @{ key = "muc_1_4"; needle = "1.4. Tích hợp ngoài và ranh giới hệ thống" },
    @{ key = "muc_1_5"; needle = "1.5. Khảo sát và so sánh một số hệ thống tương tự" },
    @{ key = "bang_1_3"; needle = "Bảng 1.3." },
    @{ key = "bang_2_1"; needle = "Bảng 2.1." },
    @{ key = "hinh_2_3"; needle = "Hình 2.3." },
    @{ key = "bang_2_3"; needle = "Bảng 2.3." },
    @{ key = "bang_2_5"; needle = "Bảng 2.5." },
    @{ key = "bang_2_6"; needle = "Bảng 2.6." },
    @{ key = "bang_2_7"; needle = "Bảng 2.7." },
    @{ key = "bang_2_8"; needle = "Bảng 2.8." },
    @{ key = "bang_2_10"; needle = "Bảng 2.10." },
    @{ key = "muc_2_6"; needle = "2.6. Mô hình trạng thái" },
    @{ key = "hinh_2_22"; needle = "Hình 2.22." },
    @{ key = "hinh_2_23"; needle = "Hình 2.23." },
    @{ key = "muc_2_7"; needle = "2.7. Thiết kế cơ sở dữ liệu" },
    @{ key = "hinh_2_25"; needle = "Hình 2.25." },
    @{ key = "hinh_2_26"; needle = "Hình 2.26." },
    @{ key = "bang_2_13"; needle = "Bảng 2.13." },
    @{ key = "muc_3_1"; needle = "3.1. Môi trường và phạm vi xác minh" },
    @{ key = "bang_3_1"; needle = "Bảng 3.1." },
    @{ key = "muc_3_2"; needle = "3.2. Giao diện và chức năng phía khách hàng" },
    @{ key = "hinh_3_4"; needle = "Hình 3.4." },
    @{ key = "hinh_3_5"; needle = "Hình 3.5." },
    @{ key = "hinh_3_6"; needle = "Hình 3.6." },
    @{ key = "hinh_3_7"; needle = "Hình 3.7." },
    @{ key = "hinh_3_8"; needle = "Hình 3.8." },
    @{ key = "muc_3_3"; needle = "3.3. Giao diện và chức năng quản trị" },
    @{ key = "hinh_3_9"; needle = "Hình 3.9." },
    @{ key = "hinh_3_10"; needle = "Hình 3.10." },
    @{ key = "muc_3_4"; needle = "3.4. Đánh giá chức năng AI và thanh toán" },
    @{ key = "bang_3_3"; needle = "Bảng 3.3." },
    @{ key = "muc_3_6"; needle = "3.6. Hạn chế và hướng hoàn thiện" },
    @{ key = "ket_luan"; needle = "KẾT LUẬN" },
    @{ key = "tltk"; needle = "TÀI LIỆU THAM KHẢO" },
    @{ key = "phu_luc_b"; needle = "PHỤ LỤC B." }
  )

  # Single-pass scan over paragraphs (fast!)
  $pageMap = [ordered]@{ totalPages = $totalPages }
  foreach ($t in $targets) { $pageMap[$t.key] = $null }

  foreach ($p in $doc.Paragraphs) {
    $txt = $p.Range.Text.Trim()
    if (-not $txt) { continue }
    foreach ($t in $targets) {
      if ($txt.StartsWith($t.needle)) {
        $pg = $p.Range.Information(3)
        if ($pg -ge 9) { $pageMap[$t.key] = $pg }
      }
    }
  }

  $doc.Save()
  $doc.Close($false)

  foreach ($k in $pageMap.Keys) { Write-Output "$k => $($pageMap[$k])" }
  $pageMap | ConvertTo-Json | Set-Content -Encoding UTF8 $pagesJson
} finally {
  $word.Quit()
  [System.Runtime.Interopservices.Marshal]::ReleaseComObject($word) | Out-Null
}
