import { render, screen } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import NotFound from './notfound';
import GuestRoute from '../components/guestroute';

test('an unknown address shows Page not found with a way back', () => {
  render(<MemoryRouter initialEntries={['/nope-404']}><Routes><Route path="*" element={<NotFound />} /></Routes></MemoryRouter>);
  expect(screen.getByText('Page not found')).toBeInTheDocument();
  expect(screen.getByText(/no page at \/nope-404/)).toBeInTheDocument();
  expect(screen.getByRole('link', { name: /Go to Dashboard/ })).toHaveAttribute('href', '/dashboard');
});

const loginRoutes = () => render(
  <MemoryRouter initialEntries={['/login']}>
    <Routes>
      <Route path="/login" element={<GuestRoute><p>Login form</p></GuestRoute>} />
      <Route path="/dashboard" element={<p>Dashboard</p>} />
    </Routes>
  </MemoryRouter>,
);

test('/login while logged in goes to the Dashboard', () => {
  localStorage.setItem('accessToken', 'tok');
  loginRoutes();
  expect(screen.getByText('Dashboard')).toBeInTheDocument();
  localStorage.clear();
});

test('/login while logged out shows the login form', () => {
  localStorage.clear();
  loginRoutes();
  expect(screen.getByText('Login form')).toBeInTheDocument();
});
