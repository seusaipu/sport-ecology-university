# Orienteering: tìm đường

Trong orienteering, bạn đi qua các điểm kiểm soát theo thứ tự và tự chọn đường giữa chúng bằng bản đồ. Đường thẳng thường không phải đường nhanh nhất.

## Từ đường link đến mặt đất

Một trang web bạn crawl là tấm bản đồ được khám phá từng trang một. Trang là địa điểm, link là lối đi, điểm kiểm soát là trang bạn phải chứng minh đã đến. Ở ORI-101, bằng chứng là mã in trên trang đó.

- Khám phá trước khi chốt đường. Đường tìm thấy đầu tiên hiếm khi ngắn nhất.
- So sánh tổng khoảng cách, không so số link.
- Giải từng chặng. Vì thứ tự điểm kiểm soát là cố định, ghép các chặng tốt nhất sẽ được đường tốt nhất.

## Đọc bản đồ địa hình

Bản đồ orienteering cho biết mỗi khu vực dễ chạy đến đâu. Trên bản đồ chuẩn, màu trắng là rừng thoáng, màu vàng là đất trống, màu xanh lục là thảm thực vật dày, chạy chậm hơn. Bản đồ chữ của SEU dùng cùng ý tưởng:

| Ký hiệu | Ý nghĩa | Thời gian đi vào |
|---|---|---|
| `_` | đất trống | 1 |
| `.` | rừng thoáng | 2 |
| `f` | rừng chạy chậm | 4 |
| `g` | bụi rậm | 7 |
| `#` | nước | không qua được |

Mỗi bậc độ cao phải leo cộng thêm 2. Các con số này được đơn giản hóa cho bài tập, không phải tốc độ chạy đo thực tế.

## Thực hành

ORI-101, sau đó ORI-201.

## Nguồn

- [ISOM 2017-2, quy chuẩn bản đồ quốc tế](https://omapwiki.orienteering.sport/specifications/isom/)
- [Rừng và độ dễ chạy, ký hiệu 405](https://omapwiki.orienteering.sport/symbols/405-forest/)
