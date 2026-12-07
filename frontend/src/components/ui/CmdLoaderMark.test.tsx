import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { ACTIVE_CMD_LOADER, CmdLoaderMark } from './CmdLoaderMark';

describe('CmdLoaderMark', () => {
  it('locks the app loader to sweep only', () => {
    expect(ACTIVE_CMD_LOADER).toBe('sweep');
    const { container } = render(<CmdLoaderMark />);
    const mark = container.querySelector('[data-variant="sweep"]');
    expect(mark).toBeTruthy();
    expect(container.querySelector('.cmd-loader-sweep')).toBeTruthy();
    expect(container.querySelector('.cmd-loader-ring')).toBeNull();
    expect(container.querySelector('.cmd-loader-signal')).toBeNull();
    expect(container.querySelector('.cmd-loader-live')).toBeNull();
    expect(container.querySelector('.cmd-loader-bracket')).toBeNull();
  });
});
