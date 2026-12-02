import { createClient } from '@sanity/client';

export const sanityClient = createClient({
  projectId: 'oot573zw7',
  dataset: 'production',
  useCdn: false,
  apiVersion: '2023-05-03',
});
