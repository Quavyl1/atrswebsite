import { defineConfig } from 'sanity';
import { structureTool } from 'sanity/structure';
import { schemaTypes } from './src/sanity/schemaTypes';
import { agentPlugin } from './src/sanity/tools/agentTool';

export default defineConfig({
  name: 'atrs-studio',
  title: 'ATRS Studio',
  basePath: '/studio',
  projectId: 'j1m62ej1',
  dataset: 'production',
  plugins: [structureTool(), agentPlugin()],
  schema: {
    types: schemaTypes,
  },
});
