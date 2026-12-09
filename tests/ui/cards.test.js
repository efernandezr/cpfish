// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { showCard } from '../../src/ui/cards.js';

let root;

beforeEach(() => {
  root = document.createElement('div');
  document.body.append(root);
});

afterEach(() => root.remove());

const card = { title: 'Paused', lines: ['Line one', 'Line two'], button: 'Resume' };

describe('showCard', () => {
  it('shows the title, the lines and the button, and focuses the button', () => {
    showCard(root, card);
    expect(root.querySelector('.card__title').textContent).toBe('Paused');
    expect([...root.querySelectorAll('.card__body p')].map((p) => p.textContent)).toEqual(['Line one', 'Line two']);
    const button = root.querySelector('.card__button');
    expect(button.textContent).toBe('Resume');
    expect(document.activeElement).toBe(button);
  });

  it('labels the dialog with its title', () => {
    showCard(root, card);
    const dialog = root.querySelector('[role="dialog"]');
    const title = root.querySelector('.card__title');
    expect(dialog.getAttribute('aria-labelledby')).toBe(title.id);
  });

  it('resolves and removes itself when the button is pressed', async () => {
    const shown = showCard(root, card);
    root.querySelector('.card__button').click();
    await expect(shown).resolves.toBe('primary');
    expect(root.querySelector('.card-backdrop')).toBeNull();
  });

  it('resolves and removes itself on Escape when closeOnEscape is set', async () => {
    const shown = showCard(root, card, { closeOnEscape: true });
    document.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape' }));
    await expect(shown).resolves.toBe('primary');
    expect(root.querySelector('.card-backdrop')).toBeNull();
  });

  it('ignores Escape when closeOnEscape is not set', () => {
    showCard(root, card);
    document.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape' }));
    expect(root.querySelector('.card-backdrop')).not.toBeNull();
  });

  it('shows a second button when the card has one, and resolves "secondary" from it', async () => {
    const shown = showCard(root, { ...card, secondaryButton: 'Main menu' });
    const buttons = [...root.querySelectorAll('.card__button')];
    expect(buttons.map((button) => button.textContent)).toEqual(['Resume', 'Main menu']);
    expect(document.activeElement).toBe(buttons[0]);
    buttons[1].click();
    await expect(shown).resolves.toBe('secondary');
    expect(root.querySelector('.card-backdrop')).toBeNull();
  });

  it('shows a single button when the card has no second one', () => {
    showCard(root, card);
    expect(root.querySelectorAll('.card__button')).toHaveLength(1);
  });

  it('shows a figure between the title and the body, and lays the card out for it', () => {
    const figure = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    showCard(root, { ...card, figure });
    const dialog = root.querySelector('.card');
    expect(dialog.classList.contains('card--figure')).toBe(true);
    const order = [...dialog.children].map((child) => child.className);
    expect(order.slice(0, 3)).toEqual(['card__title', 'card__figure', 'card__body']);
    expect(root.querySelector('.card__figure').firstChild).toBe(figure);
  });

  it('renders no figure holder without a figure', () => {
    showCard(root, card);
    expect(root.querySelector('.card__figure')).toBeNull();
    expect(root.querySelector('.card').classList.contains('card--figure')).toBe(false);
  });

  it('puts a status node after the lines, and its owner can update it while the card is open', () => {
    const status = document.createElement('p');
    status.className = 'card__status';
    status.textContent = 'Sending your score to the board...';
    showCard(root, { ...card, status });
    const body = root.querySelector('.card__body');
    expect(body.lastElementChild).toBe(status);
    expect(body.querySelectorAll('p')).toHaveLength(3);
    status.textContent = 'Rank 3 on the board, your best score 6,450.';
    expect(root.querySelector('.card__status').textContent).toBe('Rank 3 on the board, your best score 6,450.');
  });
});

const buttonsCard = {
  title: 'Paused',
  lines: ['Line one'],
  buttons: [
    { id: 'resume', label: 'Resume' },
    { id: 'restart', label: 'Restart' },
    { id: 'menu', label: 'Main menu' },
  ],
};

describe('showCard with a buttons list', () => {
  it('renders the buttons in order and focuses the first', () => {
    showCard(root, buttonsCard);
    const buttons = [...root.querySelectorAll('.card__button')];
    expect(buttons.map((el) => el.textContent)).toEqual(['Resume', 'Restart', 'Main menu']);
    expect(document.activeElement).toBe(buttons[0]);
  });

  it('resolves with the id of whichever button is clicked, and removes the card', async () => {
    for (const [index, id] of ['resume', 'restart', 'menu'].entries()) {
      const shown = showCard(root, buttonsCard);
      const buttons = [...root.querySelectorAll('.card__button')];
      buttons[index].click();
      await expect(shown).resolves.toBe(id);
      expect(root.querySelector('.card-backdrop')).toBeNull();
    }
  });

  it('resolves with the first button id on Escape when closeOnEscape is set', async () => {
    const shown = showCard(root, buttonsCard, { closeOnEscape: true });
    document.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape' }));
    await expect(shown).resolves.toBe('resume');
    expect(root.querySelector('.card-backdrop')).toBeNull();
  });

  it('stops an Escape it consumes from reaching a window keydown listener, but lets other keys through', async () => {
    let windowKeydowns = 0;
    const onWindowKeydown = () => {
      windowKeydowns += 1;
    };
    window.addEventListener('keydown', onWindowKeydown);
    try {
      const shown = showCard(root, buttonsCard, { closeOnEscape: true });
      document.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', bubbles: true }));
      await expect(shown).resolves.toBe('resume');
      expect(windowKeydowns).toBe(0);
      document.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyH', bubbles: true }));
      expect(windowKeydowns).toBe(1);
    } finally {
      window.removeEventListener('keydown', onWindowKeydown);
    }
  });
});

describe('showCard with logos', () => {
  const logos = [
    { src: '/brand/gdm-logo.png', alt: 'GDM' },
    { src: '/brand/syngenta-logo-white.png', alt: 'Syngenta' },
  ];

  it('renders a footer with the images in order when the card has logos', () => {
    showCard(root, { ...card, logos });
    const footer = root.querySelector('.card__footer');
    expect(footer).not.toBeNull();
    const images = [...footer.querySelectorAll('.card__logo')];
    expect(images.map((img) => img.getAttribute('src'))).toEqual(logos.map((logo) => logo.src));
    expect(images.map((img) => img.getAttribute('alt'))).toEqual(logos.map((logo) => logo.alt));
  });

  it('renders no footer when the card has no logos', () => {
    showCard(root, card);
    expect(root.querySelector('.card__footer')).toBeNull();
  });
});

describe('showCard buttons that stay (Plan 4)', () => {
  it('runs onAction for a stay button and keeps the card, with the icon before the label', async () => {
    const holder = document.createElement('div');
    document.body.append(holder);
    const onAction = vi.fn();
    const shown = showCard(
      holder,
      { title: 'End', lines: [], buttons: [{ id: 'again', label: 'Play again' }, { id: 'share', label: 'Share', stay: true, icon: '<svg class="icon"></svg>' }] },
      { onAction },
    );
    const share = holder.querySelector('[data-id="share"]');
    expect(share.querySelector('svg.icon')).not.toBeNull();
    expect(share.textContent).toBe('Share');
    share.click();
    share.click();
    expect(onAction).toHaveBeenCalledTimes(2);
    expect(onAction).toHaveBeenCalledWith('share');
    expect(holder.querySelector('.card')).not.toBeNull();
    holder.querySelector('[data-id="again"]').click();
    await expect(shown).resolves.toBe('again');
    holder.remove();
  });
});
