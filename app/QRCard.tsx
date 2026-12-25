import { QRCodeSVG } from "qrcode.react";
import type { ReactNode } from "react";

export default function QRCard({
  value,
  title,
  children,
  identity = false,
}: {
  value: string;
  title: string;
  children?: ReactNode;
  identity?: boolean;
}) {
  const code = (
    <QRCodeSVG
      value={value}
      title={title}
      role="img"
      aria-label={title}
      level="M"
      marginSize={4}
      fgColor="#101b39"
      size={identity ? 156 : 240}
      className={identity ? "identityQR" : "qr"}
    />
  );
  if (identity) return code;
  return (
    <div className="qrStage">
      <svg
        className="qrWaves"
        aria-hidden="true"
        viewBox="0 0 440 290"
        preserveAspectRatio="none"
      >
        {Array.from({ length: 28 }, (_, i) => (
          <path
            key={i}
            d={`M-20 ${60 + i * 6} C100 ${-94 + i * 16} 330 ${388 - i * 15} 460 ${90 + i * 5}`}
          />
        ))}
      </svg>
      {code}
      {children}
    </div>
  );
}
