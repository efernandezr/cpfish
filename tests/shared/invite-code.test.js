import { describe, it, expect } from 'vitest';
import { INVITE_ALPHABET, INVITE_LENGTH, newInviteCode, normalizeInviteCode, inviteLink } from '../../shared/invite-code.js';

describe('invite codes', () => {
  it('uses 31 characters without look-alikes and six places', () => {
    expect(INVITE_ALPHABET).toBe('ABCDEFGHJKMNPQRSTUVWXYZ23456789');
    expect(INVITE_ALPHABET).toHaveLength(31);
    expect(INVITE_LENGTH).toBe(6);
  });

  it('builds a code from the picks', () => {
    expect(newInviteCode(() => 0)).toBe('AAAAAA');
    expect(newInviteCode((n) => n - 1)).toBe('999999');
  });

  it('makes codes from the alphabet by default', () => {
    for (let i = 0; i < 200; i += 1) expect(newInviteCode()).toMatch(/^[ABCDEFGHJKMNPQRSTUVWXYZ2-9]{6}$/);
  });

  it('normalizes typed codes and refuses bad ones', () => {
    expect(normalizeInviteCode(' k7qm2p ')).toBe('K7QM2P');
    expect(normalizeInviteCode('K7QM2O')).toBeNull();
    expect(normalizeInviteCode('K7QM2')).toBeNull();
    expect(normalizeInviteCode(null)).toBeNull();
  });

  it('builds the link with one slash', () => {
    expect(inviteLink('https://a.b', 'K7QM2P')).toBe('https://a.b/?join=K7QM2P');
    expect(inviteLink('https://a.b/', 'K7QM2P')).toBe('https://a.b/?join=K7QM2P');
  });
});
