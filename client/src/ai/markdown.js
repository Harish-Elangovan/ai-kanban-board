// Splits headings (#), bullet lists (- / *) and paragraphs into render blocks.
export function parseBlocks(markdown = "") {
  const blocks = [];
  for (const raw of markdown.split("\n")) {
    const line = raw.trim();
    if (!line) continue;
    const heading = line.match(/^#{1,6}\s+(.*)$/);
    const bullet = line.match(/^[-*]\s+(.*)$/);
    if (heading) blocks.push({ type: "heading", text: heading[1] });
    else if (bullet) {
      const last = blocks.at(-1);
      if (last?.type === "list") last.items.push(bullet[1]);
      else blocks.push({ type: "list", items: [bullet[1]] });
    } else blocks.push({ type: "paragraph", text: line });
  }
  return blocks;
}
