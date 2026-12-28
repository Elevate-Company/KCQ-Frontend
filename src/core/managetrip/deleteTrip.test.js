import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import axios from 'axios';
import ManageTripCard from './managetripcard';

jest.mock('axios', () => ({ delete: jest.fn() }));
jest.mock('react-toastify', () => ({ toast: { success: jest.fn(), error: jest.fn() } }));

const trip = {
  id: 7, origin: 'Bokok', destination: 'Ormoc', available_seats: 20, ferry_boat: { slug: 'kcq-express-1' },
  departure_time: '2027-01-05T08:00:00+08:00', arrival_time: '2027-01-05T12:00:00+08:00',
};

const openAndDelete = (onDeleted) => {
  render(<MemoryRouter><table><tbody>
    <ManageTripCard trip={trip} tripStatus="upcoming" onDeleted={onDeleted} />
  </tbody></table></MemoryRouter>);
  fireEvent.click(screen.getByRole('button', { name: /Delete trip #7/ }));
  fireEvent.change(screen.getByLabelText('Reason for deletion'), { target: { value: 'Wrong date' } });
  fireEvent.click(screen.getByRole('button', { name: 'Delete trip' }));
};

test('a trip with sales is not deleted and the dialog says why', async () => {
  const onDeleted = jest.fn();
  axios.delete.mockRejectedValue({ response: { status: 400, data: {
    detail: "This trip can't be deleted because it has 2 tickets. Deleting it would erase them." } } });
  openAndDelete(onDeleted);
  expect(await screen.findByRole('alert')).toHaveTextContent('has 2 tickets');
  expect(onDeleted).not.toHaveBeenCalled();
});

test('an empty trip is deleted and removed from the list', async () => {
  const onDeleted = jest.fn();
  axios.delete.mockResolvedValue({ status: 204 });
  openAndDelete(onDeleted);
  await waitFor(() => expect(onDeleted).toHaveBeenCalledWith(7));
  expect(axios.delete.mock.calls[0][1].data).toEqual({ reason: 'Wrong date' });
});
