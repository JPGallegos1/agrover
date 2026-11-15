import { siteEn, siteEs } from './site-messages';
import { missionEn, missionEs } from './mission-messages';

export const en = {
  site: siteEn,
  mission: missionEn,
  common: {
    language: 'Language',
    notFound: 'Page not found',
    returnHome: 'Return home',
  },
  landing: {
    title: 'Agrover · Crop monitoring with ground rovers',
    description:
      'Agrover expands agronomists’ monitoring capacity with T.A.T.U. ground rovers, georeferenced visual evidence and assistance from RoVertito.',
  },
  dashboard: {
    title: 'Agrover · Dashboard',
    description: 'Review simulated Agrover mission runs, scenarios and rover records.',
    heading: 'Dashboard',
  },
  notFound: {
    title: 'Page not found · Agrover',
    description: 'This Agrover page could not be found. Return to the home page.',
  },
};

// Keep exactly the same shape as English; identifiers and records never belong here.
type Messages = { [K in keyof typeof en]: { [M in keyof (typeof en)[K]]: string } };

export const es: Messages = {
  site: siteEs,
  mission: missionEs,
  common: {
    language: 'Idioma',
    notFound: 'Página no encontrada',
    returnHome: 'Volver al inicio',
  },
  landing: {
    title: 'Agrover · Monitoreo de cultivos con rovers terrestres',
    description:
      'Agrover amplía la capacidad de monitoreo del ingeniero agrónomo con rovers terrestres T.A.T.U., evidencia visual georreferenciada y la asistencia de RoVertito.',
  },
  dashboard: {
    title: 'Agrover · Panel',
    description: 'Revisá ejecuciones simuladas de Agrover, escenarios y registros de los rovers.',
    heading: 'Panel',
  },
  notFound: {
    title: 'Página no encontrada · Agrover',
    description: 'No se encontró esta página de Agrover. Volvé al inicio.',
  },
};

export const resources = {
  en: { translation: en },
  es: { translation: es },
};
