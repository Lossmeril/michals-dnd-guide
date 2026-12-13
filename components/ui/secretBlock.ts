// A hidden portion of a wiki entry in the rich text editor: a block the DM
// wraps round text the party hasn't learned yet. In Markdown it's
// `:::secret {#id}` … `:::` (see lib/rules/wiki.ts); on screen a dashed box
// with a label.

import { createBlockMarkdownSpec, Node, mergeAttributes } from "@tiptap/core";
import { newSecretId } from "@/lib/rules/wiki";

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    secret: {
      /** Wraps the selected blocks in a hidden portion, or unwraps the one the cursor is in */
      toggleSecret: () => ReturnType;
    };
  }
}

export const SecretBlock = Node.create<{ label: string }>({
  name: "secret",
  group: "block",
  // No portion inside a portion
  content: "(paragraph | heading | bulletList | orderedList | blockquote | image)+",
  defining: true,
  addOptions: () => ({ label: "Hidden" }),
  addAttributes: () => ({
    id: {
      default: null,
      parseHTML: (el) => el.getAttribute("data-secret"),
      renderHTML: (attrs) => ({ "data-secret": attrs.id }),
    },
  }),
  parseHTML: () => [{ tag: "div[data-secret]" }],
  renderHTML({ HTMLAttributes }) {
    return ["div", mergeAttributes(HTMLAttributes, { class: "wiki-secret", "data-label": this.options.label }), 0];
  },
  ...createBlockMarkdownSpec({ nodeName: "secret", allowedAttributes: ["id"] }),
  addCommands() {
    return {
      toggleSecret:
        () =>
        ({ editor, commands }) =>
          editor.isActive(this.name) ? commands.lift(this.name) : commands.wrapIn(this.name, { id: newSecretId() }),
    };
  },
});
