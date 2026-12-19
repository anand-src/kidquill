import owlLaptop from '../assets/art/owl-laptop.webp'
import trophy from '../assets/art/trophy.webp'
import target from '../assets/art/target.webp'
import owlCelebration from '../assets/art/owl-celebration.webp'
import rocket from '../assets/art/rocket.webp'
import books from '../assets/art/books.webp'

export type IllustrationName = 'owl-laptop' | 'trophy' | 'target' | 'owl-celebration' | 'rocket' | 'books'

const sources: Record<IllustrationName, string> = {
  'owl-laptop': owlLaptop,
  trophy,
  target,
  'owl-celebration': owlCelebration,
  rocket,
  books,
}

/**
 * The approved Kidquill illustration set, cropped from the design sheet into
 * individual WebP assets. Decorative only: the art never carries meaning that
 * is not also in the surrounding text, so it is hidden from assistive tech.
 */
export function Illustration({ name, size = 120, className = '' }: {
  name: IllustrationName
  size?: number
  className?: string
}) {
  return <span className={`kq-illustration ${className}`} style={{ width: size, height: size }} aria-hidden="true">
    <img src={sources[name]} alt="" width={size} height={size} loading="lazy" decoding="async"
      fetchPriority={className === 'home-hero-art' ? 'high' : 'auto'} />
  </span>
}
