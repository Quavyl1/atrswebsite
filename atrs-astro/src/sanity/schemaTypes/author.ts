import { defineType, defineField } from 'sanity';

export const authorType = defineType({
  name: 'author',
  title: 'Authors & Contributors',
  type: 'document',
  fields: [
    defineField({
      name: 'name',
      title: 'Full Name',
      description: 'e.g. Lead Engineer, Transport Planner, or guest author name',
      type: 'string',
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'role',
      title: 'Designation / Role',
      type: 'string',
      description: 'e.g., Lead Engineer, Road Safety Specialist, Transport Planner',
    }),
    defineField({
      name: 'organization',
      title: 'Organisation / Affiliation',
      type: 'string',
      initialValue: 'ATRS Engineering Consultants',
    }),
    defineField({
      name: 'avatar',
      title: 'Author Photo',
      type: 'image',
      options: { hotspot: true },
    }),
    defineField({
      name: 'bio',
      title: 'Short Bio',
      type: 'text',
      rows: 3,
    }),
  ],
  preview: {
    select: {
      title: 'name',
      subtitle: 'role',
      media: 'avatar',
    },
  },
});
