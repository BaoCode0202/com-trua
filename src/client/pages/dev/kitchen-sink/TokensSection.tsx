import { cn } from '@client/lib/utils';
import { KitchenSection, Specimen } from './Section';

interface ColorToken {
  name: string;
  hex: string;
  use: string;
  /** Class nền của ô màu. Viết đủ chuỗi để Tailwind nhìn thấy. */
  swatch: string;
}

// Mã hex ở đây là giá trị MONG ĐỢI theo PLAN mục 14.2 và mockup; ô màu thì vẽ bằng token thật.
const COLORS: readonly ColorToken[] = [
  { name: 'paper', hex: '#F6EFE0', use: 'Nền giấy dó', swatch: 'bg-paper' },
  {
    name: 'paper-raised',
    hex: '#FFFBF2',
    use: 'Thẻ, header, input nổi',
    swatch: 'bg-paper-raised',
  },
  { name: 'paper-deep', hex: '#F1E6CF', use: 'Nút bớt, nút đang chờ', swatch: 'bg-paper-deep' },
  { name: 'ink', hex: '#23201C', use: 'Chữ chính, viền, bóng', swatch: 'bg-ink' },
  { name: 'ink-soft', hex: '#4A4136', use: 'Đoạn văn phụ', swatch: 'bg-ink-soft' },
  { name: 'ink-muted', hex: '#5E5446', use: 'Chú thích', swatch: 'bg-ink-muted' },
  { name: 'ink-faint', hex: '#8A7E6C', use: 'Viền gạch nút khoá', swatch: 'bg-ink-faint' },
  { name: 'son', hex: '#B8322A', use: 'Màu chính: CTA, giá, triện', swatch: 'bg-son' },
  { name: 'son-dark', hex: '#8E2A1F', use: 'Link, chữ đỏ trên nền sáng', swatch: 'bg-son-dark' },
  { name: 'nui', hex: '#2F6B5E', use: 'Thành công, "Mâm của bạn"', swatch: 'bg-nui' },
  { name: 'nui-dark', hex: '#1F4A40', use: 'Chữ trên nền xanh nhạt', swatch: 'bg-nui-dark' },
  { name: 'nui-mid', hex: '#6E9E8A', use: 'Núi gần', swatch: 'bg-nui-mid' },
  { name: 'nui-pale', hex: '#B9D1C2', use: 'Núi xa', swatch: 'bg-nui-pale' },
  { name: 'nui-bg', hex: '#E3EFE6', use: 'Nền trạng thái chờ', swatch: 'bg-nui-bg' },
  { name: 'lua', hex: '#E3A93B', use: 'Cảnh báo, gạch chân lượn sóng', swatch: 'bg-lua' },
  { name: 'lua-dark', hex: '#C98A1B', use: 'Bóng toast "Chú ý"', swatch: 'bg-lua-dark' },
  { name: 'lua-bg', hex: '#FBE7B5', use: 'Nền chip cảnh báo', swatch: 'bg-lua-bg' },
  { name: 'lua-ink', hex: '#5C3F04', use: 'Chữ chip cảnh báo', swatch: 'bg-lua-ink' },
  { name: 'men-lam', hex: '#2B5C8A', use: 'Hoa văn bát, toast thông tin', swatch: 'bg-men-lam' },
  { name: 'coi', hex: '#ECDBA9', use: 'Chiếu cói', swatch: 'bg-coi' },
  { name: 'coi-line', hex: '#D3B979', use: 'Sợi chiếu cói', swatch: 'bg-coi-line' },
  { name: 'danger-bg', hex: '#F6D9D3', use: 'Nền trạng thái lỗi', swatch: 'bg-danger-bg' },
  { name: 'danger-ink', hex: '#4A2A24', use: 'Chữ trong khung lỗi', swatch: 'bg-danger-ink' },
  { name: 'line-dash', hex: '#CDBD9C', use: 'Đường kẻ chấm, gạch', swatch: 'bg-line-dash' },
  { name: 'skeleton', hex: '#EADFC8', use: 'Khối skeleton', swatch: 'bg-skeleton' },
  { name: 'sky', hex: '#F3E6CC', use: 'Nền trời của tranh', swatch: 'bg-sky' },
];

const RADII = [
  { label: 'sm · 8', className: 'rounded-sm' },
  { label: 'md · 10', className: 'rounded-md' },
  { label: 'lg · 12', className: 'rounded-lg' },
  { label: 'xl · 14', className: 'rounded-xl' },
  { label: '2xl · 16', className: 'rounded-2xl' },
  { label: '3xl · 18', className: 'rounded-3xl' },
  { label: '4xl · 20', className: 'rounded-4xl' },
  { label: '5xl · 22', className: 'rounded-5xl' },
  { label: '6xl · 24', className: 'rounded-6xl' },
  { label: '7xl · 28', className: 'rounded-7xl' },
  { label: 'full', className: 'rounded-full' },
] as const;

const SHADOWS = [
  { label: 'sm · 2px', className: 'shadow-sm' },
  { label: 'md · 3px', className: 'shadow-md' },
  { label: 'lg · 4px', className: 'shadow-lg' },
  { label: 'xl · 5px', className: 'shadow-xl' },
  { label: '2xl · 6px', className: 'shadow-2xl' },
  { label: '3xl · 8px', className: 'shadow-3xl' },
  { label: 'lg + nui', className: 'shadow-lg shadow-nui' },
  { label: 'lg + men-lam', className: 'shadow-lg shadow-men-lam' },
  { label: 'lg + lua-dark', className: 'shadow-lg shadow-lua-dark' },
  { label: 'lg + son', className: 'shadow-lg shadow-son' },
  { label: '2xl + black/45', className: 'shadow-2xl shadow-black/45' },
] as const;

const BORDERS = [
  { label: '2px', className: 'border-2' },
  { label: '2.5px', className: 'border-[2.5px]' },
  { label: '3px · khung lớn', className: 'border-[3px]' },
  { label: '2px gạch · nút khoá', className: 'border-2 border-dashed border-ink-faint' },
] as const;

function ColorGrid() {
  return (
    <ul className="m-0 grid list-none grid-cols-2 gap-3 p-0 sm:grid-cols-3 lg:grid-cols-5">
      {COLORS.map((color) => (
        <li
          key={color.name}
          className="overflow-hidden rounded-xl border-2 border-ink bg-paper-raised shadow-sm"
        >
          <div className={cn('h-14 border-b-2 border-ink', color.swatch)} />
          <div className="flex flex-col gap-0.5 px-2.5 py-2 leading-tight">
            <span className="text-[13px] font-extrabold">{color.name}</span>
            <span className="text-xs text-ink-soft tabular-nums">{color.hex}</span>
            <span className="text-xs text-ink-muted">{color.use}</span>
          </div>
        </li>
      ))}
    </ul>
  );
}

function TypeSpecimens() {
  return (
    <div className="grid gap-5 lg:grid-cols-3">
      <Specimen label="Baloo 2 · tiêu đề · 700, 800">
        <span className="font-display text-(length:--type-hero) leading-none font-extrabold tracking-[-0.02em]">
          Trưa nay ăn gì đấy?
        </span>
        <span className="font-display text-[44px] leading-[1.05] font-extrabold">
          Mâm cơm hôm nay
        </span>
        <span className="font-display text-[23px] leading-[1.15] font-bold">
          Thịt rang cháy cạnh · 700
        </span>
      </Specimen>
      <Specimen label="Be Vietnam Pro · nội dung · 400, 600, 700, 800">
        <span className="text-[19px] leading-[1.6] text-ink-soft">
          Quán đã dọn sẵn 10 món rồi. Chọn trước 10 giờ nhé, cơm về tận văn phòng lúc 12:00.
        </span>
        <span>Nội dung 16px, mobile 15px · 400</span>
        <span className="font-semibold">Quét QR là xong, tự xác nhận · 600</span>
        <span className="font-bold">Mâm hôm nay · 700</span>
        <span className="font-extrabold text-son">40.000đ · 800</span>
      </Specimen>
      <Specimen label="Patrick Hand · chữ viết tay · 400">
        <span className="inline-block -rotate-3 self-start font-hand text-[34px] leading-none text-son">
          Cả nhà ơi,
        </span>
        <span className="font-hand text-2xl text-nui">hôm nay quán nấu</span>
        <span className="font-hand text-[30px]">Chúc cả nhà ngon miệng!</span>
      </Specimen>
    </div>
  );
}

function ShapeSamples() {
  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <Specimen label="Bo góc">
        <ul className="m-0 flex list-none flex-wrap gap-3 p-0">
          {RADII.map((radius) => (
            <li
              key={radius.label}
              className={cn(
                'flex h-16 w-[88px] items-center justify-center border-2 border-ink bg-paper-raised text-xs font-bold',
                radius.className,
              )}
            >
              {radius.label}
            </li>
          ))}
        </ul>
      </Specimen>
      <Specimen label="Bóng đổ khối">
        <ul className="m-0 flex list-none flex-wrap gap-x-5 gap-y-4 p-0 pr-2 pb-2">
          {SHADOWS.map((shadow) => (
            <li
              key={shadow.label}
              className={cn(
                'flex h-16 w-[104px] items-center justify-center rounded-xl border-2 border-ink bg-paper-raised px-1 text-center text-xs font-bold',
                shadow.className,
              )}
            >
              {shadow.label}
            </li>
          ))}
        </ul>
      </Specimen>
      <Specimen label="Viền mực">
        <ul className="m-0 flex list-none flex-wrap gap-3 p-0">
          {BORDERS.map((border) => (
            <li
              key={border.label}
              className={cn(
                'flex h-16 w-[120px] items-center justify-center rounded-xl border-ink bg-paper-raised px-1 text-center text-xs font-bold',
                border.className,
              )}
            >
              {border.label}
            </li>
          ))}
        </ul>
      </Specimen>
    </div>
  );
}

export function TokensSection() {
  return (
    <KitchenSection id="tokens" title="Token" reference="PLAN mục 14.2, 14.3">
      <Specimen label="Màu">
        <ColorGrid />
      </Specimen>
      <TypeSpecimens />
      <ShapeSamples />
    </KitchenSection>
  );
}
