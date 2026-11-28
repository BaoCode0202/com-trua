import { ART } from './palette';

/** Bản 1280×170 của TaiTrang, kéo giãn theo chiều ngang. */
function WideRange() {
  return (
    <svg
      viewBox="0 0 1280 170"
      preserveAspectRatio="none"
      aria-hidden="true"
      className="hidden h-[170px] w-full @xl:block"
    >
      <path
        d="M0 170V96C40 30 70 26 96 88C120 18 160 14 184 82C210 44 236 40 258 92C290 24 330 18 356 86C380 52 404 48 424 94C452 28 492 22 516 88C540 46 566 42 588 92C620 22 660 16 686 84C712 42 738 38 760 92C792 26 832 20 856 88C880 50 906 46 926 94C956 24 996 18 1020 86C1046 44 1072 40 1094 92C1126 26 1166 20 1190 88C1214 54 1240 50 1280 92V170Z"
        fill={ART.nuiPale}
        stroke={ART.ink}
        strokeWidth="1.6"
      />
      <path
        d="M0 170V124C50 80 80 76 110 116C150 72 190 68 220 116C260 86 300 82 330 120C380 74 420 70 450 116C490 84 530 80 560 118C610 72 650 68 680 116C720 86 760 82 790 120C840 76 880 72 910 116C950 86 990 82 1020 118C1070 74 1110 70 1140 116C1180 90 1230 86 1280 118V170Z"
        fill={ART.nuiMid}
        stroke={ART.ink}
        strokeWidth="1.8"
      />
      <rect x="0" y="138" width="1280" height="32" fill={ART.water} />
      <path d="M0 138H1280" stroke={ART.ink} strokeWidth="1.8" />
    </svg>
  );
}

/** Bản 390×130 của TaiTrangMobile: ít ngọn núi hơn để không bị bóp dẹt trên màn hẹp. */
function NarrowRange() {
  return (
    <svg
      viewBox="0 0 390 130"
      preserveAspectRatio="none"
      aria-hidden="true"
      className="block h-[130px] w-full @xl:hidden"
    >
      <path
        d="M0 130V70C14 22 34 18 46 58C58 14 84 10 96 54C110 30 126 26 138 60C152 16 176 12 190 56C204 34 220 30 232 62C246 20 272 16 286 58C298 36 318 32 330 62C344 40 364 36 390 56V130Z"
        fill={ART.nuiPale}
        stroke={ART.ink}
        strokeWidth="1.4"
      />
      <path
        d="M0 130V92C20 62 40 58 58 84C76 52 102 50 120 84C138 64 156 60 172 88C192 56 220 54 238 86C256 68 276 64 292 90C310 60 336 58 354 88C368 76 380 72 390 80V130Z"
        fill={ART.nuiMid}
        stroke={ART.ink}
        strokeWidth="1.6"
      />
      <rect x="0" y="104" width="390" height="26" fill={ART.water} />
      <path d="M0 104H390" stroke={ART.ink} strokeWidth="1.6" />
    </svg>
  );
}

/**
 * Dải núi đá vôi soi bóng xuống sông ở chân màn chờ (TaiTrang, TaiTrangMobile). Chỉ để trang trí.
 * Chọn bản rộng hay hẹp theo bề rộng khối `@container` bao ngoài.
 */
export function NuiSong() {
  return (
    <>
      <NarrowRange />
      <WideRange />
    </>
  );
}
