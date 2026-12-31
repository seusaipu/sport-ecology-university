# Tuần tra: tìm điều quan trọng giữa nhiễu

Các giải chạy lớn cần người canh vùng cấm và nhặt lại những gì người chạy đánh rơi. Kỹ năng ở đây là phán đoán: bắt được điều quan trọng mà không báo động mọi thứ còn lại.

## Tuần tra rừng

Ở PAT-101, bạn đọc nhật ký một giải chạy. Có vùng luôn đóng, có vùng chỉ đóng một phần trong ngày, ví dụ lúc chim kiếm ăn. Một dòng là vi phạm khi có đủ các điều kiện:

- đó là người chạy (`runner`), không phải kiểm lâm (`ranger`)
- hành động là `enter`, không phải đi ngang hay quay lại
- vùng đang đóng vào đúng phút đó

## Khóa bị đánh rơi

Ở PAT-201, bạn tìm khóa bí mật bị lộ trong file của ban tổ chức, giống như khi dùng gitleaks. Đây là tình huống luyện tập với hai nhà cung cấp hư cấu là Trailpay và Forest. Có mục là khóa đang hoạt động trong tình huống, có mục chỉ trông giống. Hãy tự phán đoán từng mục.

| Trông giống bí mật | Có tính không? |
|---|---|
| Khóa, token đang dùng, hoặc mật khẩu trong địa chỉ database | Có |
| Khóa ghi là để thử (test) | Không |
| Tham chiếu biến hoặc chỗ điền sẵn | Không |
| Giá trị đã che | Không |
| Mã commit, mã image, mã request | Không |

Mẫu regex chỉ tìm ra ứng viên, ngữ cảnh mới quyết định. Công cụ báo mọi chuỗi dài sẽ khiến người ta quen bỏ qua nó.

## Nếu gặp khóa thật

Đừng dùng thử. Đừng chép giá trị vào báo cáo, issue hay chat. Báo riêng cho chủ sở hữu, nêu file và dòng, khuyên họ thu hồi khóa trước tiên. Xóa dòng đó là chưa đủ vì giá trị vẫn nằm trong lịch sử.

## Cách chấm

Điểm là F1: bỏ sót và báo nhầm đều bị trừ.

Đạt PAT-101 mở khóa skill `forest-patrol`. Đạt PAT-201 mở khóa skill `secret-patrol` và bộ mẫu regex.

## Nguồn

- [Gitleaks](https://github.com/gitleaks/gitleaks)
- [GitHub: xóa dữ liệu nhạy cảm khỏi repository](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository)
