import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as authApi from '../lib/authApi';
import { ChangePasswordSection } from './ChangePasswordSection';

describe('ChangePasswordSection (customer-web)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it('validates confirmation mismatch and calls changePassword', async () => {
    const changeSpy = vi
      .spyOn(authApi, 'changePassword')
      .mockResolvedValueOnce(undefined);

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    render(
      <QueryClientProvider client={queryClient}>
        <ChangePasswordSection />
      </QueryClientProvider>,
    );

    fireEvent.change(screen.getByLabelText('Current password'), {
      target: { value: 'OldPass123!' },
    });
    fireEvent.change(screen.getByLabelText('New password'), {
      target: { value: 'NewPass123!' },
    });
    fireEvent.change(screen.getByLabelText('Confirm new password'), {
      target: { value: 'Wrong123!' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Update password' }));

    expect(
      await screen.findByText('New passwords do not match'),
    ).toBeInTheDocument();
    expect(changeSpy).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText('Confirm new password'), {
      target: { value: 'NewPass123!' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Update password' }));

    await waitFor(() => {
      expect(changeSpy).toHaveBeenCalledWith({
        currentPassword: 'OldPass123!',
        newPassword: 'NewPass123!',
      });
    });
    expect(await screen.findByText('Password updated.')).toBeInTheDocument();
  });
});
