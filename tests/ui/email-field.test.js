// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { config } from '../../shared/config.js';
import { createEmailField } from '../../src/ui/email-field.js';

const domain = config.accounts.allowedDomains[0];
const type = (field, text) => {
  field.input.value = text;
  field.input.dispatchEvent(new Event('input'));
};

describe('createEmailField', () => {
  it('shows the fixed domain suffix beside the input', () => {
    const field = createEmailField({ id: 'e1', accounts: config.accounts });
    expect(field.element.querySelector('.email-field__suffix').textContent).toBe(`@${domain}`);
    expect(field.input.getAttribute('aria-describedby')).toBe('e1-suffix');
    expect(field.email()).toBe('');
  });

  it('drops everything from an @ on as the player types, and sends the full address', () => {
    const field = createEmailField({ id: 'e2', accounts: config.accounts });
    type(field, 'ana.silva@elsewhere.invalid');
    expect(field.input.value).toBe('ana.silva');
    expect(field.local()).toBe('ana.silva');
    expect(field.email()).toBe(`ana.silva@${domain}`);
  });

  it('starts from a full address and marks itself invalid', () => {
    const field = createEmailField({ id: 'e3', value: `priya.shah@${domain}`, accounts: config.accounts });
    expect(field.input.value).toBe('priya.shah');
    field.setInvalid(true);
    expect(field.element.classList.contains('is-invalid')).toBe(true);
    expect(field.input.getAttribute('aria-invalid')).toBe('true');
    field.setInvalid(false);
    expect(field.input.hasAttribute('aria-invalid')).toBe(false);
  });
});
