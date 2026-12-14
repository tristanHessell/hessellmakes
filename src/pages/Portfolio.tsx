import clsx from 'clsx';
import {
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type TouchEvent,
} from 'react';
import { useSeo } from '../hooks/useSeo';
import { siteRoutes } from '../siteRoutes';
import { useJsonLd } from '../hooks/useJsonLd';
import { InstagramReel } from '../components/InstagramReel';
import { ExternalLink } from '../components/ExternalLink';
import { soccerBalls } from '../data/soccerBalls';
import styles from './Portfolio.module.css';

// A swipe shorter than this, in pixels, is a tap or a scroll, not a swipe.
const SWIPE_THRESHOLD = 50;

const collections = [
  { category: 'custom', title: 'Custom' },
  { category: 'commission', title: 'Commissions + Collaborations' },
  { category: 'wwc27', title: 'WWC27 Concept Balls' },
  { category: 'can-it-ball', title: 'Can it Ball?' },
] as const;

export function Portfolio() {
  useSeo({
    noindex: !siteRoutes.portfolio.indexable,
    title: 'Portfolio',
    description:
      'Browse our hand-stitched custom soccer balls, each one made to order in our Perth, WA workshop.',
  });

  const [activeCategory, setActiveCategory] =
    useState<(typeof collections)[number]['category']>('custom');
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const selectedBall =
    selectedIndex === null ? null : soccerBalls[selectedIndex];

  const selectedBallJsonLd = useMemo(() => {
    if (!selectedBall) {
      return null;
    }

    return {
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: selectedBall.name,
      description: selectedBall.description,
      image: `${window.location.origin}${selectedBall.imageSrc}`,
      brand: { '@type': 'Brand', name: 'HessellMakes' },
    };
  }, [selectedBall]);
  useJsonLd(selectedBallJsonLd);

  function openBall(index: number) {
    setSelectedIndex(index);
    dialogRef.current?.showModal();
  }

  function closeDialog() {
    dialogRef.current?.close();
  }

  function handleTabKeyDown(
    event: KeyboardEvent<HTMLButtonElement>,
    category: (typeof collections)[number]['category'],
  ) {
    const currentIndex = collections.findIndex(
      (collection) => collection.category === category,
    );
    let nextIndex: number;

    if (event.key === 'ArrowRight') {
      nextIndex = (currentIndex + 1) % collections.length;
    } else if (event.key === 'ArrowLeft') {
      nextIndex = (currentIndex - 1 + collections.length) % collections.length;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = collections.length - 1;
    } else {
      return;
    }

    event.preventDefault();
    const nextCategory = collections[nextIndex].category;
    setActiveCategory(nextCategory);
    document.getElementById(`portfolio-tab-${nextCategory}`)?.focus();
  }

  function showPrevious() {
    setSelectedIndex(
      (index) => ((index ?? 0) - 1 + soccerBalls.length) % soccerBalls.length,
    );
  }

  function showNext() {
    setSelectedIndex((index) => ((index ?? 0) + 1) % soccerBalls.length);
  }

  function handleBackdropClick(event: MouseEvent<HTMLDialogElement>) {
    // A click that lands on the <dialog> element itself (rather than any of
    // its content) means the user clicked the backdrop, so close it.
    if (event.target === dialogRef.current) {
      closeDialog();
    }
  }

  function handleDialogKeyDown(event: KeyboardEvent<HTMLDialogElement>) {
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      showPrevious();
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      showNext();
    }
  }

  function handleTouchStart(event: TouchEvent<HTMLDialogElement>) {
    const touch = event.touches[0];
    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
  }

  function handleTouchEnd(event: TouchEvent<HTMLDialogElement>) {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    if (!start) {
      return;
    }

    const touch = event.changedTouches[0];
    const deltaX = touch.clientX - start.x;
    const deltaY = touch.clientY - start.y;

    // A swipe must move more in the X direction than in the Y direction,
    // so a vertical scroll does not also change the ball.
    if (
      Math.abs(deltaX) < SWIPE_THRESHOLD ||
      Math.abs(deltaX) <= Math.abs(deltaY)
    ) {
      return;
    }

    if (deltaX < 0) {
      showNext();
    } else {
      showPrevious();
    }
  }

  return (
    <div className={styles.page}>
      <div className={styles.intro}>
        <h1>Portfolio</h1>
        <p>
          Every ball is hand-stitched to order in Perth, Western Australia.
          Select a ball to see more about its finish and story.
        </p>
      </div>

      <div className={styles.tabs} role="tablist" aria-label="Portfolio">
        {collections.map(({ category, title }) => (
          <button
            key={category}
            id={`portfolio-tab-${category}`}
            type="button"
            className={styles.tab}
            role="tab"
            aria-controls={`portfolio-panel-${category}`}
            aria-selected={activeCategory === category}
            tabIndex={activeCategory === category ? 0 : -1}
            onClick={() => setActiveCategory(category)}
            onKeyDown={(event) => handleTabKeyDown(event, category)}
          >
            {title}
          </button>
        ))}
      </div>

      {collections.map(({ category }) => (
        <section
          key={category}
          id={`portfolio-panel-${category}`}
          role="tabpanel"
          aria-labelledby={`portfolio-tab-${category}`}
          hidden={activeCategory !== category}
        >
          {category === 'can-it-ball' ? (
            <section
              className={styles.collection}
              aria-labelledby="can-it-ball"
            >
              <h2 id="can-it-ball">Can it Ball?</h2>
              <p>A series testing out unique materials. Coming Soon!</p>
            </section>
          ) : (
            <ul className={styles.grid}>
              {soccerBalls.map((ball, index) =>
                ball.category === category ? (
                  <li key={ball.id}>
                    <button
                      type="button"
                      className={styles.card}
                      aria-label={ball.name}
                      onClick={() => openBall(index)}
                    >
                      <img
                        className={styles.cardImage}
                        src={ball.imageSrc}
                        alt=""
                      />
                    </button>
                  </li>
                ) : null,
              )}
            </ul>
          )}
        </section>
      ))}

      <dialog
        ref={dialogRef}
        className={styles.dialog}
        aria-labelledby="ball-dialog-title"
        onClose={() => setSelectedIndex(null)}
        onClick={handleBackdropClick}
        onKeyDown={handleDialogKeyDown}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        {selectedBall && (
          <div className={styles.dialogContent}>
            <button
              type="button"
              className={styles.dialogClose}
              onClick={closeDialog}
              aria-label="Close"
            >
              &times;
            </button>

            <button
              type="button"
              className={clsx(styles.dialogNav, styles.dialogPrev)}
              onClick={showPrevious}
              aria-label="Previous ball"
            >
              &lsaquo;
            </button>
            <button
              type="button"
              className={clsx(styles.dialogNav, styles.dialogNext)}
              onClick={showNext}
              aria-label="Next ball"
            >
              &rsaquo;
            </button>

            <h2 id="ball-dialog-title">{selectedBall.name}</h2>
            <p className={styles.completed}>
              Completed - {selectedBall.completed}
            </p>
            <p>{selectedBall.construction}</p>
            <p>{selectedBall.description}</p>
            {selectedBall.instagramUrl && (
              <>
                <ExternalLink
                  className={styles.instagramLink}
                  href={selectedBall.instagramUrl}
                  label="Watch on Instagram"
                />
                <InstagramReel
                  key={selectedBall.id}
                  className={styles.instagramVideo}
                  url={selectedBall.instagramUrl}
                  name={selectedBall.name}
                />
              </>
            )}
          </div>
        )}
      </dialog>
    </div>
  );
}
