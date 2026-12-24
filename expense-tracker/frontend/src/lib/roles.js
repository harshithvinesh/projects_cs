// Roles (F31), "Who are you?": they set up what an account sees first and lock nothing. None picked = everything.
export const ROLES = [
  { id: 'STUDENT', name: 'Student', line: 'Pocket money, hostel, canteen, saving for a laptop.' },
  { id: 'FREELANCER', name: 'Freelancer', line: 'Clients, sessions, invoices and TDS.' },
  { id: 'SALARIED', name: 'Salaried', line: 'One salary a month, then rent and bills.' },
  { id: 'INVESTOR', name: 'Investor', line: 'Shares, funds and gold, and what they made.' },
];

/** Whether these roles start with the freelancer features. */
export const forClients = (roles) => roles.length === 0 || roles.includes('FREELANCER');

/** Whether the Trades page is in the navigation. The Investor role is its switch. */
export const tradesVisible = (roles) => roles.length === 0 || roles.includes('INVESTOR');

/** Whether Clients shows: the switch in Settings if it was used, else the roles. */
export const clientsVisible = (roles, clientsOn) => clientsOn ?? forClients(roles);

/**
 * The Clients switch after a role change in the demo tab. Same as the server (auth.service.js), except that
 * the demo's own clients don't keep Clients on, so visitors can see what each role does.
 */
export const demoClientsOn = (before, after, clientsOn) => (forClients(after) && !forClients(before) ? null : clientsOn);
