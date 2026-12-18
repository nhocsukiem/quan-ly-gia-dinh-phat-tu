# Gia đình Phật tử — điểm danh sinh hoạt và quản lý quỹ

Web app tiếng Việt dành cho Gia đình Phật tử, dùng Google Sheets làm nơi lưu dữ liệu. Gia trưởng đặt tên gia đình và các đoàn ở lần đăng nhập đầu. Mọi người phải đăng nhập trước khi xem danh sách. Các thay đổi trong app được ghi thẳng vào Sheet.

## Chức năng

- Chia thành viên theo nhiều đoàn; lọc và tìm kiếm danh sách.
- Lần đầu đăng nhập, Gia trưởng nhập tên gia đình và số đoàn từ 1 đến 20. App tạo đúng số ô trống để đặt tên từng đoàn; sau khi lưu, tên gia đình hiển thị ở góc trái trang quản lý.
- Màn hình đăng nhập dùng tên chung **Gia đình Phật tử** và biểu tượng hoa sen cách điệu; sau khi đăng nhập, góc trái hiển thị tên gia đình đã thiết lập.
- Tick có mặt theo ngày, ghi chú vắng mặt hoặc thông tin điểm danh.
- Ghi khoản thu, khoản chi và tính số dư quỹ.
- Cấp tài khoản theo đúng các chức danh Ban Huynh trưởng: Gia trưởng, Liên đoàn trưởng, Liên đoàn phó, Thư ký, Thủ quỹ, Đoàn trưởng, Đoàn phó; ngoài ra có quyền xem dành cho Đoàn sinh.
- Đổi mật khẩu; phiên đăng nhập tự hết hạn sau tối đa 6 giờ.
- Người mới có thể gửi **đơn đăng ký đoàn sinh** ngay ở màn hình đăng nhập. Gia trưởng duyệt hoặc từ chối trong **Thiết lập**; chỉ sau khi duyệt tài khoản mới đăng nhập được. Khi duyệt, app thêm người đó vào danh sách đoàn để điểm danh.
- Sau khi đăng nhập, Gia trưởng có nút **Mở Google Sheet** ở đầu trang. Nút mở Sheet đã tạo trong tab mới; bản xem thử hiện **Chưa kết nối Sheet**.

| Chức danh | Phạm vi xem | Quyền ghi trong app |
| --- | --- | --- |
| Gia trưởng | Tất cả đoàn, hồ sơ và quỹ | Cấp tài khoản, thêm đoàn, thêm và sửa hồ sơ thành viên; xem sổ quỹ |
| Liên đoàn trưởng | Tất cả đoàn và quỹ | Điểm danh, thêm và sửa hồ sơ thành viên ở mọi đoàn; xem sổ quỹ |
| Liên đoàn phó | Tất cả đoàn và quỹ | Điểm danh, thêm và sửa hồ sơ **chỉ ở các đoàn được phân công**; xem sổ quỹ |
| Thư ký | Danh sách, sĩ số và điểm danh tất cả đoàn | Thêm, sửa hồ sơ thành viên; không ghi sổ quỹ hoặc tick điểm danh |
| Thủ quỹ | Danh sách các đoàn và quỹ | Ghi khoản thu, chi; không sửa hồ sơ hoặc điểm danh |
| Đoàn trưởng, Đoàn phó | Đoàn mình | Điểm danh, thêm và sửa hồ sơ thành viên trong đoàn mình |
| Đoàn sinh | Đoàn mình | Chỉ xem |

**Cơ sở phân quyền:** [Nội quy GĐPT, Điều 14–15](https://giadinhphattu.vn/tu-lieu-tham-khao/noi-quy-gia-dinh-phat-tu.html) và [Tổ chức và quản trị một đơn vị GĐPT](https://giadinhphattu.vn/tu-hoc-huan-luyen/chuong-trinh-tai-lieu-huynh-truong/to-chuc-va-quan-tri-mot-don-vi-gia-dinh-phat-tu.html). Tài liệu quy định nhiệm vụ tổ chức, không liệt kê quyền phần mềm. Bảng trên là cách chuyển các nhiệm vụ đó sang các thao tác mà app hiện hỗ trợ. Liên đoàn phó chỉ có quyền ghi sau khi Gia trưởng chọn các đoàn được phân công lúc cấp tài khoản. Việc bổ nhiệm chức danh vẫn theo quy trình Ban Huynh trưởng, không phát sinh chỉ bằng thao tác tạo tài khoản.

## Chạy bản xem thử trên máy

Cần Node.js. Trong thư mục dự án, chạy `node preview.mjs`, rồi mở `http://127.0.0.1:4173`. Đăng nhập `admin` / `demo123456`, nhập tên gia đình, số đoàn và tên đoàn. Sau đó có thể thử **Thêm tài khoản** trong **Thiết lập**, hoặc đăng xuất để thử form **Đăng ký đoàn sinh** rồi quay lại Gia trưởng để duyệt. Dữ liệu xem thử lưu trong `localStorage` của trình duyệt; bản này không kết nối Google Sheets. Bản xem thử mới dùng kho dữ liệu `gdpt_v4`, nên dữ liệu thử từ bản cũ không tự chuyển sang.

Kiểm tra logic đăng nhập và phân quyền bằng `node --test backend.test.mjs`. Bộ kiểm tra mô phỏng các API của Apps Script; không thay thế bước thử trên Google Sheets thật.

## Bản dùng thử công khai

[Mở bản dùng thử trên GitHub Pages](https://nhocsukiem.github.io/quan-ly-gia-dinh-phat-tu/). Đăng nhập `admin` / `demo123456`, thiết lập tên gia đình và các đoàn để bắt đầu. Bản này chỉ lưu dữ liệu trong trình duyệt của từng người; các máy khác nhau không dùng chung danh sách và không ghi vào Google Sheet. Để tạo lại trang sau khi sửa giao diện, chạy `node build-demo.mjs`; lệnh này tạo `docs/index.html` cho GitHub Pages.

## Cài vào Google Apps Script

1. Tạo một dự án mới tại [script.google.com](https://script.google.com). Thay nội dung `Code.gs` bằng [Code.gs](Code.gs). Tạo ba tệp HTML tên `Index`, `Styles`, `Script` và dán nội dung từ các tệp cùng tên. Nếu bật hiển thị manifest, dán [appsscript.json](appsscript.json).
2. Chạy hàm `setupApp` một lần trong trình chỉnh sửa Apps Script và cấp quyền Google. Hàm tạo Google Sheet mới với bảy tab `Users`, `Groups`, `Members`, `Attendance`, `Transactions`, `RegistrationRequests`, `Settings`, cùng tiêu đề cột và tài khoản Gia trưởng. Chưa có đoàn nào cho đến khi Gia trưởng thiết lập trong app.
3. Mở **Execution log** của lần chạy để lấy link Sheet, tên đăng nhập `admin` (Gia trưởng) và mật khẩu ban đầu được tạo ngẫu nhiên. Chỉ lưu mật khẩu ở nơi riêng; đổi mật khẩu sau khi hoàn tất thiết lập ban đầu.
4. Chọn **Deploy → New deployment → Web app**. Chọn **Execute as: Me** và **Who has access: Anyone**. App tự kiểm tra tài khoản và quyền cho mọi lệnh đọc/ghi; chỉ chia sẻ Sheet cho người trực tiếp quản trị dữ liệu. Không chia sẻ Sheet cho thành viên nếu muốn họ chỉ truy cập qua app.
5. Mở URL web app, đăng nhập Gia trưởng. Điền form **Thiết lập ban đầu** gồm tên gia đình và số đoàn; app tạo đúng số ô để nhập tên đoàn. Lưu xong mới vào trang quản lý, với tên gia đình hiển thị ở góc trái. Nút **Mở Google Sheet** ở đầu trang mở bảng dữ liệu trong tab mới. Vào **Thiết lập** để cấp tài khoản hoặc duyệt đơn đăng ký. Có thể thêm thành viên ở mục **Thành viên**. Dữ liệu sẽ xuất hiện trong Sheet đã tạo. Khi sửa mã nguồn, tạo deployment version mới.

## Cấu trúc Sheet

Không đổi tên tab, tên cột hàng đầu hoặc ID đã được tạo. Có thể xem và chỉnh dữ liệu trực tiếp trong Sheet bằng tài khoản sở hữu, nhưng tránh xóa các ID và giữ cột `active` dưới dạng boolean `TRUE`/`FALSE`. Bảng `Users` chứa hash mật khẩu và salt, không chứa mật khẩu gốc. Khóa bí mật của hash nằm trong Script Properties, tách khỏi Sheet.

Nếu nâng cấp từ bản đã tạo Sheet trước khi có form đăng ký hoặc thiết lập ban đầu, cần thêm tab `RegistrationRequests` và `Settings` với đúng tiêu đề cột ở `Code.gs` trước khi triển khai mã mới. Với Sheet cũ đã có đoàn, thêm hàng `familyName` trong tab `Settings` để đánh dấu đã thiết lập; không chạy lại `setupApp` vì hàm này chỉ dùng một lần. Bản chưa triển khai nào thì chỉ cần chạy `setupApp` mới.

### Quyền mở Google Sheet trực tiếp

Quyền trong app và quyền chia sẻ Google Sheet là hai lớp riêng. Nút **Mở Google Sheet** chỉ hiện cho tài khoản Gia trưởng trong app, nhưng Google vẫn kiểm tra tài khoản Google đang mở trình duyệt. Chủ Sheet có thể mở; người khác cần được chủ Sheet chia sẻ qua nút **Share** trong Google Sheet. Đăng nhập app không tự cấp quyền mở Sheet.

Khuyến nghị chỉ giữ quyền chỉnh sửa Sheet cho tài khoản Google sở hữu Apps Script. Không chia sẻ toàn bộ Sheet cho các vai trò trong app: người được cấp quyền trực tiếp có thể xem dữ liệu nằm ngoài phạm vi app, kể cả tab `Users`, và quyền app không giới hạn được thao tác của họ trong Sheet. Gia trưởng, Thư ký, Thủ quỹ và các Đoàn trưởng vẫn dùng app để xem/sửa theo quyền đã cấp. Nếu cần chia sẻ một báo cáo trực tiếp trên Google Sheets, tạo một Sheet báo cáo riêng chỉ chứa dữ liệu được phép xem.

## Giới hạn hiện tại

- Có thể thêm và sửa hồ sơ thành viên theo quyền. Chưa có công cụ xóa thành viên, đoàn, giao dịch hoặc tài khoản trong giao diện; các thao tác này cần thực hiện cẩn thận trong Sheet.
- App chưa có quy trình khôi phục mật khẩu. Người quản trị có quyền sửa dữ liệu Apps Script có thể tạo lại tài khoản qua mã nguồn.
- Việc cấp quyền đăng nhập được kiểm tra trong Apps Script. Quyền truy cập trực tiếp vào Google Sheet do chủ Sheet kiểm soát riêng.
- Bản production cần chạy thử sau khi deploy trên tài khoản Google của bạn; hiện tại chỉ bản xem thử cục bộ đã được kiểm tra.

