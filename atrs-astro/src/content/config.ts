import { defineCollection, z } from 'astro:content';

const projects = defineCollection({
  type: 'content',
  schema: z.object({
    title: z.string(),
    heading: z.string(),
    client: z.string(),
    financier: z.string().optional(),
    leadConsultant: z.string().optional(),
    role: z.string(),
    period: z.string(),
    location: z.string(),
    country: z.string(),
    tags: z.array(z.string()),
    filters: z.array(z.string()).default([]),
    summary: z.string(),
    image: z.string().optional(),
    imageAlt: z.string().optional(),
    scope: z.array(z.object({ title: z.string(), outcome: z.string() })).default([]),
    updated: z.coerce.date().optional(),
    techQA: z.array(z.object({ q: z.string(), a: z.string() })).default([]),
    keyPersonnel: z.boolean().default(false),
    featured: z.boolean().default(false),
    order: z.number().default(99),
  }),
});

const articles = defineCollection({
  type: 'content',
  schema: z.object({
    title: z.string(),
    date: z.coerce.date(),
    updated: z.coerce.date().optional(),
    topic: z.string(),
    excerpt: z.string(),
    image: z.string().optional(),
    imageAlt: z.string().optional(),
  }),
});

export const collections = { projects, articles };
