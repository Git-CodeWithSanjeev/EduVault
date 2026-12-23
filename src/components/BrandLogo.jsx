import Image from 'next/image';

/** Optimized brand logo with a light and a dark variant. */
export function BrandLogo({ className = 'brand-logo-img', height = 32 }) {
  const width = Math.round(height * (817 / 226));
  return (
    <span className="brand-logo u-cfd301b">
      <Image
        src="/logo.webp"
        alt="EduVault"
        width={width}
        height={height}
        className={`${className} brand-logo-light`}
        preload
      />
      <Image
        src="/logo-dark.webp"
        alt=""
        aria-hidden="true"
        width={width}
        height={height}
        className={`${className} brand-logo-dark`}
      />
    </span>
  );
}

export default BrandLogo;
