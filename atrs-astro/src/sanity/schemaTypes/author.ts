import { defineType, defineField } from 'sanity';

export const authorType = defineType({
  name: 'author',
  title: 'Authors & Contributors',
  type: 'document',
  fields: [
    defineField({
      name: 'name',
      title: 'Full Name',
      type: 'string',
      validation: (rule) => rule.required(),
      initialValue: 'Eng. Derrick',
    }),
    defineField({
      name: 'role',
      title: 'Designation / Role',
      type: 'string',
      description: 'e.g., Lead Traffic & Road Safety Engineer',
      initialValue: 'Lead Engineer',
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
      rows: 2,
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
