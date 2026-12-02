import { createClient } from '@sanity/client';

export const sanityClient = createClient({
  projectId: 'j1m62ej1',
  dataset: 'production',
  useCdn: false,
  apiVersion: '2023-05-03',
});
