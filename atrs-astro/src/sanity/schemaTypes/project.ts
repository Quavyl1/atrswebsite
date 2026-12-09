import { defineType, defineField } from 'sanity';

export const projectType = defineType({
  name: 'project',
  title: 'Projects & Case Studies',
  type: 'document',
  fields: [
    defineField({
      name: 'title',
      title: 'Title',
      type: 'string',
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'heading',
      title: 'Case Study Heading (H1)',
      type: 'string',
    }),
    defineField({
      name: 'slug',
      title: 'Slug',
      type: 'slug',
      options: { source: 'title', maxLength: 96 },
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'client',
      title: 'Client Name',
      type: 'string',
    }),
    defineField({
      name: 'financier',
      title: 'Financier (optional)',
      type: 'string',
    }),
    defineField({
      name: 'leadConsultant',
      title: 'Lead Consultant (optional)',
      type: 'string',
    }),
    defineField({
      name: 'role',
      title: 'ATRS Role',
      type: 'string',
    }),
    defineField({
      name: 'period',
      title: 'Project Period',
      type: 'string',
      description: 'e.g., July 2024 to August 2024',
    }),
    defineField({
      name: 'location',
      title: 'Location',
      type: 'string',
    }),
    defineField({
      name: 'country',
      title: 'Country',
      type: 'string',
    }),
    defineField({
      name: 'serviceOffering',
      title: 'Primary Service Offering / Topic',
      description: 'Select the main ATRS service offering this project represents.',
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
    }),
    defineField({
      name: 'services',
      title: 'All Associated Service Offerings',
      description: 'Select all service disciplines involved in this project.',
      type: 'array',
      of: [{ type: 'string' }],
      options: {
        list: [
          { title: 'Transport Planning and Engineering', value: 'Transport Planning and Engineering' },
          { title: 'Awareness and Behaviour Change', value: 'Awareness and Behaviour Change' },
          { title: 'Traffic Impact Assessment (TIA)', value: 'Traffic Impact Assessment' },
          { title: 'Traffic Engineering and Operations', value: 'Traffic Engineering and Operations' },
          { title: 'Transport and Mobility Planning', value: 'Transport and Mobility Planning' },
          { title: 'Sustainable and Low-Emission Transport', value: 'Sustainable and Low-Emission Transport' },
          { title: 'Road Safety Engineering', value: 'Road Safety Engineering' },
          { title: 'Data, Analytics and Advisory', value: 'Data, Analytics and Advisory' },
        ],
      },
    }),
    defineField({
      name: 'tags',
      title: 'Tags / Badges',
      type: 'array',
      of: [{ type: 'string' }],
      options: { layout: 'tags' },
    }),
    defineField({
      name: 'filters',
      title: 'Listing Filter Categories',
      type: 'array',
      of: [{ type: 'string' }],
      options: {
        list: [
          { title: 'Traffic', value: 'traffic' },
          { title: 'Road Safety', value: 'safety' },
          { title: 'BRT', value: 'brt' },
          { title: 'TIA', value: 'tia' },
        ],
      },
    }),
    defineField({
      name: 'summary',
      title: 'Card Summary',
      type: 'text',
      rows: 3,
    }),
    defineField({
      name: 'image',
      title: 'Project Photo',
      type: 'image',
      options: { hotspot: true },
      fields: [
        defineField({
          name: 'alt',
          title: 'Alt Text',
          type: 'string',
        }),
      ],
    }),
    defineField({
      name: 'scope',
      title: 'ATRS Scope of Services',
      type: 'array',
      of: [
        {
          type: 'object',
          fields: [
            { name: 'title', title: 'Scope Title', type: 'string' },
            { name: 'outcome', title: 'Outcome / Description', type: 'text', rows: 2 },
          ],
        },
      ],
    }),
    defineField({
      name: 'keyPersonnel',
      title: 'Key Personnel Experience (not direct ATRS contract)',
      type: 'boolean',
      initialValue: false,
    }),
    defineField({
      name: 'featured',
      title: 'Featured on Homepage',
      type: 'boolean',
      initialValue: false,
    }),
    defineField({
      name: 'order',
      title: 'Display Order',
      type: 'number',
      initialValue: 10,
    }),
    defineField({
      name: 'description',
      title: 'Detailed Project Description',
      type: 'array',
      of: [{ type: 'block' }, { type: 'image' }],
    }),
  ],
  preview: {
    select: {
      title: 'title',
      subtitle: 'client',
      media: 'image',
    },
  },
});
