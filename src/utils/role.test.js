import { roleLabel } from './role';

test('shows Admin for admin accounts', () => {
  expect(roleLabel('ADMIN')).toBe('Admin');
  expect(roleLabel('admin')).toBe('Admin');
});

test('shows Employee for employees and unknown roles', () => {
  expect(roleLabel('EMPLOYEE')).toBe('Employee');
  expect(roleLabel(undefined)).toBe('Employee');
  expect(roleLabel('')).toBe('Employee');
});
