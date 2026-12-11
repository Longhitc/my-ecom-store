import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Hướng Dẫn Đặt Hàng | Đẹp Và Xinh Shop',
  description:
    'Hướng dẫn chi tiết từng bước chọn sản phẩm, áp dụng khuyến mãi, điền địa chỉ và hoàn tất đơn hàng nhanh chóng, dễ hiểu cho khách hàng mới.',
};

// Link ảnh minh họa từng bước:
const STEP_01_IMAGE_URL = 'https://res.cloudinary.com/dpsejpp2/image/upload/v1796958190/GuideOrder1.png';
const STEP_02_IMAGE_URL = 'https://res.cloudinary.com/dpsejpp2/image/upload/v1796960195/Gemini_Generated_Image_3calal3calal3cal.png';
const STEP_03_IMAGE_URL = 'https://res.cloudinary.com/dpsejpp2/image/upload/v1796960195/Gemini_Generated_Image_3calal3calal3cal.png';
const STEP_04_IMAGE_URL = 'https://res.cloudinary.com/dpsejpp2/image/upload/v1796961186/Gemini_Generated_Image_a93buga93buga93b.png';

interface StepItem {
  number: string;
  title: string;
  description: string;
  imageUrl?: string;
  imageAlt?: string;
  afterImageDescription?: string;
  tip: string;
}

const STEPS: StepItem[] = [
  {
    number: '01',
    title: 'Tìm và chọn sản phẩm',
    description:
      'Vào mục Trang Chủ hoặc Tìm Kiếm để xem sản phẩm theo danh mục hoặc gõ tên sản phẩm cần mua.',
    imageUrl: STEP_01_IMAGE_URL,
    imageAlt: 'Minh họa tìm kiếm sản phẩm theo danh mục hoặc gõ tên sản phẩm cần mua',
    afterImageDescription:
      'Bấm vào sản phẩm để xem chi tiết mô tả, hình ảnh và giá bán.',
    tip: 'Dùng thanh tìm kiếm hoặc cây danh mục để lọc nhanh sản phẩm mong muốn mà không cần cuộn lâu.',
  },
  {
    number: '02',
    title: 'Chọn phân loại & thêm vào giỏ hàng',
    description:
      'Nếu sản phẩm có nhiều phân loại (màu sắc, mẫu mã, dung tích, kích thước...), hãy chọn đúng phân loại bạn cần rồi bấm nút Thêm vào giỏ hàng.',
    imageUrl: STEP_02_IMAGE_URL,
    imageAlt: 'Minh họa chọn phân loại, số lượng và bấm Thêm vào giỏ hàng',
    tip: 'Kiểm tra kỹ phân loại trước khi bấm mua để tránh nhầm lẫn khi shop đóng gói giao hàng.',
  },
  {
    number: '03',
    title: 'Kiểm tra giỏ hàng & mã/chương trình ưu đãi',
    description:
      'Mở biểu tượng Giỏ Hàng ở góc trên để kiểm tra lại tên sản phẩm, phân loại, số lượng và các chương trình khuyến mãi đang áp dụng tự động hoặc mã ưu đãi (nếu có).',
    imageUrl: STEP_03_IMAGE_URL,
    imageAlt: 'Minh họa kiểm tra giỏ hàng, phân loại, số lượng và đặt hàng',
    tip: 'Có thể tăng/giảm số lượng hoặc xóa bớt sản phẩm ngay trong giỏ hàng trước khi sang bước thanh toán.',
  },
  {
    number: '04',
    title: 'Điền thông tin nhận hàng & xác nhận đặt đơn',
    description:
      'Nhập đầy đủ Họ tên, Số điện thoại đang liên lạc được và Địa chỉ nhận hàng chi tiết (số nhà, đường, phường/xã, quận/huyện, tỉnh/thành). Rà soát lại tổng tiền rồi bấm Xác nhận đặt hàng.',
    imageUrl: STEP_04_IMAGE_URL,
    imageAlt: 'Minh họa chọn địa chỉ nhận hàng đã lưu hoặc thêm địa chỉ mới và xác nhận đặt hàng',
    tip: 'Ghi rõ số nhà, hẻm/ngõ hoặc mốc dễ tìm để shipper giao nhanh và không bị trễ hẹn.',
  },
];

const FAQS = [
  {
    q: 'Chưa từng mua hàng online trên web thì làm sao đặt nhanh nhất?',
    a: 'Bạn chỉ cần làm theo đúng 4 bước từ trên xuống: chọn sản phẩm -> chọn phân loại -> kiểm tra giỏ hàng -> điền tên, số điện thoại và địa chỉ nhận hàng rồi bấm đặt đơn.',
  },
  {
    q: 'Chọn nhầm phân loại hoặc muốn đổi địa chỉ sau khi đặt thì sao?',
    a: 'Nếu cần sửa thông tin nhận hàng, đổi phân loại hoặc hủy/điều chỉnh đơn, hãy liên hệ ngay với shop qua kênh hỗ trợ/chat trên web và cung cấp số điện thoại hoặc mã đơn hàng để shop hỗ trợ kịp trước khi đóng gói.',
  },
  {
    q: 'Khuyến mãi tính như thế nào?',
    a: 'Các chương trình khuyến mãi đang hoạt động (nếu có) sẽ hiển thị và tính toán theo điều kiện của từng đợt ưu đãi ngay trong quá trình đặt hàng để bạn thấy rõ mức giá cuối cùng trước khi chốt đơn.',
  },
  {
    q: 'Đặt xong có cần tạo tài khoản không?',
    a: 'Bạn vẫn có thể thao tác đặt hàng trực tiếp theo hướng dẫn trên màn hình; nếu có đăng nhập tài khoản thì việc quản lý thông tin cá nhân và theo dõi đơn hàng sẽ thuận tiện hơn cho các lần mua sau.',
  },
];

export default function OrderGuidePage() {
  return (
    <div className="mx-auto max-w-4xl px-3 py-4 text-neutral-900 dark:text-neutral-100 sm:px-6 sm:py-6">
      {/* Banner đầu trang gọn gàng */}
      <section className="rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm dark:border-neutral-800 dark:bg-neutral-900 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <span className="inline-block rounded-full bg-amber-500/15 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
              Hướng dẫn mua sắm
            </span>
            <h1 className="mt-2 text-lg font-bold tracking-tight sm:text-2xl">
              Hướng Dẫn Đặt Hàng Dễ Hiểu Trong 4 Bước
            </h1>
            <p className="mt-1 text-xs leading-relaxed text-neutral-600 dark:text-neutral-400 sm:text-sm">
              Dành cho khách hàng lần đầu đặt hàng trên web — thao tác đơn giản, rõ ràng, không lo sót bước.
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap gap-2">
            <Link
              href="/search"
              className="rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-500"
            >
              Xem sản phẩm
            </Link>
            <Link
              href="/"
              className="rounded-xl border border-neutral-300 bg-neutral-50 px-3.5 py-2 text-xs font-semibold text-neutral-800 transition-colors hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-200 dark:hover:bg-neutral-700"
            >
              Về trang chủ
            </Link>
          </div>
        </div>
      </section>

      {/* 4 bước đặt hàng */}
      <section className="mt-4 grid grid-cols-1 gap-3 sm:mt-5 sm:grid-cols-2">
        {STEPS.map((step) => (
          <article
            key={step.number}
            className="flex flex-col justify-between rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm transition-colors hover:border-emerald-500/50 dark:border-neutral-800 dark:bg-neutral-900"
          >
            <div>
              <div className="flex items-center gap-2.5">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 font-mono text-xs font-bold text-emerald-600 dark:text-emerald-400">
                  {step.number}
                </span>
                <h2 className="text-sm font-bold text-neutral-900 dark:text-white sm:text-base">
                  {step.title}
                </h2>
              </div>

              <p className="mt-2.5 text-xs leading-relaxed text-neutral-600 dark:text-neutral-300 sm:text-[13px]">
                {step.description}
              </p>

              {step.imageUrl && (
                <div className="my-2.5 overflow-hidden rounded-xl border border-neutral-200 bg-neutral-50 dark:border-neutral-800 dark:bg-neutral-950">
                  <img
                    src={step.imageUrl}
                    alt={step.imageAlt || step.title}
                    className="h-auto w-full object-contain"
                    loading="lazy"
                  />
                </div>
              )}

              {step.afterImageDescription && (
                <p className="mt-2 text-xs leading-relaxed text-neutral-600 dark:text-neutral-300 sm:text-[13px]">
                  {step.afterImageDescription}
                </p>
              )}
            </div>

            <div className="mt-3 rounded-xl border border-amber-500/20 bg-amber-500/10 px-3 py-2 text-[11px] leading-snug text-amber-800 dark:text-amber-300">
              <strong className="font-semibold">Mẹo nhỏ:</strong> {step.tip}
            </div>
          </article>
        ))}
      </section>

      {/* Lưu ý quan trọng trước khi chốt đơn */}
      <section className="mt-4 rounded-2xl border border-emerald-500/25 bg-emerald-500/5 p-4 dark:bg-emerald-500/10 sm:mt-5 sm:p-5">
        <h2 className="text-sm font-bold text-emerald-700 dark:text-emerald-400 sm:text-base">
          Lưu ý để đơn hàng được xử lý nhanh nhất
        </h2>
        <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-neutral-700 dark:text-neutral-300 sm:text-[13px]">
          <li>• Kiểm tra đúng số điện thoại và giữ máy khi đơn hàng được giao tới.</li>
          <li>• Ghi chi tiết địa chỉ (số nhà, tên đường, phường/xã, quận/huyện, tỉnh/thành) để tránh giao nhầm hoặc chậm trễ.</li>
          <li>• Rà soát kỹ tên sản phẩm, phân loại và số lượng trước khi bấm xác nhận đặt hàng.</li>
        </ul>
      </section>

      {/* Câu hỏi thường gặp */}
      <section className="mt-4 rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm dark:border-neutral-800 dark:bg-neutral-900 sm:mt-5 sm:p-6">
        <h2 className="text-sm font-bold text-neutral-900 dark:text-white sm:text-base">
          Câu Hỏi Thường Gặp
        </h2>
        <div className="mt-3 divide-y divide-neutral-200 dark:divide-neutral-800">
          {FAQS.map((item) => (
            <div key={item.q} className="py-3 first:pt-0 last:pb-0">
              <h3 className="text-xs font-bold text-neutral-900 dark:text-white sm:text-sm">
                {item.q}
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-neutral-600 dark:text-neutral-400 sm:text-[13px]">
                {item.a}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}