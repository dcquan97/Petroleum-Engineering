<script setup lang="ts">
import { canPublish } from '#shared/admin'

definePageMeta({ layout: 'admin', middleware: 'admin-auth' })
useSeoMeta({ title: 'Hướng dẫn sử dụng' })
const { identity } = useAdminApi()
const publishing = computed(() => canPublish(identity.value?.role))
const singleSite = useRuntimeConfig().public.adminSingleSite
const draftSteps = [
  { title: '1. Tạo bản nháp', instructions: 'Chọn Viết bài. Nhập tiêu đề, tóm tắt và nội dung tiếng Anh. Giữ slug gợi ý nếu phù hợp. Thêm nguồn chính thức và mô tả ảnh. Chọn Lưu bản nháp; chờ thông báo “Đã tạo bản nháp”.', image: '01-viet-bai', alt: 'Biểu mẫu Viết bài với tiêu đề, tóm tắt và nội dung mẫu bằng tiếng Anh.' },
  { title: '2. Mở và xem trước', instructions: 'Từ Nội dung, tìm theo tiêu đề và chọn Sửa. Màn hình báo “Đã mở nội dung”. Chọn Xem trước để kiểm tra bố cục, ảnh và liên kết. Lưu nháp không đưa bài lên website.', image: '03-xem-truoc', alt: 'Hộp xem trước riêng tư hiển thị bài viết mẫu.' },
  { title: '3. Sửa và lưu', instructions: 'Sửa nội dung, rồi chọn Lưu bản nháp. Khi thấy “Đã lưu bản nháp”, thay đổi đã được ghi. Nếu phiên khác đã sửa, sao chép phần đang nhập trước khi tải bản mới để đối chiếu.', image: '04-loi-luu', alt: 'Thông báo lỗi xung đột khi lưu; nội dung đang sửa vẫn xuất hiện trong biểu mẫu.' },
  { title: '4. Xóa bản nháp', instructions: 'Chỉ xóa mục chưa xuất bản. Mở bài, chọn Xóa bản nháp và xác nhận. Sau khi quay lại danh sách, kiểm tra thông báo “Đã xóa bản nháp khỏi danh sách”. Muốn ẩn bài đã đăng, dùng Gỡ xuất bản nếu có quyền.', image: '05-da-xoa-tren-dien-thoai', alt: 'Trên điện thoại, thông báo xác nhận xóa bản nháp vẫn hiện khi quay lại danh sách.' },
]
</script>

<template>
  <article class="max-w-3xl space-y-5">
    <h1 class="admin-heading">Hướng dẫn sử dụng</h1>
    <section class="admin-panel" aria-labelledby="bat-dau-tin-tuc">
      <h2 id="bat-dau-tin-tuc" class="text-xl font-semibold">Bắt đầu: đăng một tin bằng tiếng Anh</h2>
      <ol class="list-decimal space-y-2 pl-5">
        <li>Chọn <NuxtLink to="/admin/content/new" class="site-text-link">Viết bài</NuxtLink>. Chuẩn bị tiêu đề, tóm tắt, ngày diễn ra và đường dẫn tới nguồn của Khoa hoặc Trường.</li>
        <li>Chọn ảnh được phép sử dụng, thêm mô tả ảnh bằng tiếng Anh, rồi <strong>Lưu bản nháp</strong>. Soát tên riêng, đường dẫn và bố cục ở khung điện thoại trước khi gửi người phụ trách.</li>
        <li v-if="publishing">Khi nội dung và ảnh đã được duyệt, xuất bản ảnh được phép công khai rồi xuất bản bài. Mở mục Tin tức ở cửa sổ chưa đăng nhập để xác nhận bài và ảnh hiện đúng.</li>
        <li v-else>Gửi người có quyền xuất bản kiểm tra bản nháp và ảnh. Lưu bản nháp không đưa bài lên website.</li>
      </ol>
    </section>
    <nav aria-label="Mục lục hướng dẫn" class="flex flex-wrap gap-4">
      <a href="#phien" class="site-text-link inline-flex min-h-11 items-center">Đăng nhập và đăng xuất</a>
      <a href="#quan-ly-trang" class="site-text-link inline-flex min-h-11 items-center">Quản lý trang</a>
      <a href="#ban-nhap" class="site-text-link inline-flex min-h-11 items-center">Bản nháp và xem trước</a>
      <a href="#hoc-thuat" class="site-text-link inline-flex min-h-11 items-center">Học thuật và minh chứng</a>
      <a href="#xuat-ban" class="site-text-link inline-flex min-h-11 items-center">Xuất bản</a>
      <a v-if="identity?.role === 'site_admin'" href="#website" class="site-text-link inline-flex min-h-11 items-center">Website và menu</a>
      <a href="#thu-vien" class="site-text-link inline-flex min-h-11 items-center">Thư viện tệp</a>
      <a href="#phien-ban" class="site-text-link inline-flex min-h-11 items-center">Phiên bản</a>
    </nav>

    <section id="phien" class="admin-panel">
      <h2 class="text-xl font-semibold">Đăng nhập và đăng xuất</h2>
      <ol class="list-decimal space-y-2 pl-5">
        <li v-if="singleSite">Ở màn hình Đăng nhập, điền email và mật khẩu được cấp. Không cần nhập mã site.</li>
        <li v-else>Ở màn hình Đăng nhập, điền mã site, email và mật khẩu được cấp.</li>
        <li>Sau khi đăng nhập, kiểm tra site đang làm việc ngay dưới thanh điều hướng.</li>
        <li>Khi kết thúc, chọn <strong>Đăng xuất</strong> trên thanh điều hướng.</li>
      </ol>
    </section>

    <section id="quan-ly-trang" class="admin-panel">
      <h2 class="text-xl font-semibold">Quản lý 11 trang cố định</h2>
      <ol class="list-decimal space-y-2 pl-5">
        <li>Mở <NuxtLink to="/admin/pages" class="site-text-link">Quản lý trang</NuxtLink> và chọn tuyến. Nếu tuyến chưa có bản nháp, lần lưu đầu sẽ tạo bản nháp cho tuyến đó. Nếu bản nháp đã lưu trữ, chọn khôi phục trước.</li>
        <li>Sửa tiêu đề, mô tả và các đoạn văn bổ sung. Với trang chủ, có thể đổi nhãn và ảnh PNG ở đầu trang, sửa tối đa ba nút và sáu thẻ năng lực, rồi sắp xếp hoặc ẩn các khối bên dưới. Khi khối chỉ số được bật, xếp hạng và mốc thành lập hiển thị trạng thái cần xác minh.</li>
        <li>Chuyển giữa bản đang chỉnh sửa và bản đã xuất bản, rồi đổi kích thước xem trước. Khi chưa có bản xuất bản, chế độ đó hiển thị nội dung mặc định. Các liên kết trong khung xem trước được vô hiệu hóa. Có thể xem trước ảnh PNG riêng tư của site sau khi chọn ảnh và nhập văn bản thay thế. Hãy xuất bản ảnh trong thư viện trước khi xuất bản trang.</li>
        <li>Lưu bản nháp để có thể tải lại và tiếp tục sửa. Nếu có xung đột phiên bản, đối chiếu thay đổi đang nhập rồi chọn tải lại bản đã lưu.</li>
        <li>Nếu cần hoàn tác, chọn một mục trong <strong>Lịch sử phiên bản</strong> và khôi phục vào bản nháp.</li>
        <li v-if="publishing">Sau khi kiểm tra bản nháp đã lưu, chọn <strong>Xuất bản</strong>. Thao tác này đưa bản nháp hiện tại lên website, kể cả bản nháp vừa được khôi phục từ lịch sử.</li>
      </ol>
    </section>

    <section id="ban-nhap" class="admin-panel">
      <h2 class="text-xl font-semibold">Tạo, chỉnh sửa và xem trước</h2>
      <p class="mt-2">Ảnh bên dưới chụp trên giao diện thử nghiệm, dùng dữ liệu minh họa.</p>
      <ol class="mt-4 list-none space-y-6 p-0">
        <li v-for="step in draftSteps" :key="step.image" class="space-y-2">
          <h3 class="font-semibold">{{ step.title }}</h3>
          <p>{{ step.instructions }}</p>
          <figure class="m-0">
            <a :href="`/admin-guide/${step.image}.webp`" class="site-text-link block" target="_blank" rel="noopener">
              <img :src="`/admin-guide/${step.image}.webp`" :alt="step.alt" loading="lazy" decoding="async"
                class="max-h-[32rem] max-w-full rounded-lg border object-contain">
              <span class="sr-only">Mở ảnh minh họa ở thẻ mới</span>
            </a>
          </figure>
        </li>
      </ol>
    </section>

    <section id="hoc-thuat" class="admin-panel">
      <h2 class="text-xl font-semibold">Học thuật và minh chứng</h2>
      <ol class="list-decimal space-y-2 pl-5">
        <li>Vào <NuxtLink to="/admin/content?scope=academic" class="site-text-link">Học thuật</NuxtLink>, chọn <strong>Tạo bản nháp</strong> và chọn hồ sơ giảng viên, thông tin chương trình, hướng nghiên cứu, công bố hoặc chỉ số tác động.</li>
        <li>Nhập thông tin có thể kiểm chứng, tên nguồn và URL HTTPS. Chỉ ghi tên, học hàm, DOI hoặc đơn vị khi đã đối chiếu nguồn; với chỉ số tác động, ghi rõ giá trị, đơn vị và kỳ báo cáo. Không nhập số liệu xếp hạng chưa xác minh.</li>
        <li>Lưu, chọn <strong>Xem trước</strong> để kiểm tra và chọn <strong>Gửi duyệt</strong>. Hồ sơ chờ duyệt chưa công khai.</li>
        <template v-if="publishing">
          <li>Mở hồ sơ chờ duyệt, đối chiếu nguồn, chọn <strong>Duyệt minh chứng</strong> hoặc <strong>Trả về bản nháp</strong>. Hệ thống ghi người và thời điểm duyệt.</li>
          <li>Sau khi duyệt, chọn <strong>Xuất bản</strong> hoặc <strong>Xuất bản lại</strong>. Kiểm tra mục People, Programme, Research hoặc Impact trên website.</li>
        </template>
        <li v-else>Chuyển hồ sơ cho người xuất bản hoặc quản trị viên site để đối chiếu minh chứng và xuất bản.</li>
        <li>Sửa nội dung, nguồn hoặc khôi phục một bản nháp khác sẽ cần duyệt lại. Bản công khai trước đó giữ nguyên cho đến khi xuất bản lại hoặc gỡ.</li>
      </ol>
    </section>

    <section id="xuat-ban" class="admin-panel">
      <h2 class="text-xl font-semibold">Xuất bản và gỡ xuất bản</h2>
      <ol v-if="publishing" class="list-decimal space-y-2 pl-5">
        <li>Lưu bản nháp, chọn <strong>Xem trước</strong>, rồi đối chiếu nội dung và nguồn trước khi duyệt.</li>
        <li>Chọn <strong>Xuất bản</strong> hoặc <strong>Xuất bản lại</strong> và xác nhận. Kiểm tra trang công khai khi kênh nội dung đã được bật cho site.</li>
        <li>Chọn <strong>Gỡ xuất bản</strong> và xác nhận để thu hồi bản công khai. Bản nháp tiếp tục chỉnh sửa được.</li>
      </ol>
      <p v-else>Bạn có thể lưu và xem trước bản nháp. Sau khi rà soát, chuyển nội dung cho người xuất bản hoặc quản trị viên site thực hiện duyệt, xuất bản hoặc gỡ xuất bản.</p>
    </section>

    <section id="phien-ban" class="admin-panel">
      <h2 class="text-xl font-semibold">Xem và khôi phục phiên bản</h2>
      <ol class="list-decimal space-y-2 pl-5">
        <li>Mở một mục, chọn <strong>Lịch sử phiên bản</strong> và mở phiên bản cần xem.</li>
        <li>Chọn <strong>Khôi phục vào bản nháp</strong> và xác nhận. Nếu có bản công khai, việc khôi phục giữ nguyên bản công khai cho đến lần xuất bản tiếp theo.</li>
      </ol>
    </section>

    <section v-if="identity?.role === 'site_admin'" id="website" class="admin-panel">
      <h2 class="text-xl font-semibold">Website và menu</h2>
      <ol class="list-decimal space-y-2 pl-5">
        <li>Vào <NuxtLink to="/admin/website" class="site-text-link">Website và menu</NuxtLink> để đổi tên website, mô tả SEO trang chủ, banner và liên hệ đã duyệt.</li>
        <li>Chọn logo/banner từ thư viện PNG của site. Mô tả banner bằng chữ hiển thị hoặc văn bản thay thế, rồi xuất bản ảnh trong thư viện trước khi xuất bản cài đặt.</li>
        <li>Chọn <strong>Tạo menu riêng</strong>, thêm nhãn và tuyến công khai hoặc URL HTTPS. Dùng <strong>Lên</strong>, <strong>Xuống</strong> và ô <strong>Hiện mục</strong> để sắp thứ tự và ẩn mục.</li>
        <li>Chọn một trong 11 tuyến và chuyển giữa cài đặt đang chỉnh sửa và cài đặt đã xuất bản. Nội dung của tuyến lấy từ bản đã xuất bản hoặc nội dung mặc định. Để xem trước thay đổi văn bản của tuyến, mở <strong>Quản lý trang</strong>.</li>
        <li>Lưu bản nháp, rà lại URL và ảnh, chọn <strong>Xuất bản cài đặt</strong>, rồi kiểm tra website công khai. Có thể chọn <strong>Dùng menu mặc định</strong> rồi xuất bản lại.</li>
        <li>Nếu gặp xung đột phiên bản, đối chiếu thay đổi đang nhập rồi chọn <strong>Tải lại bản đã lưu</strong>.</li>
      </ol>
    </section>

    <section id="thu-vien" class="admin-panel">
      <h2 class="text-xl font-semibold">Thư viện tệp</h2>
      <ol class="list-decimal space-y-2 pl-5">
        <li>Vào <NuxtLink to="/admin/media" class="site-text-link">Thư viện tệp</NuxtLink>. Nhập nhãn và tải PNG, JPEG, WebP tĩnh hoặc PDF tối đa 2 MiB. JPEG/WebP được chuyển thành PNG với cạnh dài tối đa 800 px; kiểm tra lại chiều ảnh sau khi tải.</li>
        <li>Tệp mới luôn riêng tư. Dùng <strong>Tải xuống trong quản trị</strong> để kiểm tra. PDF chỉ lưu và tải xuống riêng tư.</li>
        <li v-if="publishing">Chỉ chọn <strong>Xuất bản ảnh</strong> cho PNG đã được phép công khai. Dùng <strong>Gỡ ảnh công khai</strong> để thu hồi ảnh trên website.</li>
        <li v-else>Chuyển yêu cầu công khai ảnh cho người xuất bản hoặc quản trị viên site.</li>
      </ol>
    </section>

    <section class="admin-panel">
      <h2 class="text-xl font-semibold">Tính năng đang chờ</h2>
      <p>Giữ tệp JPEG/WebP gốc, phiên bản ảnh, PDF công khai, đính kèm PDF vào bài, xóa tệp khỏi bộ lưu trữ, mô-đun đối tác, quản lý tài khoản và vai trò, dịch nội dung và gửi biểu mẫu liên hệ chưa có trong màn hình quản trị này.</p>
    </section>
  </article>
</template>
