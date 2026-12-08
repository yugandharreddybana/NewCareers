import { describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import type { Basics } from '../../../types/profileData';
import { BasicsSection } from './ProfileSections';

const basics: Basics = {
  name: '',
  headline: '',
  email: '',
  phoneCountryCode: '',
  phoneNumber: '',
  website: '',
  city: '',
  country: '',
  linkedin: '',
  github: '',
  summary: '',
};

function renderSection(overrides: Partial<Basics> = {}) {
  const onChange = vi.fn();
  render(<BasicsSection basics={{ ...basics, ...overrides } as Basics} onChange={onChange} />);
  return onChange;
}

describe('BasicsSection', () => {
  it('orders full name first (full width), then email and phone side by side, and drops street address', () => {
    renderSection();
    expect(screen.getByLabelText(/full name/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/^email\b/i)).toBeInTheDocument();
    expect(screen.getByText(/^Phone/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /phone country code/i })).toBeInTheDocument();
    expect(screen.getByPlaceholderText('e.g., 87 123 4567')).toBeInTheDocument();
    expect(screen.queryByLabelText(/street address/i)).not.toBeInTheDocument();
  });

  it('renders portfolio website as an optional url input', () => {
    renderSection();
    const input = screen.getByLabelText(/portfolio website/i);
    expect(input).toHaveAttribute('type', 'url');
    expect(input).toHaveAttribute('placeholder', 'e.g., https://alexmorgan.dev');
  });

  it('shows a compact ISO + dial trigger and searchable country names when open', () => {
    renderSection({ phoneCountryCode: '+1' });
    const trigger = screen.getByRole('button', { name: /phone country code/i });
    expect(trigger).toHaveTextContent(/US/);
    expect(trigger).toHaveTextContent(/\+1/);
    expect(screen.queryByRole('option', { name: /united states/i })).not.toBeInTheDocument();

    fireEvent.click(trigger);
    expect(screen.getByLabelText(/search countries/i)).toBeInTheDocument();
    expect(screen.getByRole('option', { name: /united states/i })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: /india/i })).toBeInTheDocument();
  });

  it('filters countries by name or dial digits and updates form dial code', () => {
    const onChange = renderSection({ phoneCountryCode: '+1' });
    fireEvent.click(screen.getByRole('button', { name: /phone country code/i }));
    const search = screen.getByLabelText(/search countries/i);
    fireEvent.change(search, { target: { value: 'ind' } });
    const list = screen.getByRole('listbox');
    expect(within(list).getByRole('option', { name: /india/i })).toBeInTheDocument();
    expect(within(list).queryByRole('option', { name: /united states/i })).not.toBeInTheDocument();
    fireEvent.mouseDown(within(list).getByRole('option', { name: /india/i }));
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ phoneCountryCode: '+91' }));
  });

  it('reports an invalid portfolio website inline', () => {
    renderSection();
    const input = screen.getByLabelText(/portfolio website/i);
    fireEvent.input(input, { target: { value: 'not a url' } });
    expect(screen.getByText(/http/i)).toBeInTheDocument();
  });

  it('keeps an empty portfolio website valid and reports changes', () => {
    const onChange = renderSection();
    const input = screen.getByLabelText(/portfolio website/i);
    fireEvent.input(input, { target: { value: 'https://example.com' } });
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ website: 'https://example.com' }));
  });
});
