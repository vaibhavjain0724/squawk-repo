export default function BrandMark({ className = "brand-mark" }) {
  return (
    <svg className={className} viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <path d="M7 16h18" />
      <path d="M16 7v18" />
      <path d="M10.3 10.3l11.4 11.4" />
      <path d="M21.7 10.3L10.3 21.7" />
    </svg>
  );
}
