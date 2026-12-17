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
      title: 'Pin as Featured Article (Pins to Top)',
      description: 'Pin this article to the top of the Insights page with a prominent gold "📌 Pinned" badge.',
      type: 'boolean',
      initialValue: false,
    }),
    defineField({
      name: 'author',
      title: 'Author Profile',
      description: 'Select any author from your team, or click "+ Create new" to add a new author profile.',
      type: 'reference',
      to: [{ type: 'author' }],
    }),
    defineField({
      name: 'authorName',
      title: 'Custom Author Byline (optional)',
      type: 'string',
      description: 'Use this if you prefer to type an author name directly (e.g. "Eng. Jane Doe", "ATRS Editorial Team") instead of creating an author profile above.',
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
      title: 'Topic / Service Offering',
      description: 'Choose which ATRS service offering this publication represents.',
      type: 'string',
      options: {
        list: [
          { title: '1. Transport Planning and Engineering', value: 'Transport Planning and Engineering' },
          { title: '2. Awareness and Behaviour Change', value: 'Awareness and Behaviour Change' },
          { title: '3. Traffic Impact Assessment (TIA)', value: 'Traffic Impact Assessment' },
          { title: '4. Traffic Engineering and Operations', value: 'Traffic Engineering and Operations' },
          { title: '5. Transport and Mobility Planning', value: 'Transport and Mobility Planning' },
          { title: '6. Sustainable and Low-Emission Transport', value: 'Sustainable and Low-Emission Transport' },
          { title: '7. Road Safety Engineering', value: 'Road Safety Engineering' },
          { title: '8. Data, Analytics and Advisory', value: 'Data, Analytics and Advisory' },
        ],
      },
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'serviceOffering',
      title: 'Related Service Offering (Full Title)',
      description: 'Full name of the associated ATRS service line.',
      type: 'string',
    }),
    defineField({
      name: 'imageDescription',
      title: 'Recommended Cover Photo Description / Prompt',
      description: 'AI-generated specification of what photo or visual to upload for this publication.',
      type: 'text',
      rows: 2,
    }),
    defineField({
      name: 'targetAudience',
      title: 'Target Audience',
      type: 'string',
    }),
    defineField({
      name: 'geographicFocus',
      title: 'Geographic Focus',
      type: 'string',
    }),
    defineField({
      name: 'pubType',
      title: 'Publication Type',
      type: 'string',
    }),
    defineField({
      name: 'primaryKeyword',
      title: 'Primary Keyword',
      type: 'string',
    }),
    defineField({
      name: 'secondaryKeywords',
      title: 'Secondary Keywords',
      type: 'array',
      of: [{ type: 'string' }],
    }),
    defineField({
      name: 'searchIntent',
      title: 'Search Intent Classification',
      type: 'string',
    }),
    defineField({
      name: 'seoTitle',
      title: 'SEO Meta Title Override',
      type: 'string',
    }),
    defineField({
      name: 'metaDescription',
      title: 'SEO Meta Description Override',
      type: 'text',
      rows: 2,
    }),
    defineField({
      name: 'faqItems',
      title: 'AI-Generated FAQs (shown separately below article)',
      description: 'Generated from this article topic, its standards/evidence sections and relevant project content. These do not appear in the article body; the live page displays them separately and outputs FAQ structured data.',
      type: 'array',
      of: [
        defineField({
          name: 'faqItem',
          title: 'FAQ',
          type: 'object',
          fields: [
            defineField({ name: 'question', title: 'Question', type: 'string', validation: (rule) => rule.required() }),
            defineField({ name: 'answer', title: 'Answer', type: 'text', rows: 3, validation: (rule) => rule.required() }),
          ],
          preview: { select: { title: 'question', subtitle: 'answer' } },
        }),
      ],
    }),
    defineField({
      name: 'qualityScore',
      title: 'Editorial Quality Gate Score (out of 80)',
      type: 'number',
    }),
    defineField({
      name: 'socialLinkedIn',
      title: 'Auto-Generated LinkedIn Post Snippet',
      description: 'Pre-formatted post for the ATRS Engineering LinkedIn company page.',
      type: 'text',
      rows: 4,
    }),
    defineField({
      name: 'socialWhatsApp',
      title: 'Auto-Generated WhatsApp Broadcast Snippet',
      description: 'Short, punchy broadcast message for real estate, architect & developer WhatsApp groups.',
      type: 'text',
      rows: 3,
    }),
    defineField({
      name: 'newsletterTeaser',
      title: 'Auto-Generated Newsletter Email Teaser',
      description: 'Pre-formatted email snippet for client newsletter broadcasts.',
      type: 'text',
      rows: 3,
    }),
    defineField({
      name: 'suggestedTitle',
      title: 'Suggested Topic Headline Templates',
      description: 'Optional headline inspiration based on common client search queries in Kenya.',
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
      title: 'SEO Summary / Standfirst',
      description: 'A concise, topic-specific summary (max 155 characters). Used as the SEO meta description, Insights card excerpt and separate standfirst. Never part of the article body; the AI agent generates it automatically.',
      type: 'text',
      rows: 3,
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'image',
      title: 'Cover Image / Page Hero',
      description: 'This image appears on the card and becomes the full-bleed hero image at the top of the article.',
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
