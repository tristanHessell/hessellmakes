import clsx from 'clsx';
import { Logo } from './Logo';
import styles from './BallImage.module.css';

interface BallImageProps {
  imageUrl: string | null | undefined;
  /** Leave empty when adjacent visible text already names the ball. */
  alt: string;
  size: number;
  className: string;
}

// Show the photo of a ball, or the logo when Square has no photo.
// The logo does not describe the ball, so assistive technology ignores it.
export function BallImage({ imageUrl, alt, size, className }: BallImageProps) {
  if (!imageUrl) {
    return (
      <div className={clsx(className, styles.placeholder)}>
        <Logo decorative className={styles.logo} />
      </div>
    );
  }
  return (
    <img
      src={imageUrl}
      alt={alt}
      width={size}
      height={size}
      loading="lazy"
      className={className}
    />
  );
}
