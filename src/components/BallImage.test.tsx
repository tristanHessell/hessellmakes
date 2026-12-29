import { render, screen } from '@testing-library/react';
import { expectNoA11yViolations } from '../testUtils/a11y';
import { BallImage } from './BallImage';

describe('BallImage', () => {
  it('shows the photo of the ball', () => {
    render(
      <BallImage
        imageUrl="/favicon.svg"
        alt="Mini Ball"
        size={80}
        className="x"
      />,
    );
    expect(screen.getByRole('img', { name: 'Mini Ball' })).toHaveAttribute(
      'src',
      '/favicon.svg',
    );
  });

  it('shows the logo when the ball has no photo', async () => {
    const { container } = render(
      <BallImage imageUrl={null} alt="Mini Ball" size={80} className="x" />,
    );
    expect(container.querySelector('svg')).toBeVisible();
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    await expectNoA11yViolations(container);
  });
});
