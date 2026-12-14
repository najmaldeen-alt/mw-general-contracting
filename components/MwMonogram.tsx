export function MwMonogram({ size = 42 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" role="img" aria-label="شعار MW الهندسي" className="shrink-0">
      <path d="M7 48V15h8l9 20 8-20h8v33h-8V31l-8 17h-1L15 31v17H7Z" fill="none" stroke="#E2BC63" strokeWidth="3.2" strokeLinejoin="round"/>
      <path d="M31 48 43 15h8L39 48h-8Zm12 0 12-33h4L47 48h-4Z" fill="none" stroke="#F5F7FA" strokeWidth="2.5" strokeLinejoin="round"/>
      <path d="M5 55h54" stroke="#C89B3C" strokeWidth="2" strokeLinecap="round"/>
    </svg>
  );
}
