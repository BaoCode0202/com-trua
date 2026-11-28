import { ART } from './palette';

/** Chân trang: dải núi rồi nền xanh núi với lời chúc (footer của NinhBinh). */
export function NuiFooter() {
  return (
    <footer className="relative">
      <svg
        viewBox="0 0 1280 90"
        preserveAspectRatio="none"
        aria-hidden="true"
        className="block h-[90px] w-full"
      >
        <path
          d="M0 90V60C40 10 70 8 96 56C120 4 160 0 184 52C210 20 236 18 258 58C290 6 330 2 356 54C380 26 404 24 424 60C452 12 492 8 516 56C540 22 566 20 588 58C620 4 660 0 686 52C712 18 738 16 760 58C792 10 832 6 856 56C880 24 906 22 926 60C956 8 996 4 1020 54C1046 20 1072 18 1094 58C1126 10 1166 6 1190 56C1214 26 1240 24 1280 58V90Z"
          fill={ART.nuiMid}
        />
        <path
          d="M0 90V74C50 40 80 38 110 70C150 34 190 30 220 70C260 44 300 42 330 74C380 36 420 34 450 70C490 42 530 40 560 72C610 34 650 32 680 70C720 44 760 42 790 74C840 38 880 34 910 70C950 44 990 42 1020 72C1070 36 1110 34 1140 70C1180 46 1230 44 1280 72V90Z"
          fill={ART.nui}
        />
      </svg>
      <div className="bg-nui text-paper-raised">
        <div className="mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-3 px-4 pt-2 pb-[30px] sm:px-6">
          <span className="font-hand text-[30px] leading-tight">Chúc cả nhà ngon miệng!</span>
          <span className="text-[15px]">
            Cần gì cứ nhắn kênh <strong>#com-trua</strong> trên Discord nhé.
          </span>
        </div>
      </div>
    </footer>
  );
}
