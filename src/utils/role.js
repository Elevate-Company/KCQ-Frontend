// Turns the account's role from /api/accounts/my-account/ ("ADMIN" or "EMPLOYEE") into the label staff see.
export function roleLabel(role) {
  return String(role || '').toUpperCase() === 'ADMIN' ? 'Admin' : 'Employee';
}
