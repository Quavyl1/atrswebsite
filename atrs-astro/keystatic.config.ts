import { config, collection, fields } from '@keystatic/core';

export default config({
  storage: {
    kind: 'github',
    repo: { owner: 'Quavyl1', name: 'atrswebsite' },
    pathPrefix: 'atrs-astro',
  },
  ui: { brand: { name: 'ATRS Engineering' } },
  collections: {
    projects: collection({
      label: 'Projects',
      slugField: 'title',
      path: 'src/content/projects/*',
      format: { contentField: 'description' },
      schema: {
        title: fields.slug({ name: { label: 'Title' } }),
        heading: fields.text({ label: 'Case study heading (H1)', multiline: true }),
        client: fields.text({ label: 'Client' }),
        financier: fields.text({ label: 'Financier (optional)' }),
        leadConsultant: fields.text({ label: 'Lead consultant (optional)' }),
        role: fields.text({ label: 'ATRS role' }),
        period: fields.text({ label: 'Period' }),
        location: fields.text({ label: 'Location' }),
        country: fields.text({ label: 'Country' }),
        tags: fields.array(fields.text({ label: 'Tag' }), {
          label: 'Tags', itemLabel: p => p.value,
        }),
        filters: fields.multiselect({
          label: 'Listing filters',
          options: [
            { label: 'Traffic', value: 'traffic' },
            { label: 'Road Safety', value: 'safety' },
            { label: 'BRT', value: 'brt' },
            { label: 'TIA', value: 'tia' },
          ],
        }),
        summary: fields.text({ label: 'Card summary', multiline: true }),
        image: fields.text({ label: 'Image path (e.g. /assets/….jpg)' }),
        imageAlt: fields.text({ label: 'Image alt text' }),
        scope: fields.array(
          fields.object({
            title: fields.text({ label: 'Scope item' }),
            outcome: fields.text({ label: 'Outcome line', multiline: true }),
          }),
          { label: 'ATRS scope', itemLabel: p => p.fields.title.value },
        ),
        techQA: fields.array(
          fields.object({
            q: fields.text({ label: 'Technical question' }),
            a: fields.text({ label: 'Answer', multiline: true }),
          }),
          { label: 'Technical questions, answered', itemLabel: p => p.fields.q.value },
        ),
        keyPersonnel: fields.checkbox({ label: 'Key personnel experience (not an ATRS contract)' }),
        featured: fields.checkbox({ label: 'Featured on homepage' }),
        order: fields.integer({ label: 'Sort order', defaultValue: 99 }),
        description: fields.markdoc({ label: 'Project description' }),
      },
    }),
    articles: collection({
      label: 'Insights',
      slugField: 'title',
      path: 'src/content/articles/*',
      format: { contentField: 'body' },
      schema: {
        title: fields.slug({ name: { label: 'Title' } }),
        date: fields.date({ label: 'Publish date' }),
        topic: fields.select({
          label: 'Topic',
          options: [
            { label: 'Awareness', value: 'Awareness' },
            { label: 'Traffic', value: 'Traffic' },
            { label: 'Road Safety', value: 'Road Safety' },
            { label: 'Planning', value: 'Planning' },
          ],
          defaultValue: 'Traffic',
        }),
        excerpt: fields.text({ label: 'Card excerpt', multiline: true }),
        image: fields.text({ label: 'Image path (optional)' }),
        imageAlt: fields.text({ label: 'Image alt text' }),
        body: fields.markdoc({ label: 'Article body' }),
      },
    }),
  },
});
