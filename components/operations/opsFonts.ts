import { IBM_Plex_Mono } from 'next/font/google';

/** Keep tabular mono for IDs/amounts; UI fonts come from CRM Inter / Space Grotesk. */
const mono = IBM_Plex_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-ops-mono',
});

export const opsFontClass = mono.variable;
