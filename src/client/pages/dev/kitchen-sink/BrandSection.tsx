import { BatMenLam } from '@client/components/brand/BatMenLam';
import { BrandMark, BrandWordmark } from '@client/components/brand/BrandLogo';
import { CoiPattern, type CoiVariant } from '@client/components/brand/CoiPattern';
import { GoogleMark } from '@client/components/brand/GoogleMark';
import { MamIcon } from '@client/components/brand/MamIcon';
import { BOWL_TOPPINGS } from '@client/components/brand/palette';
import { Seal } from '@client/components/brand/Seal';
import { SongNuoc } from '@client/components/brand/SongNuoc';
import { ThuyenCom } from '@client/components/brand/ThuyenCom';
import { ThuyenNan } from '@client/components/brand/ThuyenNan';
import { TranhTrangAn } from '@client/components/brand/TranhTrangAn';
import { Icon } from '@client/components/ui/icon';
import { KitchenSection, Specimen } from './Section';

const COI_VARIANTS: readonly CoiVariant[] = ['red', 'green', 'blue', 'faded'];

// Tên món mẫu của mockup NinhBinh, theo đúng thứ tự màu thức ăn.
const SAMPLE_DISHES = [
  'Thịt rang cháy cạnh',
  'Cá kho riềng',
  'Gà rang gừng',
  'Đậu phụ sốt cà chua',
  'Nem rán',
  'Sườn xào chua ngọt',
  'Trứng đúc thịt',
  'Cơm cháy sốt tim cật',
  'Cơm rang dưa bò',
  'Dê núi xào sả ớt',
] as const;

function PatternSamples() {
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <Specimen label="CoiPattern · red, green, blue, faded">
        <ul className="m-0 grid list-none grid-cols-2 gap-3 p-0 sm:grid-cols-4">
          {COI_VARIANTS.map((variant) => (
            <li
              key={variant}
              className="relative h-[120px] overflow-hidden rounded-4xl border-[2.5px] border-ink shadow-xl"
            >
              <CoiPattern variant={variant} />
            </li>
          ))}
        </ul>
      </Specimen>
      <Specimen label="SongNuoc · md, sm, lật ngược, trên giấy nổi">
        <div className="flex flex-col gap-3 rounded-4xl border-[2.5px] border-ink bg-paper p-4">
          <SongNuoc />
          <SongNuoc size="sm" />
          <div className="bg-nui pt-3">
            <SongNuoc flipped />
          </div>
          <div className="bg-paper-raised">
            <SongNuoc base="raised" />
          </div>
        </div>
      </Specimen>
    </div>
  );
}

function BowlSamples() {
  return (
    <Specimen label="BatMenLam · 10 màu thức ăn, bản bốc khói, bản trơn">
      <ul className="m-0 grid list-none grid-cols-3 gap-3 p-0 sm:grid-cols-6 lg:grid-cols-12">
        {BOWL_TOPPINGS.map((topping, index) => (
          <li
            key={topping}
            className="relative flex h-[104px] items-center justify-center overflow-hidden rounded-3xl border-2 border-ink"
          >
            <CoiPattern variant={COI_VARIANTS[index % 3]} size="sm" />
            <BatMenLam
              topping={topping}
              label={`Minh họa bát cơm men lam: ${SAMPLE_DISHES[index]}`}
              className="relative w-[84px]"
            />
          </li>
        ))}
        <li className="relative flex h-[104px] items-center justify-center overflow-hidden rounded-3xl border-2 border-ink bg-paper-raised">
          <BatMenLam steaming className="w-[84px]" />
        </li>
        <li className="relative flex h-[104px] items-center justify-center overflow-hidden rounded-3xl border-2 border-ink bg-paper-raised">
          <BatMenLam steaming detail="plain" className="w-[84px]" />
        </li>
      </ul>
    </Specimen>
  );
}

function SealSamples() {
  return (
    <Specimen label="Seal · dấu triện">
      <div className="flex flex-wrap items-center gap-x-7 gap-y-5 py-2">
        <Seal className="px-5 pt-3 pb-2.5">
          <span className="text-[11.5px] font-extrabold tracking-[0.2em] uppercase">
            Chốt mâm sau
          </span>
          <span className="font-display text-5xl leading-[1.05] font-extrabold tabular-nums">
            01:24
          </span>
          <span className="text-[13px] font-bold">giờ · phút</span>
        </Seal>
        <Seal className="px-5 pt-3 pb-2.5">
          <span className="text-[11.5px] font-extrabold tracking-[0.2em] uppercase">Hôm nay</span>
          <span className="font-display text-[34px] leading-[1.15] font-extrabold">
            Đã chốt mâm
          </span>
          <span className="font-hand text-[19px]">hẹn mai nhé!</span>
        </Seal>
        <Seal
          rotate={-7}
          shadow="md"
          className="size-20 rounded-md font-display text-[17px] leading-none font-extrabold"
        >
          <span>TRÀNG</span>
          <span>AN</span>
        </Seal>
        <Seal
          tone="nui"
          rotate={-3}
          className="flex-row gap-2.5 py-2 pr-[18px] pl-2.5 font-display text-xl font-extrabold tracking-[0.04em] [--seal-gap:4px]"
        >
          <Icon name="check" strokeWidth={2.8} className="size-[26px]" />
          ĐÃ NHẬN TIỀN
        </Seal>
        <Seal
          rotate={-10}
          shadow="md"
          className="rounded-sm px-4 py-2 font-display text-[22px] font-extrabold tracking-[0.04em] [--seal-gap:4px]"
        >
          HẾT MẤT RỒI
        </Seal>
      </div>
    </Specimen>
  );
}

function MarkSamples() {
  return (
    <Specimen label="Logo, icon mâm, chữ G của Google, thuyền nan">
      <div className="flex flex-wrap items-center gap-x-8 gap-y-4">
        <span className="flex items-center gap-3.5">
          <BrandMark />
          <BrandWordmark />
        </span>
        <MamIcon className="text-ink" />
        <span className="flex size-11 items-center justify-center rounded-lg border-2 border-ink bg-white">
          <GoogleMark />
        </span>
        <ThuyenNan />
      </div>
    </Specimen>
  );
}

export function BrandSection() {
  return (
    <KitchenSection
      id="brand"
      title="Thành phần trang trí"
      reference="NinhBinh, ThanhCong, TaiTrang"
    >
      <PatternSamples />
      <BowlSamples />
      <div className="grid items-start gap-x-10 gap-y-8 lg:grid-cols-2">
        <Specimen label="TranhTrangAn">
          <TranhTrangAn className="max-w-[540px] pr-3 pb-5" />
        </Specimen>
        <Specimen label="ThuyenCom">
          <ThuyenCom className="max-w-[520px] pr-3 pb-3" />
        </Specimen>
      </div>
      <SealSamples />
      <MarkSamples />
    </KitchenSection>
  );
}
