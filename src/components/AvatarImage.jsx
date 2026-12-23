import Image from 'next/image';

const OPTIMIZED_HOSTS = new Set(['lh3.googleusercontent.com', 'yt3.googleusercontent.com', 'yt3.ggpht.com']);

/** Avatar image that uses the Next.js optimizer when the host is known. */
export function AvatarImage({ src, alt = '', size = 32, className }) {
  let optimized = false;
  try {
    optimized = OPTIMIZED_HOSTS.has(new URL(src).hostname);
  } catch {}
  return (
    <Image
      src={src}
      alt={alt}
      width={size}
      height={size}
      className={className ? `${className} u-65e6135` : 'u-65e6135'}
      unoptimized={!optimized}
      referrerPolicy="no-referrer"
      style={{ '--avatar-size': typeof size === 'number' ? `${size}px` : size }}
    />
  );
}

export default AvatarImage;
