// This repository's own lint rules, which vite.config.ts turns on.

import { definePlugin, defineRule, type ESTree } from 'vite-plus/lint/plugins';

/** Reports strings that contain `pattern`. */
const noString = (pattern: RegExp, message: string) =>
  defineRule({
    create(context) {
      const check = (node: ESTree.Node, text: unknown) => {
        if (typeof text === 'string' && pattern.test(text)) context.report({ node, message });
      };
      return {
        Literal: (node) => check(node, node.value),
        TemplateElement: (node) => check(node, node.value.cooked),
      };
    },
  });

const QUERY = 'Take the media query from src/lib/breakpoints.ts, or add it there.';

/** `innerWidth` or `window.innerWidth`, but not `pane.innerWidth`. */
const isWidth = (node: ESTree.Node) =>
  (node.type === 'Identifier' && node.name === 'innerWidth') ||
  (node.type === 'MemberExpression' &&
    node.object.type === 'Identifier' &&
    ['window', 'globalThis'].includes(node.object.name) &&
    node.property.type === 'Identifier' &&
    node.property.name === 'innerWidth');

export default definePlugin({
  meta: { name: 'site' },
  rules: {
    // A whole string such as '#fff', or six digits inside a longer one. '#104' in a sentence is a
    // pull request.
    'no-colour': noString(
      /^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$|#(?:[0-9a-f]{6}|[0-9a-f]{8})\b/i,
      'Take the colour from src/lib/palette.ts, or add it there.',
    ),
    'no-media-query': noString(
      /\(\s*(?:(?:min-|max-)?width\s*[:<>=]|[^():]*[<>]=?\s*width\b)/,
      QUERY,
    ),
    'no-width-check': defineRule({
      create: (context) => ({
        BinaryExpression(node) {
          if (/^[<>]=?$/.test(node.operator) && (isWidth(node.left) || isWidth(node.right)))
            context.report({ node, message: QUERY });
        },
      }),
    }),
  },
});
