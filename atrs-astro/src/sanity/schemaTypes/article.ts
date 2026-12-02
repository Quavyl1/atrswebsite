import { defineType, defineField } from 'sanity';

export const articleType = defineType({
  name: 'article',
  title: 'Insights & Articles',
  type: 'document',
  fields: [
    defineField({
      name: 'title',
      title: 'Article Title',
      type: 'string',
      description: 'Enter your article headline or choose inspiration from the service offerings / suggested titles below.',
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'slug',
      title: 'Slug (URL identifier)',
      type: 'slug',
      options: { source: 'title', maxLength: 96 },
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'featured',
      title: 'Pin as Featured Article',
      description: 'Pin this article to the top of the Insights page with a prominent "Pinned / Featured" badge.',
      type: 'boolean',
      initialValue: false,
    }),
    defineField({
      name: 'author',
      title: 'Author',
      type: 'reference',
      to: [{ type: 'author' }],
      description: 'Select an author profile, or leave empty to use the byline below.',
    }),
    defineField({
      name: 'authorName',
      title: 'Author Byline',
      type: 'string',
      initialValue: 'Eng. Derrick — ATRS Engineering',
      description: 'Displayed if an author profile is not selected.',
    }),
    defineField({
      name: 'date',
      title: 'Publication Date',
      type: 'date',
      options: { dateFormat: 'YYYY-MM-DD' },
      initialValue: () => new Date().toISOString().slice(0, 10),
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'topic',
      title: 'Pillar / Topic',
      type: 'string',
      options: {
        list: [
          { title: 'Awareness', value: 'Awareness' },
          { title: 'Traffic', value: 'Traffic' },
          { title: 'Road Safety', value: 'Road Safety' },
          { title: 'Planning', value: 'Planning' },
        ],
        layout: 'radio',
      },
      initialValue: 'Traffic',
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'serviceOffering',
      title: 'Related Service Offering',
      description: 'Choose which ATRS service capability this article highlights (summarized below).',
      type: 'string',
      options: {
        list: [
          {
            title: '1. Awareness & Behaviour Change — Campaigns, school programmes, driver training & road-user education',
            value: 'Awareness and Behaviour Change',
          },
          {
            title: '2. Traffic Impact Assessment (TIA) — Development access approvals, counts, capacity analysis & authority submissions',
            value: 'Traffic Impact Assessment (TIA)',
          },
          {
            title: '3. Traffic Engineering & Operations — Traffic studies, signal design, junction layouts & traffic management plans',
            value: 'Traffic Engineering and Operations',
          },
          {
            title: '4. Transport & Mobility Planning — BRT service planning, SUMP, travel demand forecasting & policy support',
            value: 'Transport and Mobility Planning',
          },
          {
            title: '5. Sustainable & Low-Emission Transport — E-bus feasibility, charging infrastructure, fleet transition & GHG assessment',
            value: 'Sustainable and Low-Emission Transport',
          },
          {
            title: '6. Road Safety Engineering — Road safety audits (stages 1-4), blackspot studies, safe-system design & countermeasures',
            value: 'Road Safety Engineering',
          },
          {
            title: '7. Data, Analytics & Advisory — Traffic counts, surveys, performance dashboards, CBA, HDM-4 & economic appraisal',
            value: 'Data, Analytics and Advisory',
          },
        ],
      },
    }),
    defineField({
      name: 'suggestedTitle',
      title: 'Suggested Headline Templates',
      description: 'Quick-pick headline inspiration based on common client queries.',
      type: 'string',
      options: {
        list: [
          { title: 'When does a development need a Traffic Impact Assessment (TIA)?', value: 'When does a development need a Traffic Impact Assessment (TIA)?' },
          { title: 'The Four Stages of a Road Safety Audit: What Each Phase Checks', value: 'The Four Stages of a Road Safety Audit: What Each Phase Checks' },
          { title: 'How Blackspot Studies Identify and Treat High-Collision Corridors', value: 'How Blackspot Studies Identify and Treat High-Collision Corridors' },
          { title: 'Planning Feasible Bus Rapid Transit (BRT) Corridors in African Cities', value: 'Planning Feasible Bus Rapid Transit (BRT) Corridors in African Cities' },
          { title: 'Electric Bus Fleet Transition: Feasibility, Energy Demand & Depot Sizing', value: 'Electric Bus Fleet Transition: Feasibility, Energy Demand & Depot Sizing' },
          { title: 'Video-Based Traffic Surveys: Why Auditable Data Protects Corridor Approvals', value: 'Video-Based Traffic Surveys: Why Auditable Data Protects Corridor Approvals' },
        ],
      },
    }),
    defineField({
      name: 'excerpt',
      title: 'Summary Excerpt',
      description: 'Short summary that appears on the card and in Google search previews.',
      type: 'text',
      rows: 3,
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'image',
      title: 'Cover Image',
      type: 'image',
      options: { hotspot: true },
      fields: [
        defineField({
          name: 'alt',
          title: 'Alternative Text',
          type: 'string',
          description: 'Descriptive alt text for SEO and screen readers.',
        }),
      ],
    }),
    defineField({
      name: 'body',
      title: 'Article Body',
      type: 'array',
      of: [
        {
          type: 'block',
          styles: [
            { title: 'Normal', value: 'normal' },
            { title: 'H2 (Section Header)', value: 'h2' },
            { title: 'H3 (Sub-header)', value: 'h3' },
            { title: 'Quote', value: 'blockquote' },
          ],
        },
        {
          type: 'image',
          options: { hotspot: true },
          fields: [
            { name: 'alt', type: 'string', title: 'Alt text' },
            { name: 'caption', type: 'string', title: 'Caption' },
          ],
        },
      ],
    }),
  ],
  preview: {
    select: {
      title: 'title',
      subtitle: 'topic',
      media: 'image',
      featured: 'featured',
    },
    prepare(selection) {
      const { title, subtitle, media, featured } = selection;
      return {
        title: `${featured ? '📌 ' : ''}${title}`,
        subtitle: `${subtitle || ''}${featured ? ' • Pinned' : ''}`,
        media,
      };
    },
  },
});
