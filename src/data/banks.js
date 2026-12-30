export const ETHIOPIAN_BANKS = [
  { name: 'Abay Bank S.C', logo: '/banks/abay-bank.png' },
  { name: 'Addis Bank S.C', logo: '/banks/addis-bank.png' },
  { name: 'Ahadu Bank S.C', logo: '/banks/ahadu-bank.png' },
  { name: 'Amhara Bank S.C', logo: '/banks/amhara-bank.png' },
  { name: 'Anbesa Bank', logo: '/banks/anbesa-bank.png' },
  { name: 'Awash Bank S.C', logo: '/banks/awash-bank.png' },
  { name: 'Bank of Abyssinia', logo: '/banks/bank-of-abyssinia.png' },
  { name: 'Berhan Bank S.C', logo: '/banks/berhan-bank.png' },
  { name: 'Bunna Bank S.C', logo: '/banks/bunna-bank.png' },
  { name: 'CBE', logo: '/banks/cbe.png' },
  { name: 'COOP', logo: '/banks/coop.png' },
  { name: 'Dashen Bank S.C', logo: '/banks/dashen-bank.png' },
  { name: 'Enat Bank S.C', logo: '/banks/enat-bank.png' },
  { name: 'Gadaa Bank S.C', logo: '/banks/gadaa-bank.png' },
  { name: 'Global Bank S.C', logo: '/banks/global-bank.png' },
  { name: 'Goh Betoch Bank S.C', logo: '/banks/goh-betoch-bank.png' },
  { name: 'Hibret Bank S.C', logo: '/banks/hibret-bank.png' },
  { name: 'Hijra Bank S.C', logo: '/banks/hijra-bank.png' },
  { name: 'Nib International Bank S.C', logo: '/banks/nib-bank.png' },
  { name: 'Omo Bank S.C', logo: '/banks/omo-bank.png' },
  { name: 'Oromia Bank S.C', logo: '/banks/oromia-bank.png' },
  { name: 'Rammis Bank S.C', logo: '/banks/rammis-bank.png' },
  { name: 'Shabelle Bank S.C', logo: '/banks/shabelle-bank.png' },
  { name: 'Sidama Bank S.C', logo: '/banks/sidama-bank.png' },
  { name: 'Siinqee Bank S.C', logo: '/banks/siinqee-bank.png' },
  { name: 'Siket Bank S.C', logo: '/banks/siket-bank.png' },
  { name: 'Tsedey Bank S.C', logo: '/banks/tsedey-bank.png' },
  { name: 'Tsehay Bank S.C', logo: '/banks/tsehay-bank.png' },
  { name: 'Wegagen Bank S.C', logo: '/banks/wegagen-bank.png' },
  { name: 'ZamZam Bank S.C', logo: '/banks/zamzam-bank.png' },
  { name: 'Zemen Bank S.C', logo: '/banks/zemen-bank.png' },
];

export function getBankByName(name) {
  const target = String(name || '').trim().toLowerCase();
  return (
    ETHIOPIAN_BANKS.find((b) => b.name.toLowerCase() === target) ||
    ETHIOPIAN_BANKS[0]
  );
}

export function getBankLogoCandidates(bankObj) {
  const base = (bankObj?.logo || '/banks/abay-bank.png').split('/').pop() || 'abay-bank.png';
  const list = [
    `/banks/${base}`,
    `/banks/%20${base}`,
    `/public/banks/${base}`,
    `banks/${base}`,
  ];
  if (base === 'cbe.png') list.push('/banks/CBE.png');
  if (base === 'coop.png') list.push('/banks/COOP.png');
  if (base === 'awash-bank.png') list.push('/awash-bank.png');
  return list;
}
