import type { Role } from '../lib/types';

/** Avatar colour class per role. */
export const roleDot = (r: Role) => ({ owner: 'd-bill', supervisor: 'd-receipt', accountant: 'd-payment', client: 'd-receipt' })[r];
