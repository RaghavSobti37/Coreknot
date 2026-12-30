import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import axios from 'axios';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { expect, it, vi } from 'vitest';
import ShowLogisticsPublicPage from './ShowLogisticsPublicPage';
import { LOGISTICS_LABELS } from './showLabels';

vi.mock('axios');

it('saves only the fields this person edited, so the other side is not overwritten', async () => {
  const [mine, theirs] = Object.keys(LOGISTICS_LABELS);
  const show = { title: 'Pune', fieldKeys: [mine, theirs], fields: { [mine]: '', [theirs]: '' } };
  axios.get.mockResolvedValue({ data: show });
  axios.post.mockResolvedValue({ data: { changed: 1, show: { ...show, fields: { [mine]: '6E 512', [theirs]: 'Filled by them' } } } });
  render(
    <MemoryRouter initialEntries={['/show-logistics/abc']}>
      <Routes><Route path="/show-logistics/:token" element={<ShowLogisticsPublicPage />} /></Routes>
    </MemoryRouter>,
  );

  fireEvent.change(await screen.findByLabelText('Your name'), { target: { value: 'Kabir' } });
  expect(screen.getByRole('button', { name: 'Save details' })).toBeDisabled();
  fireEvent.change(screen.getByLabelText(LOGISTICS_LABELS[mine]), { target: { value: '6E 512' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save details' }));

  await waitFor(() => expect(axios.post).toHaveBeenCalled());
  expect(axios.post.mock.calls[0][1].fields).toEqual({ [mine]: '6E 512' });
  await waitFor(() => expect(screen.getByLabelText(LOGISTICS_LABELS[theirs])).toHaveValue('Filled by them'));
});
